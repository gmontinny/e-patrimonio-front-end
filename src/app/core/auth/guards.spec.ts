import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { authGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { permissionGuard } from './permission.guard';

describe('Auth & Permission Guards', () => {
  let authService: AuthService;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient()],
    });
    authService = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  it('authGuard deve redirecionar usuário não autenticado para /auth/login preservando returnUrl', () => {
    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url: '/patrimonio/bens' } as RouterStateSnapshot),
    );

    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/auth/login?returnUrl=%2Fpatrimonio%2Fbens');
  });

  it('permissionGuard deve bloquear acesso sem permissão e redirecionar para /erro/403', () => {
    authService.accessToken.set('token');
    authService.permissionsLoaded.set(true);
    authService.permissions.set([
      {
        recursoId: 1,
        recursoNome: 'patrimonio',
        inserir: false,
        consultar: true,
        alterar: false,
        excluir: false,
        version: 0,
      },
    ]);

    const denied = TestBed.runInInjectionContext(() =>
      permissionGuard(
        { data: { permission: 'accounts:READ' } } as unknown as ActivatedRouteSnapshot,
        {} as RouterStateSnapshot,
      ),
    );
    expect(router.serializeUrl(denied as UrlTree)).toBe('/erro/403');

    const allowed = TestBed.runInInjectionContext(() =>
      permissionGuard(
        { data: { permission: 'patrimonio:READ' } } as unknown as ActivatedRouteSnapshot,
        {} as RouterStateSnapshot,
      ),
    );
    expect(allowed).toBe(true);
  });
});
