import { HalResource } from '../../core/http/hal.model';

export type EsferaAdministrativa = 'FEDERAL' | 'ESTADUAL' | 'MUNICIPAL';

export interface EnteData {
  readonly id: number;
  readonly nome: string;
  readonly uf: string;
  readonly codigoIbge: string;
  readonly esfera: EsferaAdministrativa;
  readonly cnpj: string;
  readonly version: number;
}

export type EnteItem = HalResource<EnteData>;

export interface EnteRequest {
  readonly nome: string;
  readonly uf: string;
  readonly codigoIbge: string;
  readonly esfera: EsferaAdministrativa;
  readonly cnpj: string;
}

export interface UnidadeGestoraData {
  readonly id: number;
  readonly enteId: number;
  readonly codigo: string;
  readonly nome: string;
  readonly version: number;
}

export type UnidadeGestoraItem = HalResource<UnidadeGestoraData>;

export interface UnidadeGestoraRequest {
  readonly codigo: string;
  readonly nome: string;
}

export interface DescricaoEntityData {
  readonly id: number;
  readonly descricao: string;
  readonly version: number;
}

export type SecretariaItem = HalResource<DescricaoEntityData>;
export type SetorItem = HalResource<DescricaoEntityData>;

export interface LocalData {
  readonly id: number;
  readonly descricao: string;
  readonly setorId?: number | null;
  readonly latitude?: number | null;
  readonly longitude?: number | null;
  readonly version: number;
}

export type LocalItem = HalResource<LocalData>;

export interface LocalCriarRequest {
  readonly descricao: string;
  readonly setorId?: number | null;
}

export interface LocalAlterarRequest {
  readonly descricao: string;
  readonly version: number;
}

export interface LocalCoordenadaRequest {
  readonly latitude: number;
  readonly longitude: number;
  readonly version: number;
}

export const BRAZIL_UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
  'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN',
  'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
] as const;
