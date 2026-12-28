import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { ParsedProblemDetail, parseBlobHttpError, parseHttpError } from '../../../../core/http/problem-detail.model';
import { ConfirmDialogService } from '../../../../core/services/confirm-dialog.service';
import { ToastService } from '../../../../core/services/toast.service';
import { LookupFieldComponent } from '../../../../shared/components/lookup/lookup-field.component';
import { LookupOption } from '../../../../shared/components/lookup/lookup.model';
import { MapPickerComponent } from '../../../../shared/components/map/map-picker.component';
import { MapViewerComponent } from '../../../../shared/components/map/map-viewer.component';
import { GeoCoordinate, MapRouteSegment } from '../../../../shared/components/map/map.model';
import { ProblemAlertComponent } from '../../../../shared/components/problem-alert/problem-alert.component';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge.component';
import { HasPermissionDirective } from '../../../../shared/directives/has-permission.directive';
import { LocalItem } from '../../../organizacao/organizacao.model';
import { RelatorioService } from '../../../relatorios/relatorio.service';
import { BemItem, TransferenciaItem } from '../../patrimonio.model';
import { PatrimonioService } from '../../patrimonio.service';

@Component({
  selector: 'app-bem-transferencias-tab',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    LookupFieldComponent,
    MapPickerComponent,
    MapViewerComponent,
    ProblemAlertComponent,
    StatusBadgeComponent,
    HasPermissionDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-problem-alert
      [problem]="problem()"
      (dismissed)="problem.set(null)"
      (reloadRequested)="load()"
    />

    @if (!bem().statusBaixa) {
      <div *appHasPermission="'patrimonio:UPDATE'" class="card border mb-3">
        <div class="card-header bg-light py-2 d-flex justify-content-between align-items-center">
          <span class="fw-semibold fs-13">
            <i class="ri-truck-line text-primary me-1" aria-hidden="true"></i> Nova Transferência
          </span>
          <button
            type="button"
            class="btn btn-sm btn-link text-decoration-none p-0"
            (click)="showDestinationPicker.set(!showDestinationPicker())"
          >
            {{ showDestinationPicker() ? 'Ocultar mapa de destino' : 'Definir ponto no mapa (opcional)' }}
          </button>
        </div>

        <form [formGroup]="form" (ngSubmit)="submitTransfer()" novalidate>
          <div class="card-body">
            <div class="row g-3 align-items-end">
              <div class="col-md-7">
                <label class="form-label fw-medium fs-13">Local de Destino *</label>
                <app-lookup-field
                  [options]="localOptions()"
                  modalTitle="Selecionar Local de Destino"
                  placeholder="Pesquisar local de destino..."
                  formControlName="localDestinoId"
                  [invalid]="form.controls.localDestinoId.invalid && form.controls.localDestinoId.touched"
                  (optionSelected)="onLocalSelected($event)"
                />
              </div>

              <div class="col-md-3">
                <label class="form-label fw-medium fs-13">Data da Transferência</label>
                <input type="date" class="form-control" formControlName="data" />
              </div>

              <div class="col-md-2 d-grid">
                <button type="submit" class="btn btn-primary" [disabled]="saving()">
                  @if (saving()) {
                    <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                  }
                  Transferir
                </button>
              </div>
            </div>

            @if (showDestinationPicker()) {
              <div class="mt-3 pt-3 border-top">
                <app-map-picker
                  [coordinate]="destCoordinate()"
                  height="260px"
                  (coordinateChange)="destCoordinate.set($event)"
                />
              </div>
            }
          </div>
        </form>
      </div>
    } @else {
      <div class="alert alert-warning fs-13 mb-3">
        <i class="ri-lock-line me-1" aria-hidden="true"></i>
        Bem baixado: novas transferências estão bloqueadas.
      </div>
    }

    @if (selectedRoute(); as route) {
      <div class="card border mb-3">
        <div class="card-header bg-light py-2 d-flex justify-content-between align-items-center">
          <span class="fw-semibold fs-13">
            <i class="ri-route-line text-primary me-1" aria-hidden="true"></i>
            Rota Vetorial: Origem → Destino
          </span>
          <small class="text-muted">Pino Azul: Origem • Pino Verde: Destino</small>
        </div>
        <div class="card-body">
          <app-map-viewer [route]="route" height="300px" />
        </div>
      </div>
    }

    <div class="card border mb-0">
      <div class="card-header bg-light py-2 d-flex justify-content-between align-items-center">
        <span class="fw-semibold fs-13">Histórico de Transferências ({{ transferencias().length }})</span>
        <button type="button" class="btn btn-light border btn-sm py-0 px-2" (click)="load()" [disabled]="loading()">
          <i class="ri-refresh-line" aria-hidden="true"></i>
        </button>
      </div>

      <div class="table-responsive">
        <table class="table table-sm table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th>Data</th>
              <th>Origem</th>
              <th>Destino</th>
              <th class="text-center">Situação</th>
              <th class="text-end">Ações</th>
            </tr>
          </thead>
          <tbody>
            @if (loading()) {
              <tr>
                <td colspan="5" class="text-center py-4 text-muted">Carregando transferências...</td>
              </tr>
            } @else {
              @for (item of transferencias(); track item.id) {
                <tr
                  style="cursor: pointer"
                  [class.table-primary]="selectedTransfer()?.id === item.id"
                  (click)="selectedTransfer.set(item)"
                >
                  <td class="text-nowrap">{{ item.data || '—' }}</td>
                  <td>{{ localName(item.localOrigemId) }}</td>
                  <td class="fw-medium">{{ localName(item.localDestinoId) }}</td>
                  <td class="text-center">
                    <app-status-badge [status]="item.situacao" />
                  </td>
                  <td class="text-end text-nowrap" (click)="$event.stopPropagation()">
                    <button
                      *appHasPermission="'relatorios:READ'"
                      type="button"
                      class="btn btn-sm btn-outline-primary me-1 py-0 px-2"
                      [disabled]="printingId() === item.id"
                      title="Imprimir Termo de Transferência (PDF)"
                      (click)="emitirTermoTransferencia(item)"
                    >
                      @if (printingId() === item.id) {
                        <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
                      } @else {
                        <i class="ri-file-pdf-2-line me-1" aria-hidden="true"></i>Termo (PDF)
                      }
                    </button>
                    @if (item.situacao === 'EM_TRANSITO') {
                      <button
                        *appHasPermission="'patrimonio:UPDATE'"
                        type="button"
                        class="btn btn-sm btn-success me-1 py-0 px-2"
                        [disabled]="actingId() === item.id"
                        (click)="receber(item)"
                      >
                        <i class="ri-check-line me-1" aria-hidden="true"></i> Receber
                      </button>
                      <button
                        *appHasPermission="'patrimonio:UPDATE'"
                        type="button"
                        class="btn btn-sm btn-outline-danger py-0 px-2"
                        [disabled]="actingId() === item.id"
                        (click)="recusar(item)"
                      >
                        <i class="ri-close-line me-1" aria-hidden="true"></i> Recusar
                      </button>
                    } @else {
                      <span class="fs-12 text-muted">v{{ item.version }}</span>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="text-center py-4 text-muted">
                    Nenhuma transferência registrada para este bem.
                  </td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class BemTransferenciasTabComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly patrimonioService = inject(PatrimonioService);
  private readonly relatorioService = inject(RelatorioService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toastService = inject(ToastService);

  readonly bem = input.required<BemItem>();
  readonly locais = input<readonly LocalItem[]>([]);
  readonly bemChanged = output<void>();

  protected readonly transferencias = signal<readonly TransferenciaItem[]>([]);
  protected readonly selectedTransfer = signal<TransferenciaItem | null>(null);
  protected readonly destCoordinate = signal<GeoCoordinate | null>(null);
  protected readonly showDestinationPicker = signal(false);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly actingId = signal<number | null>(null);
  protected readonly printingId = signal<number | null>(null);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);

  protected readonly localMap = computed(() => new Map(this.locais().map((l) => [l.id, l])));

  protected readonly localOptions = computed<readonly LookupOption<LocalItem>[]>(() =>
    this.locais().map((l) => ({
      id: l.id,
      code: l.id,
      label: l.descricao,
      subtitle:
        l.latitude !== null && l.latitude !== undefined
          ? `${Number(l.latitude).toFixed(4)}, ${Number(l.longitude).toFixed(4)}`
          : undefined,
      raw: l,
    })),
  );

  protected readonly selectedRoute = computed<MapRouteSegment | null>(() => {
    const t = this.selectedTransfer() ?? this.transferencias()[0] ?? null;
    if (!t) {
      return null;
    }
    const origLocal = t.localOrigemId ? this.localMap().get(t.localOrigemId) : undefined;
    const destLocal = this.localMap().get(t.localDestinoId);

    const latO = t.latOrigem ?? origLocal?.latitude;
    const lonO = t.lonOrigem ?? origLocal?.longitude;
    const latD = t.latDestino ?? destLocal?.latitude;
    const lonD = t.lonDestino ?? destLocal?.longitude;

    if (
      latO === null ||
      latO === undefined ||
      lonO === null ||
      lonO === undefined ||
      latD === null ||
      latD === undefined ||
      lonD === null ||
      lonD === undefined
    ) {
      return null;
    }

    return {
      origin: {
        id: `orig-${t.id}`,
        latitude: Number(latO),
        longitude: Number(lonO),
        title: `Origem: ${this.localName(t.localOrigemId)}`,
        subtitle: t.data ? `Transferência em ${t.data}` : undefined,
      },
      destination: {
        id: `dest-${t.id}`,
        latitude: Number(latD),
        longitude: Number(lonD),
        title: `Destino: ${this.localName(t.localDestinoId)}`,
        subtitle: `Situação: ${t.situacao}`,
      },
      label: `Transferência #${t.id}`,
    };
  });

  protected readonly form = this.fb.group({
    localDestinoId: this.fb.control<number | null>(null, [Validators.required]),
    data: [new Date().toISOString().slice(0, 10)],
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.problem.set(null);
    this.patrimonioService
      .listTransferencias(this.bem().id)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (list) => {
          this.transferencias.set(list);
          if (list.length > 0) {
            this.selectedTransfer.set(list[0]);
          }
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected onLocalSelected(opt: LookupOption<LocalItem> | null): void {
    const local = opt?.raw;
    if (local && local.latitude !== null && local.latitude !== undefined && local.longitude !== null && local.longitude !== undefined) {
      this.destCoordinate.set({
        latitude: Number(local.latitude),
        longitude: Number(local.longitude),
      });
    } else {
      this.destCoordinate.set(null);
    }
  }

  protected submitTransfer(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.problem.set(null);
    const { localDestinoId, data } = this.form.getRawValue();
    const coord = this.destCoordinate();

    this.patrimonioService
      .transferir(this.bem().id, {
        localDestinoId: localDestinoId as number,
        latitudeDestino: coord?.latitude ?? null,
        longitudeDestino: coord?.longitude ?? null,
        data: data || null,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.toastService.success('Transferência registrada com status EM TRÂNSITO.');
          this.form.reset({ localDestinoId: null, data: new Date().toISOString().slice(0, 10) });
          this.destCoordinate.set(null);
          this.showDestinationPicker.set(false);
          this.load();
          this.bemChanged.emit();
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected async receber(item: TransferenciaItem): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Confirmar recebimento',
      text: `Confirmar o recebimento físico do bem "${this.bem().id}" no local "${this.localName(item.localDestinoId)}"?`,
      confirmButtonText: 'Sim, receber bem',
    });
    if (!ok) {
      return;
    }

    this.actingId.set(item.id);
    this.patrimonioService
      .receberTransferencia(this.bem().id, item.id, item.version)
      .pipe(finalize(() => this.actingId.set(null)))
      .subscribe({
        next: () => {
          this.toastService.success('Transferência recebida e localização atualizada.');
          this.load();
          this.bemChanged.emit();
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected async recusar(item: TransferenciaItem): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Recusar transferência',
      text: `Deseja recusar a transferência #${item.id}? O bem permanecerá no local de origem.`,
      confirmButtonText: 'Sim, recusar',
      danger: true,
    });
    if (!ok) {
      return;
    }

    this.actingId.set(item.id);
    this.patrimonioService
      .recusarTransferencia(this.bem().id, item.id, item.version)
      .pipe(finalize(() => this.actingId.set(null)))
      .subscribe({
        next: () => {
          this.toastService.info('Transferência recusada.');
          this.load();
          this.bemChanged.emit();
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected emitirTermoTransferencia(item: TransferenciaItem): void {
    this.printingId.set(item.id);
    this.problem.set(null);
    this.relatorioService
      .emitirTermoTransferencia(item.id, 'PDF', false)
      .pipe(finalize(() => this.printingId.set(null)))
      .subscribe({
        next: (file) =>
          this.relatorioService.openPdfPreview(file, `Termo de Transferência #${item.id}`),
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            void parseBlobHttpError(err).then((parsed) => this.problem.set(parsed));
          }
        },
      });
  }

  protected localName(id: number | null | undefined): string {
    if (!id) {
      return '—';
    }
    return this.localMap().get(id)?.descricao ?? `Local #${id}`;
  }
}
