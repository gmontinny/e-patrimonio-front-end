import { HalResource } from '../http/hal.model';

export interface LoginRequest {
  readonly cpf: string;
  readonly password: string;
}

export interface RefreshRequest {
  readonly refreshToken: string;
}

export interface TokenPair {
  readonly accessToken: string;
  readonly refreshToken: string;
}

export type TokenResponse = HalResource<TokenPair>;

export interface AccountData {
  readonly id: string;
  readonly cpf: string;
  readonly nome: string;
  readonly email: string;
  readonly imagem?: string | null;
  readonly dataCadastro?: string;
  readonly active: boolean;
  readonly roleId?: number | null;
  readonly roleNome?: string | null;
  readonly version: number;
}

export type AccountProfile = HalResource<AccountData>;

export interface UpdateAccountRequest {
  readonly nome: string;
  readonly email: string;
  readonly imagem?: string | null;
  readonly roleId?: number | null;
  readonly version: number;
}

export interface PasswordUpdateRequest {
  readonly password: string;
  readonly version: number;
}

export interface PermissaoData {
  readonly recursoId: number;
  readonly recursoNome: string;
  readonly inserir: boolean;
  readonly consultar: boolean;
  readonly alterar: boolean;
  readonly excluir: boolean;
  readonly version: number;
}

export type PermissaoItem = HalResource<PermissaoData>;

export type PermissionOperation =
  | 'CREATE'
  | 'READ'
  | 'UPDATE'
  | 'DELETE'
  | 'inserir'
  | 'consultar'
  | 'alterar'
  | 'excluir';

export interface JwtPayload {
  readonly sub: string;
  readonly iss?: string;
  readonly version?: number;
  readonly iat?: number;
  readonly exp?: number;
}

export function stripNonDigits(value: string | null | undefined): string {
  return (value ?? '').replace(/\D/g, '');
}

export function formatCpf(value: string | null | undefined): string {
  const digits = stripNonDigits(value).slice(0, 11);
  if (digits.length <= 3) {
    return digits;
  }
  if (digits.length <= 6) {
    return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  }
  if (digits.length <= 9) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  }
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

export function decodeJwtPayload(token: string): JwtPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) {
      return null;
    }
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const decoded = atob(padded);
    const json = decodeURIComponent(
      Array.from(decoded)
        .map((c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`)
        .join(''),
    );
    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}

export function isJwtExpired(token: string, skewSeconds = 15): boolean {
  const payload = decodeJwtPayload(token);
  if (!payload?.exp) {
    return false;
  }
  return Date.now() >= (payload.exp - skewSeconds) * 1000;
}
