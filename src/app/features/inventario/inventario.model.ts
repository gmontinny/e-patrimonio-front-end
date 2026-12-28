import { HalResource } from '../../core/http/hal.model';

export type SituacaoInventario = 'ABERTO' | 'EM_ANDAMENTO' | 'ENCERRADO';
export type ResultadoConferencia =
  | 'ENCONTRADO'
  | 'NAO_LOCALIZADO'
  | 'OUTRO_SETOR'
  | 'SEM_TOMBAMENTO';

export const RESULTADOS_CONFERENCIA: readonly {
  readonly value: ResultadoConferencia;
  readonly label: string;
}[] = [
  { value: 'ENCONTRADO', label: 'Encontrado (Conforme)' },
  { value: 'NAO_LOCALIZADO', label: 'Não Localizado (Divergência)' },
  { value: 'OUTRO_SETOR', label: 'Outro Setor (Divergência)' },
  { value: 'SEM_TOMBAMENTO', label: 'Sem Tombamento (Divergência)' },
];

export interface InventarioData {
  readonly id: number;
  readonly unidadeGestoraId: number;
  readonly exercicio: number;
  readonly numeroPortaria: string;
  readonly situacao: SituacaoInventario;
  readonly dataInicio?: string | null;
  readonly dataEncerramento?: string | null;
  readonly version: number;
}

export type InventarioItem = HalResource<InventarioData>;

export interface CriarInventarioRequest {
  readonly unidadeGestoraId: number;
  readonly exercicio: number;
  readonly numeroPortaria: string;
  readonly dataInicio: string;
}

export interface InventarioEncerrarRequest {
  readonly dataEncerramento: string;
  readonly version: number;
}

export interface InventarioConferenciaData {
  readonly id: number;
  readonly inventarioId: number;
  readonly bemId: string;
  readonly resultado: ResultadoConferencia;
  readonly observacao?: string | null;
}

export type InventarioConferenciaItem = HalResource<InventarioConferenciaData>;

export interface InventarioConferenciaRequest {
  readonly bemId: string;
  readonly resultado: ResultadoConferencia;
  readonly observacao?: string | null;
}
