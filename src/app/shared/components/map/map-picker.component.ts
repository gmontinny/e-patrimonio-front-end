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

      .pending-confirm-bar {
        background-color: rgba(242, 194, 0, 0.16);
        border: 1px solid #f2c200;
        color: #231f20;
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

        <div class="d-flex flex-wrap gap-2">
          @if (!readonly()) {
            <button
              type="button"
              class="btn btn-outline-primary btn-sm py-1 px-2 fs-12"
              [disabled]="locatingUser()"
              (click)="useMyLocation()"
            >
              @if (locatingUser()) {
                <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
              } @else {
                <i class="ri-crosshair-2-line me-1" aria-hidden="true"></i>
              }
              Usar minha localização
            </button>
          }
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

      @if (geoError(); as err) {
        <div class="alert alert-warning py-1 px-2 fs-12 mb-0 d-flex justify-content-between align-items-center">
          <span><i class="ri-information-line me-1" aria-hidden="true"></i>{{ err }}</span>
          <button type="button" class="btn-close btn-sm" aria-label="Fechar" (click)="geoError.set(null)"></button>
        </div>
      }

      <div #mapContainer class="map-canvas" [style.height]="height()"></div>

      <!-- Barra de confirmação explícita ao mover/marcar pino (Estado Pendente: Dourado MT #F2C200) -->
      @if (pendingCoordinate(); as pending) {
        <div class="pending-confirm-bar rounded p-2 px-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div class="fs-12">
            <i class="ri-map-pin-user-line me-1 fw-bold" aria-hidden="true"></i>
            <strong>Posição pendente de confirmação:</strong>
            <code class="ms-1 text-dark">
              {{ pending.latitude.toFixed(6) }}, {{ pending.longitude.toFixed(6) }}
            </code>
          </div>
          <div class="d-flex gap-2">
            <button
              type="button"
              class="btn btn-light border btn-sm py-1 px-2 fs-12"
              (click)="cancelPending()"
            >
              <i class="ri-arrow-go-back-line me-1" aria-hidden="true"></i> Cancelar / Restaurar
            </button>
            <button
              type="button"
              class="btn btn-success btn-sm py-1 px-2 fs-12"
              (click)="confirmPending()"
            >
              <i class="ri-check-line me-1" aria-hidden="true"></i> Confirmar Localização
            </button>
          </div>
        </div>
      }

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
          Clique no mapa vetorial ou arraste o pino para reposicionar — confirme a localização na barra amarela para aplicar.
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
  /** Quando true, exige clique em "Confirmar Localização" antes de emitir `coordinateChange`/`coordinateConfirmed`. */
  readonly requireConfirmation = input(true);

  readonly coordinateChange = output<GeoCoordinate | null>();
  readonly coordinateConfirmed = output<GeoCoordinate>();

  protected readonly sourceLabel = signal('Carregando mapa vetorial...');
  protected readonly latInput = signal<string>('');
  protected readonly lngInput = signal<string>('');
  protected readonly pendingCoordinate = signal<GeoCoordinate | null>(null);
  protected readonly locatingUser = signal(false);
  protected readonly geoError = signal<string | null>(null);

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
  private markerColor: '#1b3281' | '#f2c200' = '#1b3281';
  private confirmedSnapshot: GeoCoordinate | null = null;

  constructor() {
    effect(() => {
      const coord = this.coordinate();
      this.confirmedSnapshot = coord ? { ...coord } : null;
      this.pendingCoordinate.set(null);
      if (coord) {
        this.latInput.set(coord.latitude.toFixed(6));
        this.lngInput.set(coord.longitude.toFixed(6));
        this.syncMarker(coord.latitude, coord.longitude, true, '#1b3281');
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

  protected useMyLocation(): void {
    this.geoError.set(null);
    if (!globalThis.navigator?.geolocation) {
      this.geoError.set('Geolocalização não suportada pelo navegador.');
      return;
    }

    this.locatingUser.set(true);
    globalThis.navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.locatingUser.set(false);
        const latitude = Number(pos.coords.latitude.toFixed(6));
        const longitude = Number(pos.coords.longitude.toFixed(6));
        this.proposeCoordinate({ latitude, longitude }, true);
      },
      () => {
        this.locatingUser.set(false);
        this.geoError.set(
          'Não foi possível obter sua localização atual. Verifique as permissões do navegador.',
        );
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  protected clearCoordinate(): void {
    this.pendingCoordinate.set(null);
    this.confirmedSnapshot = null;
    this.latInput.set('');
    this.lngInput.set('');
    this.removeMarker();
    this.coordinateChange.emit(null);
  }

  protected confirmPending(): void {
    const pending = this.pendingCoordinate();
    if (!pending) {
      return;
    }
    this.confirmedSnapshot = { ...pending };
    this.pendingCoordinate.set(null);
    this.latInput.set(pending.latitude.toFixed(6));
    this.lngInput.set(pending.longitude.toFixed(6));
    this.syncMarker(pending.latitude, pending.longitude, false, '#1b3281');
    this.coordinateChange.emit(pending);
    this.coordinateConfirmed.emit(pending);
  }

  protected cancelPending(): void {
    this.pendingCoordinate.set(null);
    if (this.confirmedSnapshot) {
      this.latInput.set(this.confirmedSnapshot.latitude.toFixed(6));
      this.lngInput.set(this.confirmedSnapshot.longitude.toFixed(6));
      this.syncMarker(
        this.confirmedSnapshot.latitude,
        this.confirmedSnapshot.longitude,
        true,
        '#1b3281',
      );
    } else {
      this.latInput.set('');
      this.lngInput.set('');
      this.removeMarker();
    }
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
    const latitude = Number(Number(this.latInput()).toFixed(6));
    const longitude = Number(Number(this.lngInput()).toFixed(6));
    this.proposeCoordinate({ latitude, longitude }, true);
  }

  private proposeCoordinate(coord: GeoCoordinate, panTo: boolean): void {
    this.latInput.set(coord.latitude.toFixed(6));
    this.lngInput.set(coord.longitude.toFixed(6));

    if (this.requireConfirmation()) {
      this.pendingCoordinate.set(coord);
      this.syncMarker(coord.latitude, coord.longitude, panTo, '#f2c200');
    } else {
      this.confirmedSnapshot = { ...coord };
      this.pendingCoordinate.set(null);
      this.syncMarker(coord.latitude, coord.longitude, panTo, '#1b3281');
      this.coordinateChange.emit(coord);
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
        this.syncMarker(initial.latitude, initial.longitude, false, '#1b3281');
      }

      this.map.on('click', (event: maplibregl.MapMouseEvent) => {
        if (this.readonly()) {
          return;
        }
        const latitude = Number(event.lngLat.lat.toFixed(6));
        const longitude = Number(event.lngLat.lng.toFixed(6));
        this.proposeCoordinate({ latitude, longitude }, false);
      });
    } catch {
      this.sourceLabel.set('WebGL indisponível neste navegador');
    }
  }

  private syncMarker(
    latitude: number,
    longitude: number,
    panTo: boolean,
    color: '#1b3281' | '#f2c200',
  ): void {
    if (!this.map) {
      return;
    }

    if (this.marker && this.markerColor !== color) {
      this.marker.remove();
      this.marker = null;
    }

    if (!this.marker) {
      this.markerColor = color;
      this.marker = new maplibregl.Marker({
        color,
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
        this.proposeCoordinate({ latitude: lat, longitude: lng }, false);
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
