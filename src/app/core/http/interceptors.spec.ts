import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { TokenStorageService } from '../auth/token-storage.service';
import { ToastService } from '../services/toast.service';
import { jwtInterceptor } from './jwt.interceptor';
import { problemDetailInterceptor } from './problem-detail.interceptor';
import { refreshTokenInterceptor } from './refresh-token.interceptor';

describe('HTTP Functional Interceptors', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let tokenStorage: TokenStorageService;
  let authService: AuthService;
  let toastService: ToastService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(
          withInterceptors([jwtInterceptor, refreshTokenInterceptor, problemDetailInterceptor]),
        ),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    tokenStorage = TestBed.inject(TokenStorageService);
    authService = TestBed.inject(AuthService);
    toastService = TestBed.inject(ToastService);
  });

  afterEach(() => {
    httpMock.verify();
    toastService.clear();
    localStorage.clear();
  });

  it('deve anexar Bearer token nas chamadas de API e renovar automaticamente em 401', () => {
    tokenStorage.setTokens('expired-jwt', 'valid-refresh');
    authService.accessToken.set('expired-jwt');

    let responseBody: unknown;
    http.get('/api/v1/catalogo/grupos').subscribe((res) => {
      responseBody = res;
    });

    const firstReq = httpMock.expectOne('/api/v1/catalogo/grupos');
    expect(firstReq.request.headers.get('Authorization')).toBe('Bearer expired-jwt');
    firstReq.flush({ status: 401 }, { status: 401, statusText: 'Unauthorized' });

    const refreshReq = httpMock.expectOne('/api/v1/auth/refresh');
    expect(refreshReq.request.headers.has('Authorization')).toBe(false);
    refreshReq.flush({ accessToken: 'fresh-jwt', refreshToken: 'next-refresh' });

    const retriedReq = httpMock.expectOne('/api/v1/catalogo/grupos');
    expect(retriedReq.request.headers.get('Authorization')).toBe('Bearer fresh-jwt');
    retriedReq.flush({ _embedded: { grupoResponseList: [] } });

    expect(responseBody).toEqual({ _embedded: { grupoResponseList: [] } });
  });

  it('deve exibir toast de aviso ao receber 403 Forbidden sem deslogar o usuário', () => {
    tokenStorage.setTokens('valid-jwt', 'valid-refresh');
    authService.accessToken.set('valid-jwt');

    http.get('/api/v1/roles').subscribe({ error: () => {} });

    const req = httpMock.expectOne('/api/v1/roles');
    req.flush(
      {
        status: 403,
        type: 'https://gmontinny.com/erros/acesso-negado',
        detail: 'Acesso negado',
      },
      { status: 403, statusText: 'Forbidden' },
    );

    expect(authService.isAuthenticated()).toBe(true);
    expect(toastService.toasts()).toHaveLength(1);
    expect(toastService.toasts()[0].title).toBe('Acesso negado');
  });

  it('não deve limpar a sessão se a retentativa após refresh retornar 403 (erro de permissão, não de token)', () => {
    tokenStorage.setTokens('expired-jwt', 'valid-refresh');
    authService.accessToken.set('expired-jwt');

    let caughtStatus = 0;
    http.get('/api/v1/roles').subscribe({
      error: (err) => {
        caughtStatus = err.status;
      },
    });

    httpMock.expectOne('/api/v1/roles').flush({}, { status: 401, statusText: 'Unauthorized' });
    httpMock.expectOne('/api/v1/auth/refresh').flush({
      accessToken: 'fresh-jwt',
      refreshToken: 'next-refresh',
    });
    httpMock.expectOne('/api/v1/roles').flush({}, { status: 403, statusText: 'Forbidden' });

    expect(caughtStatus).toBe(403);
    expect(authService.isAuthenticated()).toBe(true);
  });
});
