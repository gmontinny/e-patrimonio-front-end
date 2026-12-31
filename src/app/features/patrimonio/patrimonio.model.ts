import { HalResource } from '../../core/http/hal.model';

export type SituacaoBem = 'ATIVO' | 'INATIVO';
export type SituacaoTransferencia = 'EM_TRANSITO' | 'RECEBIDA' | 'RECUSADA';
export type SituacaoTermo = 'VIGENTE' | 'ENCERRADO';
export type ModalidadeBaixa =
  | 'ALIENACAO_LEILAO'
  | 'DOACAO'
  | 'PERMUTA'
  | 'INUTILIZACAO'
  | 'EXTRAVIO_FURTO'
  | 'SINISTRO'
  | 'TRANSFERENCIA_EXTERNA';

export const MODALIDADES_BAIXA: readonly { readonly value: ModalidadeBaixa; readonly label: string }[] = [
  { value: 'ALIENACAO_LEILAO', label: 'Alienação / Leilão' },
  { value: 'DOACAO', label: 'Doação' },
  { value: 'PERMUTA', label: 'Permuta' },
  { value: 'INUTILIZACAO', label: 'Inutilização / Descarte' },
  { value: 'EXTRAVIO_FURTO', label: 'Extravio / Furto' },
  { value: 'SINISTRO', label: 'Sinistro' },
  { value: 'TRANSFERENCIA_EXTERNA', label: 'Transferência Externa' },
];

export interface BemData {
  readonly id: string;
  readonly serial?: string | null;
  readonly situacao: SituacaoBem;
  readonly observacao?: string | null;
  readonly imagem?: string | null;
  readonly statusBaixa: boolean;
  readonly materialId: number;
  readonly modeloId: number;
  readonly fornecedorId: number;
  readonly localId: number;
  readonly latitude?: number | null;
  readonly longitude?: number | null;
  readonly unidadeGestoraId?: number | null;
  readonly contaPcasp?: string | null;
  readonly tipoIncorporacao?: string | null;
  readonly dataAquisicao?: string | null;
  readonly numeroEmpenho?: string | null;
  readonly notaFiscal?: string | null;
  readonly processoAdministrativo?: string | null;
  readonly estadoConservacao?: string | null;
  readonly classificacaoInservibilidade?: string | null;
  readonly depreciavel?: boolean | null;
  readonly version: number;
}

export type BemItem = HalResource<BemData>;

export interface BemCadastrarRequest {
  readonly id: string;
  readonly serial?: string | null;
  readonly situacao: SituacaoBem;
  readonly observacao?: string | null;
  readonly imagem?: string | null;
  readonly materialId: number;
  readonly modeloId: number;
  readonly fornecedorId: number;
  readonly localId: number;
  readonly unidadeGestoraId?: number | null;
}

export interface BemAlterarRequest {
  readonly situacao: SituacaoBem;
  readonly serial?: string | null;
  readonly observacao?: string | null;
  readonly imagem?: string | null;
  readonly version: number;
}

export interface TransferenciaData {
  readonly id: number;
  readonly bemId: string;
  readonly situacao: SituacaoTransferencia;
  readonly motivo?: string | null;
  readonly localOrigemId?: number | null;
  readonly localDestinoId: number;
  readonly latOrigem?: number | null;
  readonly lonOrigem?: number | null;
  readonly latDestino?: number | null;
  readonly lonDestino?: number | null;
  readonly data?: string | null;
  readonly usuarioId?: string | null;
  readonly version: number;
}

export type TransferenciaItem = HalResource<TransferenciaData>;

export interface TransferirRequest {
  readonly localDestinoId: number;
  readonly latitudeDestino?: number | null;
  readonly longitudeDestino?: number | null;
  readonly data?: string | null;
}

export interface TermoData {
  readonly id: number;
  readonly bemId: string;
  readonly guardiaoUserId: string;
  readonly situacao: SituacaoTermo;
  readonly dataEmissao?: string | null;
  readonly dataEncerramento?: string | null;
  readonly version: number;
}

export type TermoItem = HalResource<TermoData>;

export interface TermoEmitirRequest {
  readonly guardiaoUserId: string;
  readonly dataEmissao?: string | null;
}

export interface TermoEncerrarRequest {
  readonly dataEncerramento: string;
  readonly version: number;
}

export interface ParametroDepreciacaoData {
  readonly bemId: string;
  readonly inicioDepreciacao: string;
  readonly valorAquisicao: number;
  readonly valorResidual: number;
  readonly taxaMensal?: number | null;
  readonly vidaUtilMeses: number;
  readonly version: number;
}

export type ParametroDepreciacaoItem = HalResource<ParametroDepreciacaoData>;

export interface ParametroDepreciacaoRequest {
  readonly valorAquisicao: number;
  readonly valorResidual: number;
  readonly vidaUtilMeses: number;
  readonly inicioDepreciacao: string;
}

export interface LancamentoDepreciacaoData {
  readonly id?: number | null;
  readonly bemId?: string;
  readonly competencia: string;
  readonly valorDepreciadoPeriodo: number;
  readonly depreciacaoAcumulada: number;
  readonly valorContabilLiquido: number;
  readonly version?: number;
}

export type LancamentoDepreciacaoItem = HalResource<LancamentoDepreciacaoData>;

export interface BaixaData {
  readonly id: number;
  readonly bemId: string;
  readonly modalidade: ModalidadeBaixa;
  readonly processoAdministrativo?: string | null;
  readonly laudoAta?: string | null;
  readonly data?: string | null;
  readonly hora?: string | null;
  readonly usuarioId?: string | null;
  readonly valorContabilBaixado?: number | null;
  readonly version: number;
}

export type BaixaItem = HalResource<BaixaData>;

export interface BaixarRequest {
  readonly modalidade: ModalidadeBaixa;
  readonly processoAdministrativo?: string | null;
  readonly laudoAta?: string | null;
  readonly valorContabilBaixado?: number | null;
}

// ---- Anexos / Documentos (Silo S3 — Fase 14) ----

export type TipoAnexo =
  | 'NOTA_FISCAL'
  | 'LAUDO_BAIXA'
  | 'BOLETIM_OCORRENCIA'
  | 'TERMO_ASSINADO'
  | 'FOTO_ADICIONAL'
  | 'OUTRO';

export const TIPOS_ANEXO: readonly {
  readonly value: TipoAnexo;
  readonly label: string;
  readonly probatorio: boolean;
}[] = [
  { value: 'NOTA_FISCAL', label: 'Nota Fiscal', probatorio: false },
  { value: 'LAUDO_BAIXA', label: 'Laudo de Baixa (Probatório)', probatorio: true },
  { value: 'BOLETIM_OCORRENCIA', label: 'Boletim de Ocorrência (Probatório)', probatorio: true },
  { value: 'TERMO_ASSINADO', label: 'Termo Assinado (Probatório)', probatorio: true },
  { value: 'FOTO_ADICIONAL', label: 'Foto Adicional', probatorio: false },
  { value: 'OUTRO', label: 'Outro Documento', probatorio: false },
];

export const TIPOS_ANEXO_PROBATORIOS: ReadonlySet<string> = new Set([
  'LAUDO_BAIXA',
  'BOLETIM_OCORRENCIA',
  'TERMO_ASSINADO',
]);

export interface AnexoData {
  readonly id: number;
  readonly bemId: string;
  readonly tipoAnexo: TipoAnexo | string;
  readonly descricao?: string | null;
  readonly objectKey?: string | null;
  readonly nomeOriginal: string;
  readonly contentType: string;
  readonly tamanhoBytes: number;
  readonly sha256?: string | null;
  readonly uploadedBy?: string | null;
  readonly uploadedAt?: string | null;
  readonly version: number;
}

export type AnexoItem = HalResource<AnexoData>;

// ---- Reavaliação & Impairment (NBC TSP 07 — Fase 15) ----

export type TipoAjusteValor = 'REAVALIACAO' | 'IMPAIRMENT' | 'REVERSAO_IMPAIRMENT';

export const TIPOS_AJUSTE_VALOR: readonly {
  readonly value: TipoAjusteValor;
  readonly label: string;
}[] = [
  { value: 'REAVALIACAO', label: 'Reavaliação Patrimonial' },
  { value: 'IMPAIRMENT', label: 'Redução ao Valor Recuperável (Impairment)' },
  { value: 'REVERSAO_IMPAIRMENT', label: 'Reversão de Impairment' },
];

export interface RegistrarAjusteValorRequest {
  readonly tipo: TipoAjusteValor;
  readonly dataEvento: string;
  readonly valorNovo: number;
  readonly novaVidaUtilMeses?: number | null;
  readonly novoValorResidual?: number | null;
  readonly processoAdministrativo: string;
  readonly laudoAvaliacao: string;
  readonly responsavelTecnico: string;
}

export interface AjusteValorContabilData {
  readonly id: number;
  readonly bemId: string;
  readonly tipo: TipoAjusteValor | string;
  readonly dataEvento: string;
  readonly valorContabilAnterior: number;
  readonly valorNovo: number;
  readonly diferenca: number;
  readonly novaVidaUtilMeses?: number | null;
  readonly novoValorResidual?: number | null;
  readonly processoAdministrativo: string;
  readonly laudoAvaliacao: string;
  readonly responsavelTecnico: string;
  readonly usuarioId?: string | null;
  readonly criadoEm?: string | null;
  readonly version: number;
}

export type AjusteValorContabilItem = HalResource<AjusteValorContabilData>;

// ---- Depreciação em Lote & Tabela Padrão (Fase 15) ----

export interface ApurarLoteRequest {
  readonly unidadeGestoraId: number;
  readonly competencia: string;
  readonly secretariaId?: number | null;
}

export interface ResumoDepreciacaoLoteData {
  readonly unidadeGestoraId: number;
  readonly competencia: string;
  readonly secretariaId?: number | null;
  readonly totalElegiveis: number;
  readonly apurados: number;
  readonly jaApurados: number;
  readonly ignoradosNaoDepreciaveis: number;
  readonly ignoradosBaixados: number;
  readonly semParametro: number;
  readonly valorTotalDepreciado: number;
}

export type ResumoDepreciacaoLoteItem = HalResource<ResumoDepreciacaoLoteData>;

export interface TabelaDepreciacaoPadraoRequest {
  readonly enteId: number;
  readonly contaPcasp: string;
  readonly vidaUtilMeses: number;
  readonly percentualResidual: number;
  readonly depreciavel: boolean;
}

export interface TabelaDepreciacaoPadraoData {
  readonly id: number;
  readonly enteId: number;
  readonly contaPcasp: string;
  readonly vidaUtilMeses: number;
  readonly percentualResidual: number;
  readonly depreciavel: boolean;
  readonly version: number;
}

export type TabelaDepreciacaoPadraoItem = HalResource<TabelaDepreciacaoPadraoData>;
