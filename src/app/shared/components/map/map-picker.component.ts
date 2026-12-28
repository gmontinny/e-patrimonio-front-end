import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import * as maplibregl from 'maplibre-gl';
import { MapStyleService } from '../../../core/services/map-style.service';
import { GeoCoordinate } from './map.model';

@Component({
  selector: 'app-map-picker',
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
        <div class="d-flex align-items-center gap-2">
          <span class="badge bg-primary-transparent text-primary fs-11">
            <i class="ri-map-2-line me-1" aria-hidden="true"></i>
            {{ sourceLabel() }}
          </span>
          <span class="fs-12 text-muted">SRID 4326 (WGS 84)</span>
        </div>

        <div class="d-flex gap-2">
          <button
            type="button"
            class="btn btn-light border btn-sm py-1 px-2 fs-12"
            (click)="centerOnMt()"
          >
            <i class="ri-focus-3-line me-1" aria-hidden="true"></i> Centralizar MT
          </button>
          @if (!readonly() && hasValidCoordinate()) {
            <button
              type="button"
              class="btn btn-outline-danger btn-sm py-1 px-2 fs-12"
              (click)="clearCoordinate()"
            >
              <i class="ri-delete-bin-line me-1" aria-hidden="true"></i> Limpar ponto
            </button>
          }
        </div>
      </div>

      <div #mapContainer class="map-canvas" [style.height]="height()"></div>

      <div class="row g-2 align-items-end">
        <div class="col-sm-6">
          <label class="form-label fs-12 fw-medium mb-1">Latitude (-90 a 90)</label>
          <input
            type="number"
            step="0.000001"
            min="-90"
            max="90"
            class="form-control form-control-sm"
            placeholder="-15.601411"
            [disabled]="readonly()"
            [value]="latInput()"
            (change)="onManualLatChange($event)"
          />
        </div>
        <div class="col-sm-6">
          <label class="form-label fs-12 fw-medium mb-1">Longitude (-180 a 180)</label>
          <input
            type="number"
            step="0.000001"
            min="-180"
            max="180"
            class="form-control form-control-sm"
            placeholder="-56.097892"
            [disabled]="readonly()"
            [value]="lngInput()"
            (change)="onManualLngChange($event)"
          />
        </div>
      </div>

      @if (!readonly()) {
        <small class="text-muted fs-11">
          Clique no mapa vetorial ou arraste o marcador para definir a coordenada exata do local.
        </small>
      }
    </div>
  `,
})
export class MapPickerComponent {
  private readonly mapStyleService = inject(MapStyleService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly mapContainer = viewChild<ElementRef<HTMLDivElement>>('mapContainer');

  readonly coordinate = input<GeoCoordinate | null>(null);
  readonly readonly = input(false);
  readonly height = input('320px');

  readonly coordinateChange = output<GeoCoordinate | null>();

  protected readonly sourceLabel = signal('Carregando mapa vetorial...');
  protected readonly latInput = signal<string>('');
  protected readonly lngInput = signal<string>('');

  protected readonly hasValidCoordinate = computed(() => {
    const lat = Number(this.latInput());
    const lng = Number(this.lngInput());
    return (
      this.latInput() !== '' &&
      this.lngInput() !== '' &&
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    );
  });

  private map: maplibregl.Map | null = null;
  private marker: maplibregl.Marker | null = null;

  constructor() {
    effect(() => {
      const coord = this.coordinate();
      if (coord) {
        this.latInput.set(coord.latitude.toFixed(6));
        this.lngInput.set(coord.longitude.toFixed(6));
        this.syncMarker(coord.latitude, coord.longitude, true);
      } else {
        this.latInput.set('');
        this.lngInput.set('');
        this.removeMarker();
      }
    });

    afterNextRender(() => {
      void this.initMap();
    });

    this.destroyRef.onDestroy(() => {
      this.marker?.remove();
      this.map?.remove();
      this.marker = null;
      this.map = null;
    });
  }

  protected centerOnMt(): void {
    this.map?.flyTo({
      center: this.mapStyleService.defaultCenter,
      zoom: this.mapStyleService.defaultZoom,
    });
  }

  protected clearCoordinate(): void {
    this.latInput.set('');
    this.lngInput.set('');
    this.removeMarker();
    this.coordinateChange.emit(null);
  }

  protected onManualLatChange(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.latInput.set(val);
    this.emitIfValidManual();
  }

  protected onManualLngChange(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.lngInput.set(val);
    this.emitIfValidManual();
  }

  private emitIfValidManual(): void {
    if (!this.hasValidCoordinate()) {
      return;
    }
    const latitude = Number(this.latInput());
    const longitude = Number(this.lngInput());
    this.syncMarker(latitude, longitude, true);
    this.coordinateChange.emit({ latitude, longitude });
  }

  private async initMap(): Promise<void> {
    const container = this.mapContainer()?.nativeElement;
    if (!container) {
      return;
    }

    this.mapStyleService.ensurePmtilesProtocol();
    const resolved = await this.mapStyleService.resolveStyle();
    this.sourceLabel.set(resolved.label);

    const initial = this.coordinate();
    const center: [number, number] = initial
      ? [initial.longitude, initial.latitude]
      : this.mapStyleService.defaultCenter;

    try {
      this.map = new maplibregl.Map({
        container,
        style: this.mapStyleService.toAbsoluteUrl(resolved.styleUrl),
        center,
        zoom: initial ? 15 : this.mapStyleService.defaultZoom,
        transformRequest: this.mapStyleService.transformRequest,
      });

      this.map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');
      this.map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');

      if (initial) {
        this.syncMarker(initial.latitude, initial.longitude, false);
      }

      this.map.on('click', (event: maplibregl.MapMouseEvent) => {
        if (this.readonly()) {
          return;
        }
        const latitude = Number(event.lngLat.lat.toFixed(6));
        const longitude = Number(event.lngLat.lng.toFixed(6));
        this.latInput.set(latitude.toFixed(6));
        this.lngInput.set(longitude.toFixed(6));
        this.syncMarker(latitude, longitude, false);
        this.coordinateChange.emit({ latitude, longitude });
      });
    } catch {
      this.sourceLabel.set('WebGL indisponível neste navegador');
    }
  }

  private syncMarker(latitude: number, longitude: number, panTo: boolean): void {
    if (!this.map) {
      return;
    }

    if (!this.marker) {
      this.marker = new maplibregl.Marker({
        color: '#1b3281',
        draggable: !this.readonly(),
      })
        .setLngLat([longitude, latitude])
        .addTo(this.map);

      this.marker.on('dragend', () => {
        const pos = this.marker?.getLngLat();
        if (!pos) {
          return;
        }
        const lat = Number(pos.lat.toFixed(6));
        const lng = Number(pos.lng.toFixed(6));
        this.latInput.set(lat.toFixed(6));
        this.lngInput.set(lng.toFixed(6));
        this.coordinateChange.emit({ latitude: lat, longitude: lng });
      });
    } else {
      this.marker.setLngLat([longitude, latitude]);
    }

    if (panTo) {
      this.map.flyTo({ center: [longitude, latitude], zoom: Math.max(this.map.getZoom(), 14) });
    }
  }

  private removeMarker(): void {
    this.marker?.remove();
    this.marker = null;
  }
}
