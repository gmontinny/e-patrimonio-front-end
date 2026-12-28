import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { stripNonDigits } from '../../core/auth/auth.model';
import { API_URL } from '../../core/config/app-config';
import { HalCollection, extractHalList } from '../../core/http/hal.model';
import {
  FornecedorItem,
  FornecedorRequest,
  FornecedorUpdateRequest,
  GrupoItem,
  MarcaItem,
  MaterialAlterarRequest,
  MaterialCriarRequest,
  MaterialItem,
  ModeloAlterarRequest,
  ModeloCriarRequest,
  ModeloItem,
  SimpleCatalogoData,
  SubgrupoItem,
} from './catalogo.model';

export type SimpleCatalogoEndpoint = 'grupos' | 'subgrupos' | 'marcas';

@Injectable({
  providedIn: 'root',
})
export class CatalogoService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(API_URL);

  // ---- Grupos / Subgrupos / Marcas ----

  listSimple(endpoint: SimpleCatalogoEndpoint): Observable<readonly SimpleCatalogoData[]> {
    return this.http
      .get<HalCollection<SimpleCatalogoData>>(`${this.apiUrl}/catalogo/${endpoint}`)
      .pipe(map((res) => extractHalList<SimpleCatalogoData>(res)));
  }

  createSimple(endpoint: SimpleCatalogoEndpoint, descricao: string): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/catalogo/${endpoint}`, { descricao });
  }

  updateSimple(
    endpoint: SimpleCatalogoEndpoint,
    id: number,
    descricao: string,
    version: number,
  ): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/catalogo/${endpoint}/${id}`, {
      descricao,
      version,
    });
  }

  deleteSimple(endpoint: SimpleCatalogoEndpoint, id: number, version: number): Observable<void> {
    const params = new HttpParams().set('version', version);
    return this.http.delete<void>(`${this.apiUrl}/catalogo/${endpoint}/${id}`, { params });
  }

  listGrupos(): Observable<readonly GrupoItem[]> {
    return this.listSimple('grupos');
  }

  listSubgrupos(): Observable<readonly SubgrupoItem[]> {
    return this.listSimple('subgrupos');
  }

  listMarcas(): Observable<readonly MarcaItem[]> {
    return this.listSimple('marcas');
  }

  // ---- Materiais ----

  listMateriais(): Observable<readonly MaterialItem[]> {
    return this.http
      .get<HalCollection<MaterialItem>>(`${this.apiUrl}/catalogo/materiais`)
      .pipe(map((res) => extractHalList<MaterialItem>(res)));
  }

  createMaterial(payload: MaterialCriarRequest): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/catalogo/materiais`, payload);
  }

  updateMaterial(id: number, payload: MaterialAlterarRequest): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/catalogo/materiais/${id}`, payload);
  }

  deleteMaterial(id: number, version: number): Observable<void> {
    const params = new HttpParams().set('version', version);
    return this.http.delete<void>(`${this.apiUrl}/catalogo/materiais/${id}`, { params });
  }

  // ---- Modelos ----

  listModelos(): Observable<readonly ModeloItem[]> {
    return this.http
      .get<HalCollection<ModeloItem>>(`${this.apiUrl}/catalogo/modelos`)
      .pipe(map((res) => extractHalList<ModeloItem>(res)));
  }

  createModelo(payload: ModeloCriarRequest): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/catalogo/modelos`, payload);
  }

  updateModelo(id: number, payload: ModeloAlterarRequest): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/catalogo/modelos/${id}`, payload);
  }

  deleteModelo(id: number, version: number): Observable<void> {
    const params = new HttpParams().set('version', version);
    return this.http.delete<void>(`${this.apiUrl}/catalogo/modelos/${id}`, { params });
  }

  // ---- Fornecedores ----

  listFornecedores(): Observable<readonly FornecedorItem[]> {
    return this.http
      .get<HalCollection<FornecedorItem>>(`${this.apiUrl}/catalogo/fornecedores`)
      .pipe(map((res) => extractHalList<FornecedorItem>(res)));
  }

  createFornecedor(payload: FornecedorRequest): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/catalogo/fornecedores`, {
      ...payload,
      cnpj: stripNonDigits(payload.cnpj),
    });
  }

  updateFornecedor(id: number, payload: FornecedorUpdateRequest): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/catalogo/fornecedores/${id}`, payload);
  }

  deleteFornecedor(id: number, version: number): Observable<void> {
    const params = new HttpParams().set('version', version);
    return this.http.delete<void>(`${this.apiUrl}/catalogo/fornecedores/${id}`, { params });
  }
}
