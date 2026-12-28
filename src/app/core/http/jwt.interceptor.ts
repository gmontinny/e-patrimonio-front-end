import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { API_URL } from '../config/app-config';

const PUBLIC_AUTH_ENDPOINTS = ['/auth/login', '/auth/refresh'];

export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const apiUrl = inject(API_URL);

  const isApiRequest = req.url.startsWith(apiUrl) || req.url.startsWith('/api/');
  const isPublicAuth = PUBLIC_AUTH_ENDPOINTS.some((suffix) => req.url.endsWith(suffix));

  if (!isApiRequest || isPublicAuth) {
    return next(req);
  }

  const token = authService.getAccessTokenSnapshot();
  if (!token) {
    return next(req);
  }

  const authReq = req.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`,
    },
  });

  return next(authReq);
};
