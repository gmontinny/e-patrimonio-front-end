import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { SKIP_AUTH_REFRESH } from './problem-detail.model';

export const refreshTokenInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (req.context.get(SKIP_AUTH_REFRESH)) {
    return next(req);
  }

  return next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) {
        return throwError(() => error);
      }

      return authService.refreshTokens().pipe(
        catchError((refreshError) => {
          authService.clearSessionAndRedirect(router.url);
          return throwError(() => refreshError);
        }),
        switchMap((tokens) => {
          const retriedReq = req.clone({
            context: req.context.set(SKIP_AUTH_REFRESH, true),
            setHeaders: {
              Authorization: `Bearer ${tokens.accessToken}`,
            },
          });
          return next(retriedReq).pipe(
            catchError((retryError: unknown) => {
              if (retryError instanceof HttpErrorResponse && retryError.status === 401) {
                authService.clearSessionAndRedirect(router.url);
              }
              return throwError(() => retryError);
            }),
          );
        }),
      );
    }),
  );
};
