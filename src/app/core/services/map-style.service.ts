import { Injectable, inject } from '@angular/core';
import * as maplibregl from 'maplibre-gl';
import { Protocol } from 'pmtiles';
import { MAP_CONFIG } from '../config/app-config';

export type VectorMapSourceMode = 'local-mt' | 'openfreemap';

export interface ResolvedMapStyle {
  readonly styleUrl: string;
  readonly sourceMode: VectorMapSourceMode;
  readonly label: string;
}

@Injectable({
  providedIn: 'root',
})
export class MapStyleService {
  private readonly mapConfig = inject(MAP_CONFIG);

  private static pmtilesRegistered = false;
  private cachedStylePromise: Promise<ResolvedMapStyle> | null = null;

  get defaultCenter(): [number, number] {
    return [this.mapConfig.defaultCenter[0], this.mapConfig.defaultCenter[1]];
  }

  get defaultZoom(): number {
    return this.mapConfig.defaultZoom;
  }

  get mtBounds(): [[number, number], [number, number]] {
    const [[minLng, minLat], [maxLng, maxLat]] = this.mapConfig.mtBounds;
    return [
      [minLng, minLat],
      [maxLng, maxLat],
    ];
  }

  ensurePmtilesProtocol(): void {
    const workerUrl = this.toAbsoluteUrl('/assets/map/maplibre-gl-worker.js');
    if (workerUrl) {
      maplibregl.setWorkerUrl(workerUrl);
    }

    if (MapStyleService.pmtilesRegistered) {
      return;
    }
    try {
      const protocol = new Protocol();
      maplibregl.addProtocol('pmtiles', protocol.tile);
      MapStyleService.pmtilesRegistered = true;
    } catch {
      // Ignore duplicate protocol registration
    }
  }

  /**
   * Detecta se o servidor vetorial local do Estado de Mato Grosso (Martin / Docker)
   * está disponível com a fonte configurada; caso contrário, usa o estilo vetorial
   * gratuito OpenFreeMap sem necessidade de chave de API.
   */
  resolveStyle(): Promise<ResolvedMapStyle> {
    if (!this.cachedStylePromise) {
      this.cachedStylePromise = this.detectBestStyle();
    }
    return this.cachedStylePromise;
  }

  resetCache(): void {
    this.cachedStylePromise = null;
  }

  /**
   * Converte URLs relativas (`/tiles/...`, `/assets/...`) em URLs absolutas
   * com `window.location.origin` para evitar erro `Failed to construct 'URL'`
   * dentro do Web Worker do MapLibre GL JS.
   */
  toAbsoluteUrl(url: string): string {
    if (!url || /^https?:\/\//i.test(url) || url.startsWith('pmtiles://') || url.startsWith('data:')) {
      return url;
    }
    const origin = globalThis.window?.location?.origin;
    if (!origin) {
      return url;
    }
    return url.startsWith('/') ? `${origin}${url}` : `${origin}/${url}`;
  }

  readonly transformRequest: maplibregl.RequestTransformFunction = (url) => ({
    url: this.toAbsoluteUrl(url),
  });

  private async detectBestStyle(): Promise<ResolvedMapStyle> {
    const { localCatalogUrl, localSourceName, localStyleUrl, fallbackStyleUrl } = this.mapConfig;

    if (typeof fetch !== 'function' || !localCatalogUrl) {
      return {
        styleUrl: fallbackStyleUrl,
        sourceMode: 'openfreemap',
        label: 'OpenStreetMap Vetorial (OpenFreeMap)',
      };
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 2000) : null;

    try {
      const response = await fetch(localCatalogUrl, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller?.signal,
      });

      if (response.ok) {
        const catalog = (await response.json()) as { tiles?: Record<string, unknown> };
        if (catalog?.tiles && localSourceName in catalog.tiles) {
          return {
            styleUrl: localStyleUrl,
            sourceMode: 'local-mt',
            label: 'Base Vetorial MT Local (OpenStreetMap / Martin)',
          };
        }
      }
    } catch {
      // Fallback silencioso para OpenFreeMap em dev quando o container tiles-mt não estiver ativo
    } finally {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    }

    return {
      styleUrl: fallbackStyleUrl,
      sourceMode: 'openfreemap',
      label: 'OpenStreetMap Vetorial (OpenFreeMap)',
    };
  }
}
