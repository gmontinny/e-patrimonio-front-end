export type FormatoRelatorio = 'PDF' | 'XLSX';
export type TipoRelatorioPatrimonio = 'analitico' | 'sintetico' | 'simplificado';
export type TipoRelatorioMovimentacao = 'analitico' | 'sintetico';

export interface RelatorioPatrimonioFilter {
  readonly unidadeGestoraId?: number | null;
  readonly secretariaId?: number | null;
  readonly setorId?: number | null;
  readonly localId?: number | null;
  readonly situacao?: string | null;
  readonly contaPcasp?: string | null;
}

export interface RelatorioTransferenciasFilter {
  readonly dataInicio?: string | null;
  readonly dataFim?: string | null;
  readonly bemId?: string | null;
  readonly localId?: number | null;
}

export interface RelatorioBaixasFilter {
  readonly dataInicio?: string | null;
  readonly dataFim?: string | null;
  readonly modalidade?: string | null;
}

export interface RelatorioDepreciacaoPcaspFilter {
  readonly unidadeGestoraId?: number | null;
  readonly competencia?: string | null;
}

export interface RelatorioImoveisFilter {
  readonly tipoImovel?: string | null;
  readonly situacaoFundiaria?: string | null;
}

export interface RelatorioFileResult {
  readonly blob: Blob;
  readonly filename: string;
  readonly contentType: string;
  readonly formato: FormatoRelatorio;
}

export function extractRelatorioFilename(
  disposition: string | null,
  fallback: string,
): string {
  if (!disposition) {
    return fallback;
  }
  const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  const basicMatch = /filename="?([^";]+)"?/i.exec(disposition);
  return basicMatch?.[1]?.trim() || fallback;
}
