import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  TemplateRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ParsedProblemDetail, parseHttpError } from '../../../core/http/problem-detail.model';
import { ConfirmDialogService } from '../../../core/services/confirm-dialog.service';
import { ToastService } from '../../../core/services/toast.service';
import {
  DataTableAction,
  DataTableActionEvent,
  DataTableColumn,
  DataTableComponent,
} from '../../../shared/components/data-table/data-table.component';
import { LookupFieldComponent } from '../../../shared/components/lookup/lookup-field.component';
import { LookupOption } from '../../../shared/components/lookup/lookup.model';
import { MapPickerComponent } from '../../../shared/components/map/map-picker.component';
import { MapViewerComponent } from '../../../shared/components/map/map-viewer.component';
import { GeoCoordinate, MapMarkerItem } from '../../../shared/components/map/map.model';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { ProblemAlertComponent } from '../../../shared/components/problem-alert/problem-alert.component';
import {
  LocalItem,
  SecretariaItem,
  SetorItem,
  formatSecretariaLabel,
} from '../organizacao.model';
import { OrganizacaoService } from '../organizacao.service';

@Component({
  selector: 'app-locais',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    ProblemAlertComponent,
    DataTableComponent,
    LookupFieldComponent,
    MapPickerComponent,
    MapViewerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      title="Locais & Georreferenciamento"
      subtitle="Salas, prédios e locais físicos com coordenadas PostGIS (SRID 4326) sobre mapa vetorial MapLibre GL JS"
      [breadcrumbs]="[{ label: 'Organização Pública' }, { label: 'Locais & Mapa' }]"
      [showNewButton]="true"
      newLabel="Novo Local"
      newPermission="catalogo:CREATE"
      (newClick)="openFormModal()"
    >
      <button
        type="button"
        class="btn btn-sm"
        [class.btn-primary]="showOverviewMap()"
        [class.btn-outline-primary]="!showOverviewMap()"
        (click)="showOverviewMap.set(!showOverviewMap())"
      >
        <i class="ri-map-2-line me-1" aria-hidden="true"></i>
        {{ showOverviewMap() ? 'Ocultar Mapa Geral' : 'Ver Locais no Mapa (' + mapMarkers().length + ')' }}
      </button>
      <button type="button" class="btn btn-light border btn-sm" (click)="loadAll()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar
      </button>
    </app-page-header>

    <app-problem-alert
      [problem]="problem()"
      (dismissed)="problem.set(null)"
      (reloadRequested)="loadAll()"
    />

    @if (showOverviewMap()) {
      <div class="card custom-card mb-3">
        <div class="card-header d-flex justify-content-between align-items-center py-2">
          <div class="card-title mb-0 fs-14">
            <i class="ri-map-pin-2-line text-primary me-1" aria-hidden="true"></i>
            Mapa Vetorial dos Locais Georreferenciados ({{ mapMarkers().length }})
          </div>
        </div>
        <div class="card-body">
          <app-map-viewer [markers]="mapMarkers()" height="360px" />
        </div>
      </div>
    }

    <app-data-table
      [data]="locais()"
      [columns]="columns()"
      [actions]="actions"
      [loading]="loading()"
      searchPlaceholder="Buscar local por descrição ou setor..."
      emptyTitle="Nenhum local cadastrado"
      (actionClick)="onAction($event)"
    >
      <div table-filters class="d-flex align-items-center flex-wrap gap-2">
        <select
          class="form-select form-select-sm"
          style="width: auto; max-width: 230px"
          aria-label="Filtrar por Secretaria"
          [value]="filterSecretariaId() ?? ''"
          (change)="onFilterSecretariaChange($event)"
        >
          <option value="">Todas as Secretarias</option>
          @for (s of secretarias(); track s.id) {
            <option [value]="s.id">{{ formatSec(s) }}</option>
          }
        </select>

        <select
          class="form-select form-select-sm"
          style="width: auto; max-width: 230px"
          aria-label="Filtrar por Setor"
          [value]="filterSetorId() ?? ''"
          (change)="onFilterSetorChange($event)"
        >
          <option value="">Todos os Setores</option>
          @for (st of filterSetores(); track st.id) {
            <option [value]="st.id">{{ st.descricao }}</option>
          }
        </select>
      </div>
    </app-data-table>

    <!-- Modal Criar / Editar Local -->
    <ng-template #localModal let-modal>
      <div class="modal-header bg-primary text-white py-2 px-3">
        <h5 class="modal-title fs-15 fw-semibold mb-0">
          {{ editing() ? 'Alterar Local' : 'Novo Local' }}
        </h5>
        <button type="button" class="btn-close btn-close-white" aria-label="Fechar" (click)="modal.dismiss()"></button>
      </div>

      <form [formGroup]="form" (ngSubmit)="saveLocal(modal)" novalidate>
        <div class="modal-body">
          <div class="mb-3">
            <label class="form-label fw-medium">Descrição do Local *</label>
            <input
              type="text"
              class="form-control"
              placeholder="Ex.: Palácio Paiaguás — Bloco B, Sala 204"
              formControlName="descricao"
              [class.is-invalid]="form.controls.descricao.invalid && form.controls.descricao.touched"
            />
            <div class="invalid-feedback">Informe a descrição do local.</div>
          </div>

          @if (!editing()) {
            <div class="mb-0">
              <label class="form-label fw-medium">Setor (opcional)</label>
              <app-lookup-field
                [options]="setorOptions()"
                modalTitle="Selecionar Setor"
                placeholder="Pesquisar setor..."
                formControlName="setorId"
              />
            </div>
          }
        </div>

        <div class="modal-footer py-2 px-3">
          <button type="button" class="btn btn-light border btn-sm" (click)="modal.dismiss()">Cancelar</button>
          <button type="submit" class="btn btn-primary btn-sm" [disabled]="saving()">Salvar</button>
        </div>
      </form>
    </ng-template>

    <!-- Modal Georreferenciamento no Mapa Vetorial (PATCH /coordenada) -->
    <ng-template #geoModal let-modal>
      <div class="modal-header bg-primary text-white py-2 px-3">
        <h5 class="modal-title fs-15 fw-semibold mb-0">
          <i class="ri-map-pin-add-line me-1" aria-hidden="true"></i>
          Georreferenciar Local — {{ selectedForGeo()?.descricao }}
        </h5>
        <button type="button" class="btn-close btn-close-white" aria-label="Fechar" (click)="modal.dismiss()"></button>
      </div>

      <div class="modal-body">
        <app-map-picker
          [coordinate]="geoCoordinate()"
          [requireConfirmation]="true"
          height="380px"
          (coordinateChange)="geoCoordinate.set($event)"
          (coordinateConfirmed)="geoCoordinate.set($event); saveCoordinate(modal)"
        />
      </div>

      <div class="modal-footer py-2 px-3">
        <button type="button" class="btn btn-light border btn-sm" (click)="modal.dismiss()">Cancelar</button>
        <button
          type="button"
          class="btn btn-success btn-sm"
          [disabled]="saving() || !geoCoordinate()"
          (click)="saveCoordinate(modal)"
        >
          @if (saving()) {
            <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
          }
          <i class="ri-save-line me-1" aria-hidden="true"></i> Salvar Coordenada
        </button>
      </div>
    </ng-template>
  `,
})
export class LocaisComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly service = inject(OrganizacaoService);
  private readonly modalService = inject(NgbModal);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toastService = inject(ToastService);

  private readonly localModal = viewChild<TemplateRef<unknown>>('localModal');
  private readonly geoModal = viewChild<TemplateRef<unknown>>('geoModal');

  protected readonly locais = signal<readonly LocalItem[]>([]);
  protected readonly secretarias = signal<readonly SecretariaItem[]>([]);
  protected readonly setores = signal<readonly SetorItem[]>([]);
  protected readonly filterSecretariaId = signal<number | null>(null);
  protected readonly filterSetorId = signal<number | null>(null);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly showOverviewMap = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);
  protected readonly editing = signal<LocalItem | null>(null);
  protected readonly selectedForGeo = signal<LocalItem | null>(null);
  protected readonly geoCoordinate = signal<GeoCoordinate | null>(null);

  protected readonly secretariaMap = computed(
    () => new Map(this.secretarias().map((s) => [s.id, formatSecretariaLabel(s)])),
  );
  protected readonly setorMap = computed(() => new Map(this.setores().map((s) => [s.id, s])));

  protected readonly filterSetores = computed(() => {
    const secId = this.filterSecretariaId();
    return secId ? this.setores().filter((st) => st.secretariaId === secId) : this.setores();
  });

  protected readonly setorOptions = computed<readonly LookupOption<SetorItem>[]>(() => {
    const secMap = this.secretariaMap();
    return this.setores().map((s) => ({
      id: s.id,
      code: s.id,
      label: s.descricao,
      subtitle: s.secretariaId ? secMap.get(s.secretariaId) : undefined,
      raw: s,
    }));
  });

  protected readonly mapMarkers = computed<readonly MapMarkerItem[]>(() => {
    const secMap = this.secretariaMap();
    return this.locais()
      .filter((l) => l.latitude !== null && l.latitude !== undefined && l.longitude !== null && l.longitude !== undefined)
      .map((l) => {
        const setor = l.setorId ? this.setorMap().get(l.setorId) : undefined;
        const secLabel = setor?.secretariaId ? secMap.get(setor.secretariaId) : undefined;
        return {
          id: l.id,
          latitude: l.latitude as number,
          longitude: l.longitude as number,
          title: l.descricao,
          subtitle: setor
            ? secLabel
              ? `${secLabel} • ${setor.descricao}`
              : setor.descricao
            : 'Sem setor',
          color: '#1b3281',
        };
      });
  });

  protected readonly columns = computed<readonly DataTableColumn<LocalItem>[]>(() => {
    const setoresById = this.setorMap();
    const secMap = this.secretariaMap();
    return [
      { key: 'id', label: 'Código', width: '85px' },
      { key: 'descricao', label: 'Descrição do Local' },
      {
        key: 'setorId',
        label: 'Setor / Secretaria',
        formatter: (r) => {
          if (!r.setorId) return '—';
          const setor = setoresById.get(r.setorId);
          if (!setor) return `#${r.setorId}`;
          const sec = setor.secretariaId ? secMap.get(setor.secretariaId) : null;
          return sec ? `${setor.descricao} (${sec})` : setor.descricao;
        },
      },
      {
        key: 'latitude',
        label: 'Coordenada (SRID 4326)',
        width: '210px',
        formatter: (r) =>
          r.latitude !== null && r.latitude !== undefined && r.longitude !== null && r.longitude !== undefined
            ? `${Number(r.latitude).toFixed(5)}, ${Number(r.longitude).toFixed(5)}`
            : 'Não georreferenciado',
      },
    ];
  });

  protected readonly actions: readonly DataTableAction<LocalItem>[] = [
    { id: 'geo', label: 'Georreferenciar no Mapa', icon: 'ri-map-pin-add-line', variant: 'success', permission: 'catalogo:UPDATE' },
    { id: 'edit', label: 'Editar', icon: 'ri-edit-line', variant: 'primary', permission: 'catalogo:UPDATE' },
    { id: 'delete', label: 'Excluir', icon: 'ri-delete-bin-line', variant: 'danger', permission: 'catalogo:DELETE' },
  ];

  protected readonly form = this.fb.group({
    descricao: ['', [Validators.required]],
    setorId: this.fb.control<number | null>(null),
  });

  ngOnInit(): void {
    this.loadAll();
  }

  protected loadAll(): void {
    this.loading.set(true);
    this.problem.set(null);

    forkJoin({
      locais: this.service.listLocais(this.filterSetorId()),
      secretarias: this.service
        .listSecretarias()
        .pipe(catchError(() => of([] as readonly SecretariaItem[]))),
      setores: this.service.listSetores().pipe(catchError(() => of([] as readonly SetorItem[]))),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ locais, secretarias, setores }) => {
          this.locais.set(locais);
          this.secretarias.set(secretarias);
          this.setores.set(setores);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected loadLocais(): void {
    this.loading.set(true);
    this.service
      .listLocais(this.filterSetorId())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (list) => this.locais.set(list),
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected onFilterSecretariaChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.filterSecretariaId.set(val ? Number(val) : null);
    this.filterSetorId.set(null);
    this.loadLocais();
  }

  protected onFilterSetorChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.filterSetorId.set(val ? Number(val) : null);
    this.loadLocais();
  }

  protected formatSec(sec: SecretariaItem): string {
    return formatSecretariaLabel(sec);
  }

  protected openFormModal(item?: LocalItem): void {
    this.editing.set(item ?? null);
    this.form.reset({
      descricao: item?.descricao ?? '',
      setorId: item?.setorId ?? null,
    });
    const tpl = this.localModal();
    if (tpl) {
      this.modalService.open(tpl, { centered: true });
    }
  }

  protected saveLocal(modal: { close: () => void }): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const { descricao, setorId } = this.form.getRawValue();
    const current = this.editing();

    const req$ = current
      ? this.service.updateLocal(current.id, {
          descricao: descricao.trim(),
          version: current.version,
        })
      : this.service.createLocal({
          descricao: descricao.trim(),
          setorId: setorId ?? null,
        });

    req$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.toastService.success(current ? 'Local atualizado.' : 'Local cadastrado.');
        modal.close();
        this.loadAll();
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse) {
          this.problem.set(parseHttpError(err));
        }
      },
    });
  }

  protected onAction(event: DataTableActionEvent<LocalItem>): void {
    if (event.actionId === 'edit') {
      this.openFormModal(event.row);
    } else if (event.actionId === 'geo') {
      this.openGeoModal(event.row);
    } else if (event.actionId === 'delete') {
      void this.removeLocal(event.row);
    }
  }

  protected openGeoModal(local: LocalItem): void {
    this.selectedForGeo.set(local);
    this.geoCoordinate.set(
      local.latitude !== null &&
        local.latitude !== undefined &&
        local.longitude !== null &&
        local.longitude !== undefined
        ? { latitude: Number(local.latitude), longitude: Number(local.longitude) }
        : null,
    );
    const tpl = this.geoModal();
    if (tpl) {
      this.modalService.open(tpl, { size: 'lg', centered: true });
    }
  }

  protected saveCoordinate(modal: { close: () => void }): void {
    const local = this.selectedForGeo();
    const coord = this.geoCoordinate();
    if (!local || !coord) {
      return;
    }

    this.saving.set(true);
    this.service
      .updateLocalCoordenada(local.id, {
        latitude: coord.latitude,
        longitude: coord.longitude,
        version: local.version,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.toastService.success('Coordenada georreferenciada salva com sucesso.');
          modal.close();
          this.loadAll();
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  private async removeLocal(local: LocalItem): Promise<void> {
    if (!(await this.confirmDialog.confirmDelete(`o local "${local.descricao}"`))) {
      return;
    }
    this.service.deleteLocal(local.id, local.version).subscribe({
      next: () => {
        this.toastService.success('Local removido.');
        this.loadAll();
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse) {
          this.problem.set(parseHttpError(err));
        }
      },
    });
  }
}
