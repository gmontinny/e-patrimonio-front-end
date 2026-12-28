import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_URL } from '../../core/config/app-config';
import { HalCollection, extractHalList } from '../../core/http/hal.model';
import {
  CriticaTceItem,
  GerarRemessaRequest,
  LayoutTceItem,
  ProtocoloTceRequest,
  RemessaTceItem,
  extractFilenameFromDisposition,
} from './integracao-tce.model';

const RECENT_REMESSAS_KEY = 'epatrimonio.recent_remessas_tce';

export interface DownloadedArchive {
  readonly blob: Blob;
  readonly filename: string;
}

@Injectable({
  providedIn: 'root',
})
export class IntegracaoTceService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(API_URL);

  private get baseUrl(): string {
    return `${this.apiUrl}/integracao/tce`;
  }

  listarLayouts(): Observable<readonly LayoutTceItem[]> {
    return this.http
      .get<HalCollection<LayoutTceItem>>(`${this.baseUrl}/layouts`)
      .pipe(map((res) => extractHalList<LayoutTceItem>(res)));
  }

  preValidar(payload: GerarRemessaRequest): Observable<readonly CriticaTceItem[]> {
    return this.http.post<readonly CriticaTceItem[]>(
      `${this.baseUrl}/remessas/pre-validar`,
      payload,
    );
  }

  gerarRemessa(payload: GerarRemessaRequest): Observable<RemessaTceItem> {
    return this.http.post<RemessaTceItem>(`${this.baseUrl}/remessas`, payload).pipe(
      map((remessa) => {
        if (typeof remessa?.id === 'number') {
          this.rememberRemessaId(remessa.id);
        }
        return remessa;
      }),
    );
  }

  buscarRemessa(id: number): Observable<RemessaTceItem> {
    return this.http.get<RemessaTceItem>(`${this.baseUrl}/remessas/${id}`).pipe(
      map((remessa) => {
        this.rememberRemessaId(remessa.id);
        return remessa;
      }),
    );
  }

  downloadArquivo(id: number): Observable<DownloadedArchive | null> {
    return this.http
      .get(`${this.baseUrl}/remessas/${id}/arquivo`, {
        observe: 'response',
        responseType: 'blob',
      })
      .pipe(
        map((resp) => {
          if (resp.status === 204 || !resp.body || resp.body.size === 0) {
            return null;
          }
          const filename = extractFilenameFromDisposition(
            resp.headers.get('Content-Disposition'),
            `remessa-tce-${id}.bin`,
          );
          return { blob: resp.body, filename };
        }),
      );
  }

  registrarProtocolo(id: number, payload: ProtocoloTceRequest): Observable<RemessaTceItem> {
    return this.http.patch<RemessaTceItem>(
      `${this.baseUrl}/remessas/${id}/protocolo`,
      payload,
    );
  }

  getRecentRemessaIds(): readonly number[] {
    try {
      const raw = localStorage.getItem(RECENT_REMESSAS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed)
        ? parsed.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
        : [];
    } catch {
      return [];
    }
  }

  private rememberRemessaId(id: number): void {
    try {
      const current = this.getRecentRemessaIds().filter((existing) => existing !== id);
      localStorage.setItem(RECENT_REMESSAS_KEY, JSON.stringify([id, ...current].slice(0, 20)));
    } catch {
      // Ignore storage errors
    }
  }
}
