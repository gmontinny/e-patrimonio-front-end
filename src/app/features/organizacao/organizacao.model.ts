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

export interface EnteAlterarRequest extends EnteRequest {
  readonly version: number;
}

export interface ImportacaoEntesData {
  readonly uf: string;
  readonly importados: number;
  readonly ignoradosJaExistentes: number;
  readonly totalConsultados: number;
}

export type ImportacaoEntesItem = HalResource<ImportacaoEntesData>;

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

export interface UnidadeGestoraAlterarRequest extends UnidadeGestoraRequest {
  readonly version: number;
}

export interface DescricaoEntityData {
  readonly id: number;
  readonly descricao: string;
  readonly version: number;
}

export interface SecretariaData extends DescricaoEntityData {
  readonly sigla?: string | null;
  readonly unidadeGestoraId?: number | null;
}

export interface SetorData extends DescricaoEntityData {
  readonly secretariaId?: number | null;
}

export type SecretariaItem = HalResource<SecretariaData>;
export type SetorItem = HalResource<SetorData>;

export function formatSecretariaLabel(sec: {
  readonly sigla?: string | null;
  readonly descricao: string;
}): string {
  return sec.sigla?.trim() ? `${sec.sigla.trim().toUpperCase()} — ${sec.descricao}` : sec.descricao;
}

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
