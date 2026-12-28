import { HalResource } from '../../core/http/hal.model';

export interface CreateAccountRequest {
  readonly cpf: string;
  readonly nome: string;
  readonly email: string;
  readonly password: string;
  readonly roleId?: number | null;
}

export interface StatusUpdateRequest {
  readonly active: boolean;
  readonly version: number;
}

export interface RoleData {
  readonly id: number;
  readonly nome: string;
  readonly descricao?: string | null;
  readonly version: number;
}

export type RoleItem = HalResource<RoleData>;

export interface RoleRequest {
  readonly nome: string;
  readonly descricao?: string | null;
}

export interface RoleUpdateRequest extends RoleRequest {
  readonly version: number;
}

export interface RecursoData {
  readonly id: number;
  readonly nome: string;
  readonly descricao: string;
  readonly ordem?: number | null;
  readonly icone?: string | null;
  readonly url?: string | null;
  readonly version: number;
}

export type RecursoItem = HalResource<RecursoData>;

export interface RecursoRequest {
  readonly nome: string;
  readonly descricao: string;
  readonly ordem?: number | null;
  readonly icone?: string | null;
  readonly url?: string | null;
}

export interface RecursoUpdateRequest extends RecursoRequest {
  readonly version: number;
}

export interface PermissaoSaveRequest {
  readonly inserir: boolean;
  readonly consultar: boolean;
  readonly alterar: boolean;
  readonly excluir: boolean;
  readonly version: number;
}
