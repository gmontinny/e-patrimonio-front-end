import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { ToastService } from '../services/toast.service';
import {
  ParsedProblemDetail,
  SKIP_ERROR_TOAST,
  parseBlobHttpError,
  parseHttpError,
} from './problem-detail.model';

function notifyProblem(
  parsed: ParsedProblemDetail,
  toastService: ToastService,
  doc: Document,
): void {
  if (parsed.status === 403) {
    toastService.warning(parsed.detail, 'Acesso negado');
  } else if (parsed.status === 404) {
    toastService.info(parsed.detail, 'Não encontrado');
  } else if (parsed.status === 409) {
    const isVersionConflict = parsed.slug === 'conflito-versao';
    toastService.warning(parsed.detail, parsed.title, {
      delayMs: 8000,
      actionLabel: isVersionConflict ? 'Recarregar dados' : undefined,
      onAction: isVersionConflict ? () => doc.defaultView?.location.reload() : undefined,
    });
  } else if (parsed.status === 422) {
    const fieldSummary =
      parsed.fields.length > 0
        ? parsed.fields
            .map((f) => (f.field ? `${f.field}: ${f.message}` : f.message))
            .join(' • ')
        : parsed.criticas.length > 0
          ? parsed.criticas.join(' • ')
          : parsed.detail;
    toastService.error(fieldSummary, parsed.title);
  } else if (parsed.status === 429) {
    toastService.warning(parsed.detail, parsed.title, { delayMs: 8000 });
  } else {
    toastService.error(parsed.detail, parsed.title);
  }
}

export const problemDetailInterceptor: HttpInterceptorFn = (req, next) => {
  const toastService = inject(ToastService);
  const doc = inject(DOCUMENT);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || req.context.get(SKIP_ERROR_TOAST)) {
        return throwError(() => error);
      }

      // 401 é tratado pelo refreshTokenInterceptor ou pela tela de login
      if (error.status === 401) {
        return throwError(() => error);
      }

      if (error.error instanceof Blob) {
        return from(parseBlobHttpError(error)).pipe(
          switchMap((parsed) => {
            notifyProblem(parsed, toastService, doc);
            return throwError(() => error);
          }),
        );
      }

      notifyProblem(parseHttpError(error), toastService, doc);
      return throwError(() => error);
    }),
  );
};
