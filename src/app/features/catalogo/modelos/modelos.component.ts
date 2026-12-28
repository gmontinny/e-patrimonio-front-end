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
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { ProblemAlertComponent } from '../../../shared/components/problem-alert/problem-alert.component';
import { MarcaItem, ModeloItem } from '../catalogo.model';
import { CatalogoService } from '../catalogo.service';

@Component({
  selector: 'app-modelos',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    ProblemAlertComponent,
    DataTableComponent,
    LookupFieldComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      title="Modelos"
      subtitle="Cadastro de modelos vinculados às marcas de fabricantes"
      [breadcrumbs]="[{ label: 'Catálogos Auxiliares' }, { label: 'Modelos' }]"
      [showNewButton]="true"
      newLabel="Novo Modelo"
      newPermission="catalogo:CREATE"
      (newClick)="openModal()"
    >
      <button type="button" class="btn btn-light border btn-sm" (click)="loadAll()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar
      </button>
    </app-page-header>

    <app-problem-alert [problem]="problem()" (dismissed)="problem.set(null)" (reloadRequested)="loadAll()" />

    <app-data-table
      [data]="filteredModelos()"
      [columns]="columns()"
      [actions]="actions"
      [loading]="loading()"
      searchPlaceholder="Buscar modelo por descrição ou marca..."
      emptyTitle="Nenhum modelo cadastrado"
      (actionClick)="onAction($event)"
    >
      <div table-filters style="min-width: 220px">
        <select
          class="form-select form-select-sm"
          aria-label="Filtrar por marca"
          [value]="filterMarcaId() ?? ''"
          (change)="onFilterMarca($event)"
        >
          <option value="">Todas as marcas</option>
          @for (marca of marcas(); track marca.id) {
            <option [value]="marca.id">{{ marca.descricao }}</option>
          }
        </select>
      </div>
    </app-data-table>

    <ng-template #formModal let-modal>
      <div class="modal-header bg-primary text-white py-2 px-3">
        <h5 class="modal-title fs-15 fw-semibold mb-0">
          {{ editing() ? 'Alterar Modelo' : 'Novo Modelo' }}
        </h5>
        <button type="button" class="btn-close btn-close-white" aria-label="Fechar" (click)="modal.dismiss()"></button>
      </div>

      <form [formGroup]="form" (ngSubmit)="save(modal)" novalidate>
        <div class="modal-body">
          <div class="mb-3">
            <label class="form-label fw-medium">Descrição do Modelo *</label>
            <input
              type="text"
              class="form-control"
              placeholder="Ex.: Latitude 5440"
              formControlName="descricao"
              [class.is-invalid]="form.controls.descricao.invalid && form.controls.descricao.touched"
            />
            <div class="invalid-feedback">Informe a descrição do modelo.</div>
          </div>

          @if (!editing()) {
            <div class="mb-0">
              <label class="form-label fw-medium">Marca *</label>
              <app-lookup-field
                [options]="marcaOptions()"
                modalTitle="Selecionar Marca"
                placeholder="Pesquisar marca..."
                formControlName="marcaId"
                [invalid]="form.controls.marcaId.invalid && form.controls.marcaId.touched"
              />
              @if (form.controls.marcaId.invalid && form.controls.marcaId.touched) {
                <small class="text-danger">Selecione uma marca.</small>
              }
            </div>
          }
        </div>

        <div class="modal-footer py-2 px-3">
          <button type="button" class="btn btn-light border btn-sm" (click)="modal.dismiss()">Cancelar</button>
          <button type="submit" class="btn btn-primary btn-sm" [disabled]="saving()">Salvar</button>
        </div>
      </form>
    </ng-template>
  `,
})
export class ModelosComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly service = inject(CatalogoService);
  private readonly modalService = inject(NgbModal);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toastService = inject(ToastService);

  private readonly formModal = viewChild<TemplateRef<unknown>>('formModal');

  protected readonly modelos = signal<readonly ModeloItem[]>([]);
  protected readonly marcas = signal<readonly MarcaItem[]>([]);
  protected readonly filterMarcaId = signal<number | null>(null);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);
  protected readonly editing = signal<ModeloItem | null>(null);

  protected readonly marcaMap = computed(() => new Map(this.marcas().map((m) => [m.id, m.descricao])));

  protected readonly marcaOptions = computed<readonly LookupOption<MarcaItem>[]>(() =>
    this.marcas().map((m) => ({ id: m.id, code: m.id, label: m.descricao, raw: m })),
  );

  protected readonly filteredModelos = computed(() => {
    const mId = this.filterMarcaId();
    const list = this.modelos();
    return mId ? list.filter((m) => m.marcaId === mId) : list;
  });

  protected readonly columns = computed<readonly DataTableColumn<ModeloItem>[]>(() => {
    const marcasById = this.marcaMap();
    return [
      { key: 'id', label: 'Código', width: '90px' },
      { key: 'descricao', label: 'Modelo' },
      {
        key: 'marcaId',
        label: 'Marca',
        formatter: (r) => marcasById.get(r.marcaId) ?? `#${r.marcaId}`,
      },
      { key: 'version', label: 'Versão', align: 'center', width: '90px', formatter: (r) => `v${r.version}` },
    ];
  });

  protected readonly actions: readonly DataTableAction<ModeloItem>[] = [
    { id: 'edit', label: 'Editar', icon: 'ri-edit-line', variant: 'primary', permission: 'catalogo:UPDATE' },
    { id: 'delete', label: 'Excluir', icon: 'ri-delete-bin-line', variant: 'danger', permission: 'catalogo:DELETE' },
  ];

  protected readonly form = this.fb.group({
    descricao: ['', [Validators.required]],
    marcaId: this.fb.control<number | null>(null, [Validators.required]),
  });

  ngOnInit(): void {
    this.loadAll();
  }

  protected loadAll(): void {
    this.loading.set(true);
    this.problem.set(null);

    forkJoin({
      modelos: this.service.listModelos(),
      marcas: this.service.listMarcas().pipe(catchError(() => of([] as readonly MarcaItem[]))),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ modelos, marcas }) => {
          this.modelos.set(modelos);
          this.marcas.set(marcas);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected onFilterMarca(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.filterMarcaId.set(val ? Number(val) : null);
  }

  protected openModal(item?: ModeloItem): void {
    this.editing.set(item ?? null);
    if (item) {
      this.form.controls.marcaId.clearValidators();
    } else {
      this.form.controls.marcaId.setValidators([Validators.required]);
    }
    this.form.reset({
      descricao: item?.descricao ?? '',
      marcaId: item?.marcaId ?? this.filterMarcaId(),
    });
    this.form.controls.marcaId.updateValueAndValidity();

    const tpl = this.formModal();
    if (tpl) {
      this.modalService.open(tpl, { centered: true });
    }
  }

  protected save(modal: { close: () => void }): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const { descricao, marcaId } = this.form.getRawValue();
    const current = this.editing();

    const req$ = current
      ? this.service.updateModelo(current.id, {
          descricao: descricao.trim(),
          version: current.version,
        })
      : this.service.createModelo({
          descricao: descricao.trim(),
          marcaId: marcaId as number,
        });

    req$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.toastService.success(current ? 'Modelo atualizado.' : 'Modelo cadastrado.');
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

  protected onAction(event: DataTableActionEvent<ModeloItem>): void {
    if (event.actionId === 'edit') {
      this.openModal(event.row);
    } else if (event.actionId === 'delete') {
      void this.remove(event.row);
    }
  }

  private async remove(item: ModeloItem): Promise<void> {
    if (!(await this.confirmDialog.confirmDelete(`o modelo "${item.descricao}"`))) {
      return;
    }
    this.service.deleteModelo(item.id, item.version).subscribe({
      next: () => {
        this.toastService.success('Modelo removido.');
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
