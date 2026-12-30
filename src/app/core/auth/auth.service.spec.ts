import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { TokenStorageService } from './token-storage.service';

function makeFakeJwt(sub: string, expOffsetSeconds = 900): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({
      sub,
      iss: 'gmontinny',
      version: 0,
      exp: Math.floor(Date.now() / 1000) + expOffsetSeconds,
    }),
  );
  return `${header}.${payload}.signature`;
}

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let tokenStorage: TokenStorageService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    tokenStorage = TestBed.inject(TokenStorageService);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('deve autenticar removendo máscara do CPF e carregar perfil + permissões HAL', () => {
    const userId = '00000000-0000-0000-0000-000000000001';
    const jwt = makeFakeJwt(userId);
    let completed = false;

    service.login('000.000.000-00', 'password').subscribe(() => {
      completed = true;
    });

    const loginReq = httpMock.expectOne('/api/v1/auth/login');
    expect(loginReq.request.method).toBe('POST');
    expect(loginReq.request.body).toEqual({ cpf: '00000000000', password: 'password' });
    loginReq.flush({ accessToken: jwt, refreshToken: 'refresh-1' });

    const profileReq = httpMock.expectOne(`/api/v1/accounts/${userId}`);
    const permReq = httpMock.expectOne(`/api/v1/accounts/${userId}/permissoes`);

    profileReq.flush({
      id: userId,
      cpf: '00000000000',
      nome: 'Administrador',
      email: 'admin@epatrimonio.local',
      active: true,
      roleId: 1,
      roleNome: 'ADMIN',
      version: 0,
    });

    permReq.flush({
      _embedded: {
        permissaoResponseList: [
          {
            recursoId: 6,
            recursoNome: 'patrimonio',
            inserir: true,
            consultar: true,
            alterar: false,
            excluir: false,
            version: 0,
          },
        ],
      },
    });

    expect(completed).toBe(true);
    expect(service.isAuthenticated()).toBe(true);
    expect(service.displayName()).toBe('Administrador');
    expect(service.hasPermission('patrimonio', 'CREATE')).toBe(true);
    expect(service.hasPermission('patrimonio', 'READ')).toBe(true);
    expect(service.hasPermission('patrimonio', 'UPDATE')).toBe(false);
    expect(service.hasPermission('patrimonio', 'DELETE')).toBe(false);
    expect(service.hasPermissionExpression('patrimonio:inserir')).toBe(true);
    expect(service.hasPermissionExpression('accounts:READ')).toBe(false);
  });

  it('deve deduplicar chamadas concorrentes de refreshTokens em uma única requisição HTTP', () => {
    tokenStorage.setTokens(makeFakeJwt('u-1', -10), 'refresh-initial');

    const results: string[] = [];
    service.refreshTokens().subscribe((res) => results.push(res.accessToken));
    service.refreshTokens().subscribe((res) => results.push(res.accessToken));

    const refreshReq = httpMock.expectOne('/api/v1/auth/refresh');
    expect(refreshReq.request.body).toEqual({ refreshToken: 'refresh-initial' });

    const nextJwt = makeFakeJwt('u-1', 900);
    refreshReq.flush({ accessToken: nextJwt, refreshToken: 'refresh-rotated' });

    expect(results).toEqual([nextJwt, nextJwt]);
    expect(tokenStorage.getRefreshToken()).toBe('refresh-rotated');
  });

  it('deve revogar o refresh token no Back-End e limpar a sessão no logout', () => {
    tokenStorage.setTokens(makeFakeJwt('u-1'), 'refresh-active');
    service.accessToken.set(tokenStorage.getAccessToken());

    service.logout(false).subscribe();

    const logoutReq = httpMock.expectOne('/api/v1/auth/logout');
    expect(logoutReq.request.body).toEqual({ refreshToken: 'refresh-active' });
    logoutReq.flush(null, { status: 204, statusText: 'No Content' });

    expect(service.isAuthenticated()).toBe(false);
    expect(tokenStorage.getAccessToken()).toBeNull();
    expect(tokenStorage.getRefreshToken()).toBeNull();
  });

  it('deve enviar forgotPassword com CPF normalizado e resetPassword com token', () => {
    service.forgotPassword('000.000.000-00').subscribe();
    const forgotReq = httpMock.expectOne('/api/v1/auth/forgot-password');
    expect(forgotReq.request.method).toBe('POST');
    expect(forgotReq.request.body).toEqual({ cpf: '00000000000' });
    forgotReq.flush(null, { status: 202, statusText: 'Accepted' });

    service.resetPassword(' tok-123 ', 'novaSenha123').subscribe();
    const resetReq = httpMock.expectOne('/api/v1/auth/reset-password');
    expect(resetReq.request.method).toBe('POST');
    expect(resetReq.request.body).toEqual({ token: 'tok-123', newPassword: 'novaSenha123' });
    resetReq.flush(null, { status: 204, statusText: 'No Content' });
  });
});
