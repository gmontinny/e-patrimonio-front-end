import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  LOCALE_ID,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { AuthService } from './core/auth/auth.service';
import { jwtInterceptor } from './core/http/jwt.interceptor';
import { problemDetailInterceptor } from './core/http/problem-detail.interceptor';
import { refreshTokenInterceptor } from './core/http/refresh-token.interceptor';
import { routes } from './app.routes';

registerLocaleData(localePt);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(
      withInterceptors([jwtInterceptor, refreshTokenInterceptor, problemDetailInterceptor]),
    ),
    provideAppInitializer(() => inject(AuthService).initializeSession()),
    { provide: LOCALE_ID, useValue: 'pt-BR' },
  ],
};
