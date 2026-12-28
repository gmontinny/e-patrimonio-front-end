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

const POINTS_SOURCE_ID = 'patrimonio-points-source';
const CLUSTERS_LAYER_ID = 'patrimonio-clusters-layer';
const CLUSTER_COUNT_LAYER_ID = 'patrimonio-cluster-count-layer';
const UNCLUSTERED_LAYER_ID = 'patrimonio-unclustered-layer';
const UNCLUSTERED_COUNT_LAYER_ID = 'patrimonio-unclustered-count-layer';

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
        <div class="d-flex align-items-center gap-2 flex-wrap">
          <span class="badge bg-primary-transparent text-primary fs-11">
            <i class="ri-map-2-line me-1" aria-hidden="true"></i>
            {{ sourceLabel() }}
          </span>
          @if (clustered() && markers().length > 1) {
            <span class="badge bg-light text-muted border fs-11">
              <i class="ri-bubble-chart-line me-1" aria-hidden="true"></i> Clusterização WebGL ativa
            </span>
          }
        </div>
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
  readonly clustered = input(true);

  readonly markerSelected = output<MapMarkerItem>();

  protected readonly sourceLabel = signal('Carregando mapa vetorial...');

  private map: maplibregl.Map | null = null;
  private mapLoaded = false;
  private activeDomMarkers: maplibregl.Marker[] = [];
  private activePopup: maplibregl.Popup | null = null;
  private markerById = new Map<string, MapMarkerItem>();
  private clusterHandlersBound = false;

  constructor() {
    effect(() => {
      const markerList = this.markers();
      const routeSegment = this.route();
      const useClusters = this.clustered();
      if (this.map && this.mapLoaded) {
        this.renderOverlays(markerList, routeSegment, useClusters);
      }
    });

    afterNextRender(() => {
      void this.initMap();
    });

    this.destroyRef.onDestroy(() => {
      this.activePopup?.remove();
      this.clearDomMarkers();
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
        this.renderOverlays(this.markers(), this.route(), this.clustered());
      });
    } catch {
      this.sourceLabel.set('WebGL indisponível neste navegador');
    }
  }

  private renderOverlays(
    markerList: readonly MapMarkerItem[],
    routeSegment: MapRouteSegment | null,
    useClusters: boolean,
  ): void {
    if (!this.map) {
      return;
    }

    this.activePopup?.remove();
    this.clearDomMarkers();
    this.clearRouteLayer();
    this.clearClusterLayers();

    this.markerById = new Map(markerList.map((m) => [String(m.id), m]));

    // Usa camada vetorial GeoJSON clusterizada na GPU quando há múltiplos pontos ou contagem agregada
    if (useClusters && !routeSegment && markerList.length > 0) {
      this.renderClusteredGeoJson(markerList);
    } else {
      for (const item of markerList) {
        this.addDomMarker(item, item.color ?? '#1b3281');
      }
    }

    if (routeSegment) {
      this.addDomMarker(routeSegment.origin, '#1b3281');
      this.addDomMarker(routeSegment.destination, '#008b47');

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

  private renderClusteredGeoJson(markerList: readonly MapMarkerItem[]): void {
    if (!this.map) {
      return;
    }

    const features = markerList.map((item) => ({
      type: 'Feature' as const,
      properties: {
        id: String(item.id),
        title: item.title,
        subtitle: item.subtitle ?? '',
        color: item.color ?? '#1b3281',
        count: item.count ?? 1,
      },
      geometry: {
        type: 'Point' as const,
        coordinates: [item.longitude, item.latitude] as [number, number],
      },
    }));

    this.map.addSource(POINTS_SOURCE_ID, {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features,
      },
      cluster: true,
      clusterMaxZoom: 14,
      clusterRadius: 50,
      clusterProperties: {
        sumCount: ['+', ['get', 'count']],
      },
    });

    // Círculos de cluster na paleta institucional MT
    this.map.addLayer({
      id: CLUSTERS_LAYER_ID,
      type: 'circle',
      source: POINTS_SOURCE_ID,
      filter: ['has', 'point_count'],
      paint: {
        'circle-color': [
          'step',
          ['coalesce', ['get', 'sumCount'], ['get', 'point_count']],
          '#1b3281',
          25,
          '#008b47',
          100,
          '#f2c200',
        ],
        'circle-radius': [
          'step',
          ['coalesce', ['get', 'sumCount'], ['get', 'point_count']],
          18,
          25,
          23,
          100,
          28,
        ],
        'circle-stroke-width': 2.5,
        'circle-stroke-color': '#ffffff',
      },
    });

    // Contagem total de bens dentro do cluster
    this.map.addLayer({
      id: CLUSTER_COUNT_LAYER_ID,
      type: 'symbol',
      source: POINTS_SOURCE_ID,
      filter: ['has', 'point_count'],
      layout: {
        'text-field': ['to-string', ['coalesce', ['get', 'sumCount'], ['get', 'point_count']]],
        'text-font': ['Noto Sans Bold'],
        'text-size': 12,
      },
      paint: {
        'text-color': [
          'step',
          ['coalesce', ['get', 'sumCount'], ['get', 'point_count']],
          '#ffffff',
          100,
          '#231f20',
        ],
      },
    });

    // Pontos individuais / agregados por Local
    this.map.addLayer({
      id: UNCLUSTERED_LAYER_ID,
      type: 'circle',
      source: POINTS_SOURCE_ID,
      filter: ['!', ['has', 'point_count']],
      paint: {
        'circle-color': ['get', 'color'],
        'circle-radius': ['case', ['>', ['get', 'count'], 1], 14, 9],
        'circle-stroke-width': 2,
        'circle-stroke-color': '#ffffff',
      },
    });

    // Badge numérico quando o ponto representa um Local com múltiplos bens (> 1)
    this.map.addLayer({
      id: UNCLUSTERED_COUNT_LAYER_ID,
      type: 'symbol',
      source: POINTS_SOURCE_ID,
      filter: ['all', ['!', ['has', 'point_count']], ['>', ['get', 'count'], 1]],
      layout: {
        'text-field': ['to-string', ['get', 'count']],
        'text-font': ['Noto Sans Bold'],
        'text-size': 11,
      },
      paint: {
        'text-color': '#ffffff',
      },
    });

    if (!this.clusterHandlersBound) {
      this.bindClusterInteractions();
      this.clusterHandlersBound = true;
    }
  }

  private bindClusterInteractions(): void {
    if (!this.map) {
      return;
    }

    this.map.on('click', CLUSTERS_LAYER_ID, async (event) => {
      if (!this.map) return;
      const features = this.map.queryRenderedFeatures(event.point, {
        layers: [CLUSTERS_LAYER_ID],
      });
      const clusterFeature = features[0];
      const clusterId = clusterFeature?.properties?.['cluster_id'] as number | undefined;
      if (clusterId === undefined || clusterFeature.geometry.type !== 'Point') {
        return;
      }

      const source = this.map.getSource(POINTS_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
      if (!source) return;

      try {
        const zoom = await source.getClusterExpansionZoom(clusterId);
        const [lng, lat] = clusterFeature.geometry.coordinates;
        this.map.easeTo({ center: [lng, lat], zoom });
      } catch {
        // Ignore expansion errors if cluster disappeared
      }
    });

    this.map.on('click', UNCLUSTERED_LAYER_ID, (event) => {
      if (!this.map) return;
      const feature = event.features?.[0];
      if (!feature || feature.geometry.type !== 'Point') {
        return;
      }

      const id = String(feature.properties?.['id'] ?? '');
      const title = String(feature.properties?.['title'] ?? '');
      const subtitle = String(feature.properties?.['subtitle'] ?? '');
      const [lng, lat] = feature.geometry.coordinates;

      const popupHtml = subtitle
        ? `<strong>${this.escapeHtml(title)}</strong><div class="fs-12 text-muted mt-1">${this.escapeHtml(subtitle)}</div>`
        : `<strong>${this.escapeHtml(title)}</strong>`;

      this.activePopup?.remove();
      this.activePopup = new maplibregl.Popup({ offset: 14 })
        .setLngLat([lng, lat])
        .setHTML(popupHtml)
        .addTo(this.map);

      const original = this.markerById.get(id);
      if (original) {
        this.markerSelected.emit(original);
      }
    });

    for (const layerId of [CLUSTERS_LAYER_ID, UNCLUSTERED_LAYER_ID]) {
      this.map.on('mouseenter', layerId, () => {
        if (this.map) this.map.getCanvas().style.cursor = 'pointer';
      });
      this.map.on('mouseleave', layerId, () => {
        if (this.map) this.map.getCanvas().style.cursor = '';
      });
    }
  }

  private addDomMarker(item: MapMarkerItem, color: string): void {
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
    this.activeDomMarkers.push(marker);
  }

  private clearDomMarkers(): void {
    for (const m of this.activeDomMarkers) {
      m.remove();
    }
    this.activeDomMarkers = [];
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

  private clearClusterLayers(): void {
    if (!this.map) {
      return;
    }
    for (const layerId of [
      UNCLUSTERED_COUNT_LAYER_ID,
      UNCLUSTERED_LAYER_ID,
      CLUSTER_COUNT_LAYER_ID,
      CLUSTERS_LAYER_ID,
    ]) {
      if (this.map.getLayer(layerId)) {
        this.map.removeLayer(layerId);
      }
    }
    if (this.map.getSource(POINTS_SOURCE_ID)) {
      this.map.removeSource(POINTS_SOURCE_ID);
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
