import { HalResource } from '../../core/http/hal.model';

export type TipoCargaTce = 'CARGA_INICIAL' | 'MENSAL' | 'INVENTARIO_ANUAL' | 'RETIFICADORA';
export type StatusRemessaTce =
  | 'PRE_VALIDADA'
  | 'GERADA_VALIDADA'
  | 'ENVIADA'
  | 'ACEITA'
  | 'REJEITADA';
export type SeveridadeCritica = 'ERRO' | 'AVISO';

export const TIPOS_CARGA_TCE: readonly { readonly value: TipoCargaTce; readonly label: string }[] = [
  { value: 'CARGA_INICIAL', label: 'Carga Inicial' },
  { value: 'MENSAL', label: 'Carga Mensal' },
  { value: 'INVENTARIO_ANUAL', label: 'Inventário Anual' },
  { value: 'RETIFICADORA', label: 'Remessa Retificadora' },
];

export interface LayoutTceData {
  readonly tceCodigo: string;
  readonly layoutVersao: string;
}

export type LayoutTceItem = HalResource<LayoutTceData>;

export interface GerarRemessaRequest {
  readonly enteId: number;
  readonly unidadeGestoraId: number;
  readonly tceCodigo: string;
  readonly layoutVersao: string;
  readonly competencia: string;
  readonly tipoCarga: TipoCargaTce;
}

export interface CriticaTceItem {
  readonly severidade: SeveridadeCritica;
  readonly mensagem: string;
  readonly campo?: string | null;
  readonly linkCorrecao?: string | null;
}

export interface RemessaTceData {
  readonly id: number;
  readonly enteId: number;
  readonly unidadeGestoraId: number;
  readonly tceCodigo: string;
  readonly layoutVersao: string;
  readonly competencia: string;
  readonly tipoCarga: TipoCargaTce;
  readonly status: StatusRemessaTce;
  readonly geradoEm?: string | null;
  readonly hashSha256?: string | null;
  readonly protocolo?: string | null;
  readonly version: number;
}

export type RemessaTceItem = HalResource<RemessaTceData>;

export interface ProtocoloTceRequest {
  readonly protocolo: string;
  readonly version: number;
}

export interface MapeamentoTceData {
  readonly id: number;
  readonly tceCodigo: string;
  readonly layoutVersao: string;
  readonly enumInterno: string;
  readonly codigoTce: string;
  readonly descricao?: string | null;
  readonly version: number;
}

export type MapeamentoTceItem = HalResource<MapeamentoTceData>;

export interface CriarMapeamentoTceRequest {
  readonly tceCodigo: string;
  readonly layoutVersao: string;
  readonly enumInterno: string;
  readonly codigoTce: string;
  readonly descricao?: string | null;
}

export interface AtualizarMapeamentoTceRequest {
  readonly codigoTce: string;
  readonly descricao?: string | null;
  readonly version: number;
}

/**
 * Converte um `linkCorrecao` HATEOAS devolvido pelo Back-End
 * (ex.: `/api/v1/patrimonio/bens/MT-2026-01`, `/api/v1/catalogo/locais/5`, `/api/v1/patrimonio/entes/1`)
 * na rota correspondente da SPA Angular.
 */
export function resolveCorrectionRoute(linkCorrecao: string | null | undefined): string | null {
  if (!linkCorrecao) {
    return null;
  }

  let path = linkCorrecao.trim();
  try {
    if (/^https?:\/\//i.test(path)) {
      path = new URL(path).pathname;
    }
  } catch {
    // Keep raw path
  }

  const bemMatch = /\/patrimonio\/bens\/([^/?#]+)/i.exec(path);
  if (bemMatch) {
    return `/patrimonio/bens/${decodeURIComponent(bemMatch[1])}`;
  }
  if (/\/patrimonio\/bens/i.test(path)) {
    return '/patrimonio/bens';
  }
  if (/\/patrimonio\/entes\/\d+\/unidades-gestoras/i.test(path)) {
    return '/organizacao/unidades-gestoras';
  }
  if (/\/patrimonio\/entes/i.test(path)) {
    return '/organizacao/entes';
  }
  if (/\/patrimonio\/inventarios/i.test(path)) {
    return '/inventario';
  }
  if (/\/catalogo\/locais/i.test(path)) {
    return '/organizacao/locais';
  }
  if (/\/catalogo\/setores/i.test(path)) {
    return '/organizacao/setores';
  }
  if (/\/catalogo\/secretarias/i.test(path)) {
    return '/organizacao/secretarias';
  }
  if (/\/catalogo\/fornecedores/i.test(path)) {
    return '/catalogo/fornecedores';
  }
  if (/\/catalogo\/materiais/i.test(path)) {
    return '/catalogo/materiais';
  }
  if (/\/catalogo\/modelos/i.test(path)) {
    return '/catalogo/modelos';
  }
  return null;
}

export function extractFilenameFromDisposition(
  headerValue: string | null | undefined,
  fallbackName: string,
): string {
  if (!headerValue) {
    return fallbackName;
  }
  const utf8Match = /filename\*=UTF-8''([^;\s]+)/i.exec(headerValue);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1]);
    } catch {
      return utf8Match[1];
    }
  }
  const quotedMatch = /filename="([^"]+)"/i.exec(headerValue);
  if (quotedMatch?.[1]) {
    return quotedMatch[1];
  }
  const bareMatch = /filename=([^;\s]+)/i.exec(headerValue);
  return bareMatch?.[1] ?? fallbackName;
}
