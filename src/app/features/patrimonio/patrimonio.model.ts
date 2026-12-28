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
