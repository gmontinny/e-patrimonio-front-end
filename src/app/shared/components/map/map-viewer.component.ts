import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import * as maplibregl from 'maplibre-gl';
import { MapStyleService } from '../../../core/services/map-style.service';
import { MapMarkerItem, MapRouteSegment } from './map.model';

const ROUTE_SOURCE_ID = 'transferencia-route-source';
const ROUTE_LAYER_ID = 'transferencia-route-layer';

@Component({
  selector: 'app-map-viewer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .map-canvas {
        width: 100%;
        border-radius: 0.5rem;
        border: 1px solid var(--default-border, #dee2e6);
        overflow: hidden;
      }
    `,
  ],
  template: `
    <div class="d-flex flex-column gap-2">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
        <span class="badge bg-primary-transparent text-primary fs-11">
          <i class="ri-map-2-line me-1" aria-hidden="true"></i>
          {{ sourceLabel() }}
        </span>
        <button
          type="button"
          class="btn btn-light border btn-sm py-1 px-2 fs-12"
          (click)="fitView()"
        >
          <i class="ri-focus-3-line me-1" aria-hidden="true"></i> Ajustar enquadramento
        </button>
      </div>

      <div #mapContainer class="map-canvas" [style.height]="height()"></div>
    </div>
  `,
})
export class MapViewerComponent {
  private readonly mapStyleService = inject(MapStyleService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly mapContainer = viewChild<ElementRef<HTMLDivElement>>('mapContainer');

  readonly markers = input<readonly MapMarkerItem[]>([]);
  readonly route = input<MapRouteSegment | null>(null);
  readonly height = input('360px');

  readonly markerSelected = output<MapMarkerItem>();

  protected readonly sourceLabel = signal('Carregando mapa vetorial...');

  private map: maplibregl.Map | null = null;
  private mapLoaded = false;
  private activeMarkers: maplibregl.Marker[] = [];

  constructor() {
    effect(() => {
      const markerList = this.markers();
      const routeSegment = this.route();
      if (this.map && this.mapLoaded) {
        this.renderOverlays(markerList, routeSegment);
      }
    });

    afterNextRender(() => {
      void this.initMap();
    });

    this.destroyRef.onDestroy(() => {
      this.clearMarkers();
      this.map?.remove();
      this.map = null;
    });
  }

  protected fitView(): void {
    if (!this.map) {
      return;
    }
    const allPoints = this.collectAllPoints(this.markers(), this.route());
    if (allPoints.length === 0) {
      this.map.flyTo({
        center: this.mapStyleService.defaultCenter,
        zoom: this.mapStyleService.defaultZoom,
      });
      return;
    }
    if (allPoints.length === 1) {
      this.map.flyTo({
        center: [allPoints[0].longitude, allPoints[0].latitude],
        zoom: 15,
      });
      return;
    }

    const bounds = new maplibregl.LngLatBounds();
    for (const pt of allPoints) {
      bounds.extend([pt.longitude, pt.latitude]);
    }
    this.map.fitBounds(bounds, { padding: 48, maxZoom: 15 });
  }

  private async initMap(): Promise<void> {
    const container = this.mapContainer()?.nativeElement;
    if (!container) {
      return;
    }

    this.mapStyleService.ensurePmtilesProtocol();
    const resolved = await this.mapStyleService.resolveStyle();
    this.sourceLabel.set(resolved.label);

    try {
      this.map = new maplibregl.Map({
        container,
        style: this.mapStyleService.toAbsoluteUrl(resolved.styleUrl),
        center: this.mapStyleService.defaultCenter,
        zoom: this.mapStyleService.defaultZoom,
        transformRequest: this.mapStyleService.transformRequest,
      });

      this.map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');
      this.map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');

      this.map.on('load', () => {
        this.mapLoaded = true;
        this.renderOverlays(this.markers(), this.route());
      });
    } catch {
      this.sourceLabel.set('WebGL indisponível neste navegador');
    }
  }

  private renderOverlays(
    markerList: readonly MapMarkerItem[],
    routeSegment: MapRouteSegment | null,
  ): void {
    if (!this.map) {
      return;
    }

    this.clearMarkers();
    this.clearRouteLayer();

    for (const item of markerList) {
      this.addMarker(item, item.color ?? '#1b3281');
    }

    if (routeSegment) {
      this.addMarker(routeSegment.origin, '#1b3281');
      this.addMarker(routeSegment.destination, '#008b47');

      this.map.addSource(ROUTE_SOURCE_ID, {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: { label: routeSegment.label ?? 'Transferência' },
          geometry: {
            type: 'LineString',
            coordinates: [
              [routeSegment.origin.longitude, routeSegment.origin.latitude],
              [routeSegment.destination.longitude, routeSegment.destination.latitude],
            ],
          },
        },
      });

      this.map.addLayer({
        id: ROUTE_LAYER_ID,
        type: 'line',
        source: ROUTE_SOURCE_ID,
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': '#1b3281',
          'line-width': 3.5,
          'line-dasharray': [2, 1.5],
        },
      });
    }

    this.fitView();
  }

  private addMarker(item: MapMarkerItem, color: string): void {
    if (!this.map) {
      return;
    }

    const popupHtml = item.subtitle
      ? `<strong>${this.escapeHtml(item.title)}</strong><div class="fs-12 text-muted">${this.escapeHtml(item.subtitle)}</div>`
      : `<strong>${this.escapeHtml(item.title)}</strong>`;

    const marker = new maplibregl.Marker({ color })
      .setLngLat([item.longitude, item.latitude])
      .setPopup(new maplibregl.Popup({ offset: 24 }).setHTML(popupHtml))
      .addTo(this.map);

    marker.getElement().addEventListener('click', () => this.markerSelected.emit(item));
    this.activeMarkers.push(marker);
  }

  private clearMarkers(): void {
    for (const m of this.activeMarkers) {
      m.remove();
    }
    this.activeMarkers = [];
  }

  private clearRouteLayer(): void {
    if (!this.map) {
      return;
    }
    if (this.map.getLayer(ROUTE_LAYER_ID)) {
      this.map.removeLayer(ROUTE_LAYER_ID);
    }
    if (this.map.getSource(ROUTE_SOURCE_ID)) {
      this.map.removeSource(ROUTE_SOURCE_ID);
    }
  }

  private collectAllPoints(
    markerList: readonly MapMarkerItem[],
    routeSegment: MapRouteSegment | null,
  ): MapMarkerItem[] {
    const pts = [...markerList];
    if (routeSegment) {
      pts.push(routeSegment.origin, routeSegment.destination);
    }
    return pts;
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
