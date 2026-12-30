import { HttpClient, HttpParams } from '@angular/common/http';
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
import {
  CriarInventarioRequest,
  InventarioConferenciaItem,
  InventarioConferenciaRequest,
  InventarioEncerrarRequest,
  InventarioItem,
} from './inventario.model';

const RECENT_INVENTARIOS_KEY = 'epatrimonio.recent_inventarios';

export interface InventariosQueryParams extends PageQueryParams {
  readonly unidadeGestoraId?: number | null;
  readonly exercicio?: number | null;
}

@Injectable({
  providedIn: 'root',
})
export class InventarioService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(API_URL);

  private get baseUrl(): string {
    return `${this.apiUrl}/patrimonio/inventarios`;
  }

  listarPaged(query: InventariosQueryParams = {}): Observable<HalPageResult<InventarioItem>> {
    let params = new HttpParams();
    if (query.unidadeGestoraId != null) {
      params = params.set('unidadeGestoraId', query.unidadeGestoraId);
    }
    if (query.exercicio != null) {
      params = params.set('exercicio', query.exercicio);
    }
    if (query.page != null) params = params.set('page', query.page);
    if (query.size != null) params = params.set('size', query.size);
    if (query.sort?.trim()) params = params.set('sort', query.sort.trim());

    return this.http
      .get<HalPagedCollection<InventarioItem>>(this.baseUrl, { params })
      .pipe(map((res) => extractHalPage<InventarioItem>(res)));
  }

  criar(payload: CriarInventarioRequest): Observable<{ id: number | null }> {
    return this.http
      .post<InventarioItem | null>(this.baseUrl, payload, { observe: 'response' })
      .pipe(
        map((resp) => {
          const bodyId = resp.body?.id;
          if (typeof bodyId === 'number') {
            this.rememberId(bodyId);
            return { id: bodyId };
          }
          const location = resp.headers.get('Location') ?? '';
          const match = /\/(\d+)(?:\?.*)?$/.exec(location);
          const parsedId = match ? Number.parseInt(match[1], 10) : null;
          if (parsedId !== null) {
            this.rememberId(parsedId);
          }
          return { id: parsedId };
        }),
      );
  }

  buscar(id: number): Observable<InventarioItem> {
    return this.http.get<InventarioItem>(`${this.baseUrl}/${id}`).pipe(
      map((inv) => {
        this.rememberId(inv.id);
        return inv;
      }),
    );
  }

  iniciar(id: number, version: number): Observable<InventarioItem> {
    const params = new HttpParams().set('version', version);
    return this.http.patch<InventarioItem>(`${this.baseUrl}/${id}/iniciar`, null, { params });
  }

  encerrar(id: number, payload: InventarioEncerrarRequest): Observable<InventarioItem> {
    return this.http.patch<InventarioItem>(`${this.baseUrl}/${id}/encerrar`, payload);
  }

  listarItens(inventarioId: number): Observable<readonly InventarioConferenciaItem[]> {
    return this.http
      .get<HalCollection<InventarioConferenciaItem>>(`${this.baseUrl}/${inventarioId}/itens`)
      .pipe(map((res) => extractHalList<InventarioConferenciaItem>(res)));
  }

  registrarItem(
    inventarioId: number,
    payload: InventarioConferenciaRequest,
  ): Observable<InventarioConferenciaItem> {
    return this.http.post<InventarioConferenciaItem>(
      `${this.baseUrl}/${inventarioId}/itens`,
      payload,
    );
  }

  getRecentIds(): readonly number[] {
    try {
      const raw = localStorage.getItem(RECENT_INVENTARIOS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed)
        ? parsed.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
        : [];
    } catch {
      return [];
    }
  }

  private rememberId(id: number): void {
    try {
      const current = this.getRecentIds().filter((existing) => existing !== id);
      localStorage.setItem(RECENT_INVENTARIOS_KEY, JSON.stringify([id, ...current].slice(0, 15)));
    } catch {
      // Ignore storage failures
    }
  }
}
