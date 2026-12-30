import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  Observable,
  catchError,
  finalize,
  firstValueFrom,
  forkJoin,
  map,
  of,
  shareReplay,
  switchMap,
  tap,
  throwError,
} from 'rxjs';
import { API_URL } from '../config/app-config';
import { HalCollection, extractHalList } from '../http/hal.model';
import { SKIP_AUTH_REFRESH, SKIP_ERROR_TOAST } from '../http/problem-detail.model';
import {
  AccountProfile,
  LoginRequest,
  PasswordUpdateRequest,
  PermissaoItem,
  PermissionOperation,
  RefreshRequest,
  TokenResponse,
  UpdateAccountRequest,
  decodeJwtPayload,
  isJwtExpired,
  stripNonDigits,
} from './auth.model';
import { TokenStorageService } from './token-storage.service';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly apiUrl = inject(API_URL);
  private readonly tokenStorage = inject(TokenStorageService);

  private refreshInFlight$: Observable<TokenResponse> | null = null;

  readonly accessToken = signal<string | null>(this.tokenStorage.getAccessToken());
  readonly currentUser = signal<AccountProfile | null>(null);
  readonly permissions = signal<readonly PermissaoItem[]>([]);
  readonly permissionsLoaded = signal(false);
  readonly sessionReady = signal(false);
  readonly avatarRevision = signal(0);

  readonly isAuthenticated = computed(() => Boolean(this.accessToken()));

  readonly userId = computed(() => {
    const token = this.accessToken();
    return token ? (decodeJwtPayload(token)?.sub ?? null) : null;
  });

  readonly avatarUrl = computed(() => {
    const user = this.currentUser();
    if (!user?.id || !user.imagem) {
      return null;
    }
    return `${this.apiUrl}/accounts/${user.id}/imagem`;
  });

  readonly displayName = computed(() => {
    const user = this.currentUser();
    if (user?.nome) {
      return user.nome;
    }
    return this.isAuthenticated() ? 'Usuário Autenticado' : 'Visitante';
  });

  readonly roleLabel = computed(() => {
    const user = this.currentUser();
    return user?.roleNome || (this.isAuthenticated() ? 'Sessão Ativa' : '');
  });

  readonly initials = computed(() => {
    const name = this.displayName().trim();
    if (!name) {
      return 'EP';
    }
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  });

  /**
   * Restaura a sessão na inicialização da aplicação.
   * Se o accessToken expirou mas há refreshToken, realiza renovação silenciosa.
   */
  async initializeSession(): Promise<void> {
    const access = this.tokenStorage.getAccessToken();
    const refresh = this.tokenStorage.getRefreshToken();

    if (!access && !refresh) {
      this.sessionReady.set(true);
      return;
    }

    try {
      if (!access || isJwtExpired(access)) {
        if (!refresh) {
          this.clearSessionState();
          return;
        }
        await firstValueFrom(this.refreshTokens());
      } else {
        this.accessToken.set(access);
      }

      await firstValueFrom(this.loadUserSession());
    } catch {
      this.clearSessionState();
    } finally {
      this.sessionReady.set(true);
    }
  }

  login(cpf: string, password: string): Observable<void> {
    const payload: LoginRequest = {
      cpf: stripNonDigits(cpf),
      password,
    };

    const context = new HttpContext()
      .set(SKIP_AUTH_REFRESH, true)
      .set(SKIP_ERROR_TOAST, true);

    return this.http
      .post<TokenResponse>(`${this.apiUrl}/auth/login`, payload, { context })
      .pipe(
        tap((tokens) => this.persistTokens(tokens)),
        switchMap(() => this.loadUserSession()),
      );
  }

  forgotPassword(cpf: string): Observable<void> {
    const context = new HttpContext()
      .set(SKIP_AUTH_REFRESH, true)
      .set(SKIP_ERROR_TOAST, true);

    return this.http.post<void>(
      `${this.apiUrl}/auth/forgot-password`,
      { cpf: stripNonDigits(cpf) },
      { context },
    );
  }

  resetPassword(token: string, newPassword: string): Observable<void> {
    const context = new HttpContext()
      .set(SKIP_AUTH_REFRESH, true)
      .set(SKIP_ERROR_TOAST, true);

    return this.http.post<void>(
      `${this.apiUrl}/auth/reset-password`,
      { token: token.trim(), newPassword },
      { context },
    );
  }

  /**
   * Renova o par accessToken/refreshToken garantindo uma única chamada concorrente
   * para respeitar a rotação de uso único do Back-End.
   */
  refreshTokens(): Observable<TokenResponse> {
    if (this.refreshInFlight$) {
      return this.refreshInFlight$;
    }

    const refreshToken = this.tokenStorage.getRefreshToken();
    if (!refreshToken) {
      return throwError(() => new Error('Refresh token ausente'));
    }

    const payload: RefreshRequest = { refreshToken };
    const context = new HttpContext()
      .set(SKIP_AUTH_REFRESH, true)
      .set(SKIP_ERROR_TOAST, true);

    this.refreshInFlight$ = this.http
      .post<TokenResponse>(`${this.apiUrl}/auth/refresh`, payload, { context })
      .pipe(
        tap((tokens) => this.persistTokens(tokens)),
        finalize(() => {
          this.refreshInFlight$ = null;
        }),
        shareReplay(1),
      );

    return this.refreshInFlight$;
  }

  logout(redirectToLogin = true): Observable<void> {
    const refreshToken = this.tokenStorage.getRefreshToken();
    const context = new HttpContext()
      .set(SKIP_AUTH_REFRESH, true)
      .set(SKIP_ERROR_TOAST, true);

    const request$ = refreshToken
      ? this.http
          .post<void>(`${this.apiUrl}/auth/logout`, { refreshToken } satisfies RefreshRequest, {
            context,
          })
          .pipe(catchError(() => of(undefined)))
      : of(undefined);

    return request$.pipe(
      finalize(() => {
        this.clearSessionState();
        if (redirectToLogin) {
          void this.router.navigate(['/auth/login']);
        }
      }),
    );
  }

  clearSessionAndRedirect(returnUrl?: string): void {
    this.clearSessionState();
    const queryParams =
      returnUrl && !returnUrl.startsWith('/auth') ? { returnUrl } : undefined;
    void this.router.navigate(['/auth/login'], { queryParams });
  }

  loadUserSession(): Observable<void> {
    const id = this.userId();
    if (!id) {
      return of(undefined);
    }

    const silentContext = new HttpContext().set(SKIP_ERROR_TOAST, true);

    const profile$ = this.http
      .get<AccountProfile>(`${this.apiUrl}/accounts/${id}`, { context: silentContext })
      .pipe(catchError(() => of(null)));

    const permissions$ = this.http
      .get<HalCollection<PermissaoItem>>(`${this.apiUrl}/accounts/${id}/permissoes`, {
        context: silentContext,
      })
      .pipe(
        map((collection) => ({
          loaded: true,
          items: extractHalList<PermissaoItem>(collection),
        })),
        catchError(() => of({ loaded: false, items: [] as readonly PermissaoItem[] })),
      );

    return forkJoin({ profile: profile$, perms: permissions$ }).pipe(
      tap(({ profile, perms }) => {
        this.currentUser.set(profile);
        this.permissions.set(perms.items);
        this.permissionsLoaded.set(perms.loaded);
      }),
      map(() => undefined),
    );
  }

  updateMyAccount(payload: UpdateAccountRequest): Observable<void> {
    const id = this.userId();
    if (!id) {
      return throwError(() => new Error('Usuário não autenticado'));
    }

    return this.http.put<void>(`${this.apiUrl}/accounts/${id}`, payload).pipe(
      switchMap(() => this.loadUserSession()),
    );
  }

  changeMyPassword(payload: PasswordUpdateRequest): Observable<void> {
    const id = this.userId();
    if (!id) {
      return throwError(() => new Error('Usuário não autenticado'));
    }

    return this.http.put<void>(`${this.apiUrl}/accounts/${id}/password`, payload);
  }

  uploadMyAvatar(file: File): Observable<AccountProfile> {
    const id = this.userId();
    if (!id) {
      return throwError(() => new Error('Usuário não autenticado'));
    }

    const formData = new FormData();
    formData.append('file', file, file.name);

    return this.http
      .put<AccountProfile>(`${this.apiUrl}/accounts/${id}/imagem`, formData)
      .pipe(
        tap((updated) => {
          this.currentUser.set(updated);
          this.avatarRevision.update((n) => n + 1);
        }),
      );
  }

  hasPermission(recurso: string, operacao: PermissionOperation = 'READ'): boolean {
    if (!this.isAuthenticated()) {
      return false;
    }

    // Se o usuário não tem permissão para listar /permissoes, mantém a UI navegável
    // enquanto o Back-End continua aplicando @PreAuthorize em cada operação.
    if (!this.permissionsLoaded()) {
      return true;
    }

    const target = recurso.trim().toLowerCase();
    const permission = this.permissions().find(
      (item) => item.recursoNome.trim().toLowerCase() === target,
    );

    if (!permission) {
      return false;
    }

    switch (operacao) {
      case 'CREATE':
      case 'inserir':
        return permission.inserir;
      case 'READ':
      case 'consultar':
        return permission.consultar;
      case 'UPDATE':
      case 'alterar':
        return permission.alterar;
      case 'DELETE':
      case 'excluir':
        return permission.excluir;
    }
  }

  hasPermissionExpression(expression: string): boolean {
    const [recurso, op] = expression.split(':').map((part) => part.trim());
    if (!recurso) {
      return false;
    }
    return this.hasPermission(recurso, (op as PermissionOperation) || 'READ');
  }

  getAccessTokenSnapshot(): string | null {
    return this.accessToken() ?? this.tokenStorage.getAccessToken();
  }

  private persistTokens(tokens: TokenResponse): void {
    this.tokenStorage.setTokens(tokens.accessToken, tokens.refreshToken);
    this.accessToken.set(tokens.accessToken);
  }

  private clearSessionState(): void {
    this.tokenStorage.clear();
    this.accessToken.set(null);
    this.currentUser.set(null);
    this.permissions.set([]);
    this.permissionsLoaded.set(false);
  }
}
