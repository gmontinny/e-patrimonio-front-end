import { HalResource } from '../../core/http/hal.model';

export interface SimpleCatalogoData {
  readonly id: number;
  readonly descricao: string;
  readonly version: number;
}

export type GrupoItem = HalResource<SimpleCatalogoData>;
export type SubgrupoItem = HalResource<SimpleCatalogoData>;
export type MarcaItem = HalResource<SimpleCatalogoData>;

export interface MaterialData {
  readonly id: number;
  readonly descricao: string;
  readonly subgrupoId: number;
  readonly version: number;
}

export type MaterialItem = HalResource<MaterialData>;

export interface MaterialCriarRequest {
  readonly descricao: string;
  readonly subgrupoId: number;
}

export interface MaterialAlterarRequest {
  readonly descricao: string;
  readonly version: number;
}

export interface ModeloData {
  readonly id: number;
  readonly descricao: string;
  readonly marcaId: number;
  readonly version: number;
}

export type ModeloItem = HalResource<ModeloData>;

export interface ModeloCriarRequest {
  readonly descricao: string;
  readonly marcaId: number;
}

export interface ModeloAlterarRequest {
  readonly descricao: string;
  readonly version: number;
}

export interface FornecedorData {
  readonly id: number;
  readonly razaoSocial: string;
  readonly nomeFantasia: string;
  readonly cnpj: string;
  readonly email: string;
  readonly telefone?: string | null;
  readonly celular?: string | null;
  readonly contato?: string | null;
  readonly endereco: string;
  readonly bairro: string;
  readonly version: number;
}

export type FornecedorItem = HalResource<FornecedorData>;

export interface FornecedorRequest {
  readonly razaoSocial: string;
  readonly nomeFantasia: string;
  readonly cnpj: string;
  readonly email: string;
  readonly telefone?: string | null;
  readonly celular?: string | null;
  readonly contato?: string | null;
  readonly endereco: string;
  readonly bairro: string;
}

export interface FornecedorUpdateRequest {
  readonly razaoSocial: string;
  readonly nomeFantasia: string;
  readonly email: string;
  readonly telefone?: string | null;
  readonly celular?: string | null;
  readonly contato?: string | null;
  readonly endereco: string;
  readonly bairro: string;
  readonly version: number;
}
