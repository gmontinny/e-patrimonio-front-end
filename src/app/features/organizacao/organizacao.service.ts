import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { stripNonDigits } from '../../core/auth/auth.model';
import { API_URL } from '../../core/config/app-config';
import { HalCollection, extractHalList } from '../../core/http/hal.model';
import {
  EnteAlterarRequest,
  EnteItem,
  EnteRequest,
  ImportacaoEntesItem,
  LocalAlterarRequest,
  LocalCoordenadaRequest,
  LocalCriarRequest,
  LocalItem,
  SecretariaItem,
  SetorItem,
  UnidadeGestoraAlterarRequest,
  UnidadeGestoraItem,
  UnidadeGestoraRequest,
} from './organizacao.model';

@Injectable({
  providedIn: 'root',
})
export class OrganizacaoService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(API_URL);

  // ---- Entes & Unidades Gestoras ----

  listEntes(): Observable<readonly EnteItem[]> {
    return this.http
      .get<HalCollection<EnteItem>>(`${this.apiUrl}/patrimonio/entes`)
      .pipe(map((res) => extractHalList<EnteItem>(res)));
  }

  createEnte(payload: EnteRequest): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/patrimonio/entes`, {
      ...payload,
      uf: payload.uf.toUpperCase(),
      cnpj: stripNonDigits(payload.cnpj),
    });
  }

  updateEnte(id: number, payload: EnteAlterarRequest): Observable<EnteItem> {
    return this.http.put<EnteItem>(`${this.apiUrl}/patrimonio/entes/${id}`, {
      ...payload,
      uf: payload.uf.toUpperCase(),
      cnpj: stripNonDigits(payload.cnpj),
    });
  }

  importarEntes(uf?: string | null): Observable<ImportacaoEntesItem> {
    let params = new HttpParams();
    if (uf?.trim()) {
      params = params.set('uf', uf.trim().toUpperCase());
    }
    return this.http.post<ImportacaoEntesItem>(
      `${this.apiUrl}/patrimonio/entes/importar`,
      null,
      { params },
    );
  }

  listUnidadesGestoras(enteId: number): Observable<readonly UnidadeGestoraItem[]> {
    return this.http
      .get<HalCollection<UnidadeGestoraItem>>(
        `${this.apiUrl}/patrimonio/entes/${enteId}/unidades-gestoras`,
      )
      .pipe(map((res) => extractHalList<UnidadeGestoraItem>(res)));
  }

  createUnidadeGestora(enteId: number, payload: UnidadeGestoraRequest): Observable<void> {
    return this.http.post<void>(
      `${this.apiUrl}/patrimonio/entes/${enteId}/unidades-gestoras`,
      payload,
    );
  }

  updateUnidadeGestora(
    enteId: number,
    ugId: number,
    payload: UnidadeGestoraAlterarRequest,
  ): Observable<UnidadeGestoraItem> {
    return this.http.put<UnidadeGestoraItem>(
      `${this.apiUrl}/patrimonio/entes/${enteId}/unidades-gestoras/${ugId}`,
      payload,
    );
  }

  // ---- Secretarias (vinculadas à Unidade Gestora) ----

  listSecretarias(unidadeGestoraId?: number | null): Observable<readonly SecretariaItem[]> {
    let params = new HttpParams();
    if (unidadeGestoraId != null) {
      params = params.set('unidadeGestoraId', unidadeGestoraId);
    }
    return this.http
      .get<HalCollection<SecretariaItem>>(`${this.apiUrl}/catalogo/secretarias`, { params })
      .pipe(map((res) => extractHalList<SecretariaItem>(res)));
  }

  createSecretaria(
    descricao: string,
    sigla?: string | null,
    unidadeGestoraId?: number | null,
  ): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/catalogo/secretarias`, {
      descricao,
      sigla: sigla?.trim() ? sigla.trim().toUpperCase() : null,
      unidadeGestoraId: unidadeGestoraId ?? null,
    });
  }

  updateSecretaria(
    id: number,
    descricao: string,
    version: number,
    sigla?: string | null,
    unidadeGestoraId?: number | null,
  ): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/catalogo/secretarias/${id}`, {
      descricao,
      sigla: sigla?.trim() ? sigla.trim().toUpperCase() : null,
      unidadeGestoraId: unidadeGestoraId ?? null,
      version,
    });
  }

  deleteSecretaria(id: number, version: number): Observable<void> {
    const params = new HttpParams().set('version', version);
    return this.http.delete<void>(`${this.apiUrl}/catalogo/secretarias/${id}`, { params });
  }

  // ---- Setores (vinculados à Secretaria) ----

  listSetores(secretariaId?: number | null): Observable<readonly SetorItem[]> {
    let params = new HttpParams();
    if (secretariaId != null) {
      params = params.set('secretariaId', secretariaId);
    }
    return this.http
      .get<HalCollection<SetorItem>>(`${this.apiUrl}/catalogo/setores`, { params })
      .pipe(map((res) => extractHalList<SetorItem>(res)));
  }

  createSetor(descricao: string, secretariaId?: number | null): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/catalogo/setores`, {
      descricao,
      secretariaId: secretariaId ?? null,
    });
  }

  updateSetor(
    id: number,
    descricao: string,
    version: number,
    secretariaId?: number | null,
  ): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/catalogo/setores/${id}`, {
      descricao,
      secretariaId: secretariaId ?? null,
      version,
    });
  }

  deleteSetor(id: number, version: number): Observable<void> {
    const params = new HttpParams().set('version', version);
    return this.http.delete<void>(`${this.apiUrl}/catalogo/setores/${id}`, { params });
  }

  // ---- Locais + Georreferenciamento (SRID 4326 — vinculados ao Setor) ----

  listLocais(setorId?: number | null): Observable<readonly LocalItem[]> {
    let params = new HttpParams();
    if (setorId != null) {
      params = params.set('setorId', setorId);
    }
    return this.http
      .get<HalCollection<LocalItem>>(`${this.apiUrl}/catalogo/locais`, { params })
      .pipe(map((res) => extractHalList<LocalItem>(res)));
  }

  createLocal(payload: LocalCriarRequest): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/catalogo/locais`, payload);
  }

  updateLocal(id: number, payload: LocalAlterarRequest): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/catalogo/locais/${id}`, payload);
  }

  updateLocalCoordenada(id: number, payload: LocalCoordenadaRequest): Observable<void> {
    return this.http.patch<void>(`${this.apiUrl}/catalogo/locais/${id}/coordenada`, payload);
  }

  deleteLocal(id: number, version: number): Observable<void> {
    const params = new HttpParams().set('version', version);
    return this.http.delete<void>(`${this.apiUrl}/catalogo/locais/${id}`, { params });
  }
}
