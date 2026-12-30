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
import {
  GeoJsonFeature,
  GeoJsonFeatureCollection,
  GeoJsonPolygonGeometry,
  extractPolygonGeometry,
} from '../../../features/imoveis/imovel.model';

const ALL_IMOVEIS_SOURCE = 'imoveis-all-source';
const ALL_IMOVEIS_FILL = 'imoveis-all-fill';
const ALL_IMOVEIS_LINE = 'imoveis-all-line';

const OVERLAP_SOURCE = 'imoveis-overlap-source';
const OVERLAP_FILL = 'imoveis-overlap-fill';
const OVERLAP_LINE = 'imoveis-overlap-line';

const ACTIVE_SOURCE = 'imovel-active-source';
const ACTIVE_FILL = 'imovel-active-fill';
const ACTIVE_LINE = 'imovel-active-line';

const DRAFT_SOURCE = 'imovel-draft-source';
const DRAFT_FILL = 'imovel-draft-fill';
const DRAFT_LINE = 'imovel-draft-line';
const DRAFT_POINTS = 'imovel-draft-points';

@Component({
  selector: 'app-polygon-map-editor',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .polygon-map-canvas {
        width: 100%;
        border-radius: 0.5rem;
        border: 1px solid var(--default-border, #dee2e6);
        overflow: hidden;
      }

      .polygon-map-canvas.drawing-mode {
        cursor: crosshair;
      }
    `,
  ],
  template: `
    <div class="d-flex flex-column gap-2">
      <!-- Barra de ferramentas GIS vetorial -->
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div class="d-flex align-items-center gap-2 flex-wrap">
          <span class="badge bg-primary-transparent text-primary fs-11">
            <i class="ri-map-2-line me-1" aria-hidden="true"></i>
            {{ sourceLabel() }}
          </span>
          @if (overlapIds().length > 0) {
            <span class="badge bg-danger fs-11">
              <i class="ri-alarm-warning-line me-1" aria-hidden="true"></i>
              {{ overlapIds().length }} sobreposição(ões) destacada(s) em vermelho
            </span>
          }
        </div>

        <div class="d-flex flex-wrap gap-1">
          @if (!readonly()) {
            @if (!drawing()) {
              <button
                type="button"
                class="btn btn-outline-primary btn-sm py-1 px-2 fs-12"
                (click)="startDrawing()"
              >
                <i class="ri-shape-line me-1" aria-hidden="true"></i> Desenhar Polígono
              </button>
              <button
                type="button"
                class="btn btn-light border btn-sm py-1 px-2 fs-12"
                (click)="geoFileInput.click()"
              >
                <i class="ri-upload-2-line me-1" aria-hidden="true"></i> Importar .geojson
              </button>
              <button
                type="button"
                class="btn btn-light border btn-sm py-1 px-2 fs-12"
                (click)="showJsonEditor.set(!showJsonEditor())"
              >
                <i class="ri-code-s-slash-line me-1" aria-hidden="true"></i> GeoJSON
              </button>
            } @else {
              <span class="badge bg-warning text-dark align-self-center fs-11 px-2 py-1">
                Clique no mapa para marcar vértices ({{ draftVertices().length }})
              </span>
              <button
                type="button"
                class="btn btn-light border btn-sm py-1 px-2 fs-12"
                [disabled]="draftVertices().length === 0"
                (click)="undoVertex()"
              >
                <i class="ri-arrow-go-back-line me-1" aria-hidden="true"></i> Desfazer
              </button>
              <button
                type="button"
                class="btn btn-success btn-sm py-1 px-2 fs-12"
                [disabled]="draftVertices().length < 3"
                (click)="finishDrawing()"
              >
                <i class="ri-check-line me-1" aria-hidden="true"></i> Fechar Polígono
              </button>
              <button
                type="button"
                class="btn btn-outline-danger btn-sm py-1 px-2 fs-12"
                (click)="cancelDrawing()"
              >
                Cancelar
              </button>
            }
          }

          <button
            type="button"
            class="btn btn-light border btn-sm py-1 px-2 fs-12"
            (click)="fitActiveBounds()"
          >
            <i class="ri-focus-3-line me-1" aria-hidden="true"></i> Enquadrar
          </button>

          <input
            #geoFileInput
            type="file"
            class="d-none"
            accept=".geojson,.json,application/geo+json,application/json"
            (change)="onGeoJsonFileSelected($event)"
          />
        </div>
      </div>

      @if (geoError(); as err) {
        <div class="alert alert-danger py-2 px-3 fs-12 mb-0 d-flex justify-content-between align-items-center">
          <span><i class="ri-error-warning-line me-1" aria-hidden="true"></i>{{ err }}</span>
          <button type="button" class="btn-close btn-sm" aria-label="Fechar" (click)="geoError.set(null)"></button>
        </div>
      }

      @if (showJsonEditor() && !readonly()) {
        <div class="border rounded p-2 bg-light-subtle">
          <label class="form-label fs-12 fw-medium mb-1">
            Colar GeoJSON (<code>Polygon</code>, <code>MultiPolygon</code>, <code>Feature</code> ou <code>FeatureCollection</code> — SRID 4326)
          </label>
          <textarea
            rows="4"
            class="form-control form-control-sm font-monospace fs-11 mb-2"
            placeholder='{"type":"Polygon","coordinates":[[[-56.10,-15.60],[-56.09,-15.60],[-56.09,-15.59],[-56.10,-15.59],[-56.10,-15.60]]]}'
            [value]="rawJsonInput()"
            (input)="rawJsonInput.set($any($event.target).value)"
          ></textarea>
          <div class="d-flex justify-content-end gap-2">
            <button type="button" class="btn btn-light border btn-sm py-0 px-2" (click)="showJsonEditor.set(false)">
              Fechar
            </button>
            <button type="button" class="btn btn-primary btn-sm py-0 px-2" (click)="applyRawGeoJson()">
              Aplicar Geometria
            </button>
          </div>
        </div>
      }

      <div
        #mapContainer
        class="polygon-map-canvas"
        [class.drawing-mode]="drawing()"
        [style.height]="height()"
      ></div>
    </div>
  `,
})
export class PolygonMapEditorComponent {
  private readonly mapStyleService = inject(MapStyleService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly mapContainer = viewChild<ElementRef<HTMLDivElement>>('mapContainer');

  readonly geometry = input<GeoJsonPolygonGeometry | Record<string, unknown> | null>(null);
  readonly allFeatures = input<GeoJsonFeatureCollection | null>(null);
  readonly overlapIds = input<readonly string[]>([]);
  readonly readonly = input(false);
  readonly height = input('380px');

  readonly geometryChange = output<GeoJsonPolygonGeometry>();

  protected readonly sourceLabel = signal('Carregando mapa vetorial...');
  protected readonly drawing = signal(false);
  protected readonly draftVertices = signal<readonly [number, number][]>([]);
  protected readonly showJsonEditor = signal(false);
  protected readonly rawJsonInput = signal('');
  protected readonly geoError = signal<string | null>(null);

  private map: maplibregl.Map | null = null;
  private mapLoaded = false;

  constructor() {
    effect(() => {
      const geom = this.geometry();
      const all = this.allFeatures();
      const overlaps = this.overlapIds();
      const vertices = this.draftVertices();

      if (geom) {
        this.rawJsonInput.set(JSON.stringify(geom, null, 2));
      }

      if (this.map && this.mapLoaded) {
        this.syncLayers(all, geom, overlaps, vertices);
      }
    });

    afterNextRender(() => {
      void this.initMap();
    });

    this.destroyRef.onDestroy(() => {
      this.map?.remove();
      this.map = null;
    });
  }

  protected startDrawing(): void {
    this.geoError.set(null);
    this.draftVertices.set([]);
    this.drawing.set(true);
  }

  protected undoVertex(): void {
    this.draftVertices.update((pts) => pts.slice(0, -1));
  }

  protected cancelDrawing(): void {
    this.drawing.set(false);
    this.draftVertices.set([]);
  }

  protected finishDrawing(): void {
    const pts = this.draftVertices();
    if (pts.length < 3) {
      this.geoError.set('Marque pelo menos 3 vértices no mapa para formar um polígono.');
      return;
    }

    const ring = [...pts, pts[0]];
    const multiPolygon: GeoJsonPolygonGeometry = {
      type: 'MultiPolygon',
      coordinates: [[ring]],
    };

    this.drawing.set(false);
    this.draftVertices.set([]);
    this.geometryChange.emit(multiPolygon);
  }

  protected onGeoJsonFileSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.item(0);
    inputEl.value = '';
    if (!file) {
      return;
    }
    this.geoError.set(null);
    void file.text().then((text) => {
      this.parseAndEmitGeoJson(text);
    });
  }

  protected applyRawGeoJson(): void {
    this.geoError.set(null);
    if (this.parseAndEmitGeoJson(this.rawJsonInput())) {
      this.showJsonEditor.set(false);
    }
  }

  protected fitActiveBounds(): void {
    if (!this.map) {
      return;
    }
    const coords = this.collectLngLats(this.geometry(), this.allFeatures());
    if (coords.length === 0) {
      this.map.flyTo({
        center: this.mapStyleService.defaultCenter,
        zoom: this.mapStyleService.defaultZoom,
      });
      return;
    }

    const bounds = new maplibregl.LngLatBounds();
    for (const [lng, lat] of coords) {
      bounds.extend([lng, lat]);
    }
    this.map.fitBounds(bounds, { padding: 48, maxZoom: 17 });
  }

  private parseAndEmitGeoJson(text: string): boolean {
    try {
      const parsed = JSON.parse(text) as unknown;
      const geom = extractPolygonGeometry(parsed);
      if (!geom) {
        this.geoError.set(
          'O arquivo/texto não contém uma geometria válida do tipo Polygon ou MultiPolygon.',
        );
        return false;
      }
      this.geometryChange.emit(geom);
      return true;
    } catch {
      this.geoError.set('JSON inválido. Verifique a formatação do GeoJSON informado.');
      return false;
    }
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
    } catch {
      this.sourceLabel.set('WebGL indisponível neste navegador');
      return;
    }

    this.map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');
    this.map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');

    this.map.on('click', (e: maplibregl.MapMouseEvent) => {
      if (!this.drawing() || this.readonly()) {
        return;
      }
      const pt: [number, number] = [
        Number(e.lngLat.lng.toFixed(6)),
        Number(e.lngLat.lat.toFixed(6)),
      ];
      this.draftVertices.update((list) => [...list, pt]);
    });

    this.map.on('load', () => {
      this.mapLoaded = true;
      this.ensureSourcesAndLayers();
      this.syncLayers(
        this.allFeatures(),
        this.geometry(),
        this.overlapIds(),
        this.draftVertices(),
      );
      this.fitActiveBounds();
    });
  }

  private ensureSourcesAndLayers(): void {
    if (!this.map) {
      return;
    }
    const emptyFc = { type: 'FeatureCollection', features: [] } as unknown as GeoJsonFeatureCollection;

    if (!this.map.getSource(ALL_IMOVEIS_SOURCE)) {
      this.map.addSource(ALL_IMOVEIS_SOURCE, { type: 'geojson', data: emptyFc as never });
      this.map.addLayer({
        id: ALL_IMOVEIS_FILL,
        type: 'fill',
        source: ALL_IMOVEIS_SOURCE,
        paint: { 'fill-color': '#64748b', 'fill-opacity': 0.18 },
      });
      this.map.addLayer({
        id: ALL_IMOVEIS_LINE,
        type: 'line',
        source: ALL_IMOVEIS_SOURCE,
        paint: { 'line-color': '#475569', 'line-width': 1.5 },
      });
    }

    if (!this.map.getSource(OVERLAP_SOURCE)) {
      this.map.addSource(OVERLAP_SOURCE, { type: 'geojson', data: emptyFc as never });
      this.map.addLayer({
        id: OVERLAP_FILL,
        type: 'fill',
        source: OVERLAP_SOURCE,
        paint: { 'fill-color': '#c62828', 'fill-opacity': 0.38 },
      });
      this.map.addLayer({
        id: OVERLAP_LINE,
        type: 'line',
        source: OVERLAP_SOURCE,
        paint: { 'line-color': '#c62828', 'line-width': 3, 'line-dasharray': [2, 1.5] },
      });
    }

    if (!this.map.getSource(ACTIVE_SOURCE)) {
      this.map.addSource(ACTIVE_SOURCE, { type: 'geojson', data: emptyFc as never });
      this.map.addLayer({
        id: ACTIVE_FILL,
        type: 'fill',
        source: ACTIVE_SOURCE,
        paint: { 'fill-color': '#1b3281', 'fill-opacity': 0.3 },
      });
      this.map.addLayer({
        id: ACTIVE_LINE,
        type: 'line',
        source: ACTIVE_SOURCE,
        paint: { 'line-color': '#1b3281', 'line-width': 2.5 },
      });
    }

    if (!this.map.getSource(DRAFT_SOURCE)) {
      this.map.addSource(DRAFT_SOURCE, { type: 'geojson', data: emptyFc as never });
      this.map.addLayer({
        id: DRAFT_FILL,
        type: 'fill',
        source: DRAFT_SOURCE,
        filter: ['==', ['geometry-type'], 'Polygon'],
        paint: { 'fill-color': '#008b47', 'fill-opacity': 0.28 },
      });
      this.map.addLayer({
        id: DRAFT_LINE,
        type: 'line',
        source: DRAFT_SOURCE,
        paint: { 'line-color': '#008b47', 'line-width': 2.5, 'line-dasharray': [2, 1] },
      });
      this.map.addLayer({
        id: DRAFT_POINTS,
        type: 'circle',
        source: DRAFT_SOURCE,
        filter: ['==', ['geometry-type'], 'Point'],
        paint: {
          'circle-color': '#f2c200',
          'circle-radius': 6,
          'circle-stroke-width': 2,
          'circle-stroke-color': '#231f20',
        },
      });
    }
  }

  private syncLayers(
    allFc: GeoJsonFeatureCollection | null,
    activeGeom: GeoJsonPolygonGeometry | Record<string, unknown> | null,
    overlapIds: readonly string[],
    draftVertices: readonly [number, number][],
  ): void {
    if (!this.map) {
      return;
    }

    const emptyFc: GeoJsonFeatureCollection = { type: 'FeatureCollection', features: [] };
    const allSrc = this.map.getSource(ALL_IMOVEIS_SOURCE) as maplibregl.GeoJSONSource | undefined;
    allSrc?.setData((allFc ?? emptyFc) as never);

    // Sobreposições destacadas em vermelho a partir da coleção global de imóveis
    const overlapSet = new Set(overlapIds);
    const overlapFeatures =
      allFc?.features?.filter((f: GeoJsonFeature) => {
        const props = (f.properties ?? {}) as Record<string, unknown>;
        const fid = String(props['bemId'] ?? props['id'] ?? f.id ?? '');
        return overlapSet.has(fid);
      }) ?? [];
    const overlapSrc = this.map.getSource(OVERLAP_SOURCE) as maplibregl.GeoJSONSource | undefined;
    overlapSrc?.setData({ type: 'FeatureCollection', features: overlapFeatures } as never);

    // Polígono ativo selecionado
    const extracted = extractPolygonGeometry(activeGeom);
    const activeSrc = this.map.getSource(ACTIVE_SOURCE) as maplibregl.GeoJSONSource | undefined;
    activeSrc?.setData(
      (extracted
        ? {
            type: 'FeatureCollection',
            features: [
              {
                type: 'Feature',
                properties: {},
                geometry: extracted,
              },
            ],
          }
        : emptyFc) as never,
    );

    // Rascunho de desenho interativo
    const draftFeatures: GeoJsonFeature[] = draftVertices.map((pt) => ({
      type: 'Feature',
      properties: {},
      geometry: { type: 'Point', coordinates: pt },
    }));
    if (draftVertices.length >= 2) {
      draftFeatures.push({
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates:
            draftVertices.length >= 3 ? [...draftVertices, draftVertices[0]] : [...draftVertices],
        },
      });
    }
    if (draftVertices.length >= 3) {
      draftFeatures.push({
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [[...draftVertices, draftVertices[0]]],
        },
      });
    }
    const draftSrc = this.map.getSource(DRAFT_SOURCE) as maplibregl.GeoJSONSource | undefined;
    draftSrc?.setData({ type: 'FeatureCollection', features: draftFeatures } as never);
  }

  private collectLngLats(
    activeGeom: GeoJsonPolygonGeometry | Record<string, unknown> | null,
    allFc: GeoJsonFeatureCollection | null,
  ): [number, number][] {
    const out: [number, number][] = [];
    const pushCoords = (node: unknown): void => {
      if (!Array.isArray(node)) return;
      if (node.length >= 2 && typeof node[0] === 'number' && typeof node[1] === 'number') {
        out.push([node[0], node[1]]);
        return;
      }
      for (const child of node) {
        pushCoords(child);
      }
    };

    const extracted = extractPolygonGeometry(activeGeom);
    if (extracted) {
      pushCoords(extracted.coordinates);
    } else if (allFc?.features) {
      for (const f of allFc.features) {
        const g = extractPolygonGeometry(f);
        if (g) pushCoords(g.coordinates);
      }
    }
    return out;
  }
}
