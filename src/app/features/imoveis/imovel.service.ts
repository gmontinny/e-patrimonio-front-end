import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_URL } from '../../core/config/app-config';
import {
  HalCollection,
  HalPageResult,
  HalPagedCollection,
  PageQueryParams,
  extractHalList,
  extractHalPage,
} from '../../core/http/hal.model';
import { SKIP_ERROR_TOAST } from '../../core/http/problem-detail.model';
import {
  AtualizarImovelRequest,
  CadastrarImovelRequest,
  GeoJsonFeatureCollection,
  GeoJsonPolygonGeometry,
  ImovelItem,
  SobreposicaoImovelItem,
} from './imovel.model';

export interface ImoveisQueryParams extends PageQueryParams {
  readonly tipoImovel?: string | null;
  readonly situacaoFundiaria?: string | null;
  readonly busca?: string | null;
}

@Injectable({
  providedIn: 'root',
})
export class ImovelService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(API_URL);

  private get baseUrl(): string {
    return `${this.apiUrl}/patrimonio/imoveis`;
  }

  listImoveis(size = 200): Observable<readonly ImovelItem[]> {
    const params = new HttpParams().set('size', size);
    return this.http
      .get<HalPagedCollection<ImovelItem>>(this.baseUrl, { params })
      .pipe(map((res) => extractHalList<ImovelItem>(res)));
  }

  listImoveisPaged(query: ImoveisQueryParams = {}): Observable<HalPageResult<ImovelItem>> {
    let params = new HttpParams();
    if (query.tipoImovel?.trim()) params = params.set('tipoImovel', query.tipoImovel.trim());
    if (query.situacaoFundiaria?.trim())
      params = params.set('situacaoFundiaria', query.situacaoFundiaria.trim());
    if (query.busca?.trim()) params = params.set('busca', query.busca.trim());
    if (query.page != null) params = params.set('page', query.page);
    if (query.size != null) params = params.set('size', query.size);
    if (query.sort?.trim()) params = params.set('sort', query.sort.trim());

    return this.http
      .get<HalPagedCollection<ImovelItem>>(this.baseUrl, { params })
      .pipe(map((res) => extractHalPage<ImovelItem>(res)));
  }

  getImovel(bemId: string): Observable<ImovelItem> {
    return this.http.get<ImovelItem>(`${this.baseUrl}/${encodeURIComponent(bemId)}`);
  }

  cadastrarImovel(payload: CadastrarImovelRequest): Observable<ImovelItem> {
    return this.http.post<ImovelItem>(this.baseUrl, payload);
  }

  atualizarImovel(bemId: string, payload: AtualizarImovelRequest): Observable<ImovelItem> {
    return this.http.put<ImovelItem>(`${this.baseUrl}/${encodeURIComponent(bemId)}`, payload);
  }

  atualizarGeometria(bemId: string, geometria: GeoJsonPolygonGeometry): Observable<ImovelItem> {
    return this.http.put<ImovelItem>(
      `${this.baseUrl}/${encodeURIComponent(bemId)}/geometria`,
      geometria,
    );
  }

  listarSobreposicoes(bemId: string): Observable<readonly SobreposicaoImovelItem[]> {
    const context = new HttpContext().set(SKIP_ERROR_TOAST, true);
    return this.http
      .get<HalCollection<SobreposicaoImovelItem>>(
        `${this.baseUrl}/${encodeURIComponent(bemId)}/sobreposicoes`,
        { context },
      )
      .pipe(map((res) => extractHalList<SobreposicaoImovelItem>(res)));
  }

  getGeoJsonFeatureCollection(): Observable<GeoJsonFeatureCollection> {
    const context = new HttpContext().set(SKIP_ERROR_TOAST, true);
    return this.http.get<GeoJsonFeatureCollection>(`${this.baseUrl}/geojson`, { context });
  }
}
