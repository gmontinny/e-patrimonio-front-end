import { HttpContextToken, HttpErrorResponse } from '@angular/common/http';

/**
 * Token de contexto HTTP para suprimir toasts automáticos em requisições tratadas localmente.
 */
export const SKIP_ERROR_TOAST = new HttpContextToken<boolean>(() => false);

/**
 * Token de contexto HTTP para ignorar o fluxo de refresh automático em endpoints de auth.
 */
export const SKIP_AUTH_REFRESH = new HttpContextToken<boolean>(() => false);

export interface ProblemFieldError {
  readonly field: string;
  readonly message: string;
}

export interface ProblemDetail {
  readonly type?: string;
  readonly title?: string;
  readonly status?: number;
  readonly detail?: string;
  readonly instance?: string;
  readonly campos?: string | readonly string[] | Readonly<Record<string, string>>;
  readonly criticas?: readonly string[];
}

export interface ParsedProblemDetail {
  readonly status: number;
  readonly slug: string;
  readonly title: string;
  readonly detail: string;
  readonly fields: readonly ProblemFieldError[];
  readonly criticas: readonly string[];
  readonly retryAfterSeconds: number | null;
  readonly correlationId: string | null;
}

/**
 * Interpreta o campo `campos` retornado pelo GlobalExceptionHandler do Back-End
 * (string `"campo: mensagem, campo2: mensagem2"`, array ou mapa).
 */
export function parseProblemFields(
  campos: ProblemDetail['campos'],
): readonly ProblemFieldError[] {
  if (!campos) {
    return [];
  }

  if (typeof campos === 'string') {
    return campos
      .split(/,\s*(?=[a-zA-Z0-9_.\[\]]+\s*:)/)
      .map((entry) => entry.trim())
      .filter(Boolean)
      .map((entry) => {
        const separatorIndex = entry.indexOf(':');
        if (separatorIndex === -1) {
          return { field: '', message: entry };
        }
        return {
          field: entry.slice(0, separatorIndex).trim(),
          message: entry.slice(separatorIndex + 1).trim(),
        };
      });
  }

  if (Array.isArray(campos)) {
    return campos.map((entry) => {
      const text = String(entry);
      const separatorIndex = text.indexOf(':');
      if (separatorIndex === -1) {
        return { field: '', message: text };
      }
      return {
        field: text.slice(0, separatorIndex).trim(),
        message: text.slice(separatorIndex + 1).trim(),
      };
    });
  }

  return Object.entries(campos).map(([field, message]) => ({
    field,
    message: String(message),
  }));
}

export function extractProblemSlug(typeUri?: string): string {
  if (!typeUri) {
    return '';
  }
  const clean = typeUri.replace(/\/+$/, '');
  const lastSlash = clean.lastIndexOf('/');
  return lastSlash >= 0 ? clean.slice(lastSlash + 1) : clean;
}

export function parseHttpError(error: HttpErrorResponse): ParsedProblemDetail {
  const body =
    error.error && typeof error.error === 'object' && !(error.error instanceof Blob)
      ? (error.error as ProblemDetail)
      : undefined;
  return buildParsedProblemDetail(error, body);
}

/**
 * Decodifica respostas de erro RFC 9457 (ProblemDetail) quando a requisição HTTP
 * foi disparada com `responseType: 'blob'` (ex.: download/preview de PDF/XLSX).
 */
export async function parseBlobHttpError(error: HttpErrorResponse): Promise<ParsedProblemDetail> {
  if (!(error.error instanceof Blob)) {
    return parseHttpError(error);
  }

  try {
    const rawText = await error.error.text();
    const parsedJson = rawText.trim() ? (JSON.parse(rawText) as ProblemDetail) : undefined;
    const body =
      parsedJson && typeof parsedJson === 'object' ? parsedJson : undefined;
    return buildParsedProblemDetail(error, body);
  } catch {
    return buildParsedProblemDetail(error, undefined);
  }
}

function buildParsedProblemDetail(
  error: HttpErrorResponse,
  body: ProblemDetail | undefined,
): ParsedProblemDetail {
  const status = body?.status ?? error.status ?? 0;
  const slug = extractProblemSlug(body?.type);
  const retryAfterHeader = error.headers?.get('Retry-After');
  const retryAfterParsed = retryAfterHeader ? Number.parseInt(retryAfterHeader, 10) : Number.NaN;
  const retryAfterSeconds = Number.isFinite(retryAfterParsed) ? retryAfterParsed : null;
  const correlationId =
    error.headers?.get('X-Correlation-Id') ?? error.headers?.get('x-correlation-id') ?? null;

  let defaultTitle = body?.title ?? 'Erro na operação';
  let defaultDetail = body?.detail ?? 'Não foi possível concluir a solicitação.';

  if (status === 0) {
    defaultTitle = 'Falha de conexão';
    defaultDetail = 'Não foi possível comunicar com o servidor da API.';
  } else if (status === 401) {
    defaultTitle = body?.title ?? 'Não autenticado';
    defaultDetail = body?.detail ?? 'Credenciais inválidas ou sessão expirada.';
  } else if (status === 403) {
    defaultTitle = body?.title ?? 'Acesso negado';
    defaultDetail = body?.detail ?? 'Você não possui permissão para esta operação.';
  } else if (status === 404) {
    defaultTitle = body?.title ?? 'Registro não encontrado';
    defaultDetail = body?.detail ?? 'O recurso solicitado não foi localizado.';
  } else if (status === 409) {
    defaultTitle = body?.title ?? 'Conflito de dados';
    defaultDetail =
      body?.detail ??
      'O registro foi alterado por outro usuário. Recarregue os dados mais recentes e tente novamente.';
  } else if (status === 422) {
    defaultTitle = body?.title ?? 'Dados inválidos';
    defaultDetail = body?.detail ?? 'Verifique os campos informados e tente novamente.';
  } else if (status === 429) {
    defaultTitle = 'Limite de requisições excedido';
    defaultDetail =
      retryAfterSeconds !== null
        ? `Muitas requisições em sequência. Aguarde ${retryAfterSeconds}s para tentar novamente.`
        : 'Muitas requisições em sequência. Aguarde alguns instantes e tente novamente.';
  }

  return {
    status,
    slug: slug || (status === 409 ? 'conflito-versao' : ''),
    title: defaultTitle,
    detail: defaultDetail,
    fields: parseProblemFields(body?.campos),
    criticas: Array.isArray(body?.criticas) ? body.criticas : [],
    retryAfterSeconds,
    correlationId,
  };
}
