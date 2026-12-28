import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import {
  AccountProfile,
  PasswordUpdateRequest,
  PermissaoItem,
  UpdateAccountRequest,
  stripNonDigits,
} from '../../core/auth/auth.model';
import { API_URL } from '../../core/config/app-config';
import { HalCollection, extractHalList } from '../../core/http/hal.model';
import {
  CreateAccountRequest,
  PermissaoSaveRequest,
  RecursoItem,
  RecursoRequest,
  RecursoUpdateRequest,
  RoleItem,
  RoleRequest,
  RoleUpdateRequest,
  StatusUpdateRequest,
} from './identidade.model';

@Injectable({
  providedIn: 'root',
})
export class IdentidadeService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(API_URL);

  // ---- Contas de Usuário ----

  listAccounts(): Observable<readonly AccountProfile[]> {
    return this.http
      .get<HalCollection<AccountProfile>>(`${this.apiUrl}/accounts`)
      .pipe(map((res) => extractHalList<AccountProfile>(res)));
  }

  createAccount(payload: CreateAccountRequest): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/accounts`, {
      ...payload,
      cpf: stripNonDigits(payload.cpf),
    });
  }

  updateAccount(id: string, payload: UpdateAccountRequest): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/accounts/${id}`, payload);
  }

  changePassword(id: string, payload: PasswordUpdateRequest): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/accounts/${id}/password`, payload);
  }

  changeStatus(id: string, payload: StatusUpdateRequest): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/accounts/${id}/status`, payload);
  }

  // ---- Perfis (Roles) ----

  listRoles(): Observable<readonly RoleItem[]> {
    return this.http
      .get<HalCollection<RoleItem>>(`${this.apiUrl}/roles`)
      .pipe(map((res) => extractHalList<RoleItem>(res)));
  }

  createRole(payload: RoleRequest): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/roles`, payload);
  }

  updateRole(id: number, payload: RoleUpdateRequest): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/roles/${id}`, payload);
  }

  deleteRole(id: number, version: number): Observable<void> {
    const params = new HttpParams().set('version', version);
    return this.http.delete<void>(`${this.apiUrl}/roles/${id}`, { params });
  }

  // ---- Recursos Protegidos ----

  listRecursos(): Observable<readonly RecursoItem[]> {
    return this.http
      .get<HalCollection<RecursoItem>>(`${this.apiUrl}/recursos`)
      .pipe(map((res) => extractHalList<RecursoItem>(res)));
  }

  createRecurso(payload: RecursoRequest): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/recursos`, payload);
  }

  updateRecurso(id: number, payload: RecursoUpdateRequest): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/recursos/${id}`, payload);
  }

  deleteRecurso(id: number, version: number): Observable<void> {
    const params = new HttpParams().set('version', version);
    return this.http.delete<void>(`${this.apiUrl}/recursos/${id}`, { params });
  }

  // ---- Permissões por Usuário × Recurso ----

  listPermissoes(userId: string): Observable<readonly PermissaoItem[]> {
    return this.http
      .get<HalCollection<PermissaoItem>>(`${this.apiUrl}/accounts/${userId}/permissoes`)
      .pipe(map((res) => extractHalList<PermissaoItem>(res)));
  }

  setPermissao(
    userId: string,
    recursoId: number,
    payload: PermissaoSaveRequest,
  ): Observable<void> {
    return this.http.put<void>(
      `${this.apiUrl}/accounts/${userId}/permissoes/${recursoId}`,
      payload,
    );
  }

  deletePermissao(userId: string, recursoId: number, version: number): Observable<void> {
    const params = new HttpParams().set('version', version);
    return this.http.delete<void>(
      `${this.apiUrl}/accounts/${userId}/permissoes/${recursoId}`,
      { params },
    );
  }
}
