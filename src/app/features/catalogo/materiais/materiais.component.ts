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
import { MaterialItem, SubgrupoItem } from '../catalogo.model';
import { CatalogoService } from '../catalogo.service';

@Component({
  selector: 'app-materiais',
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
      title="Materiais Patrimoniais"
      subtitle="Especificações de materiais vinculados aos subgrupos de classificação"
      [breadcrumbs]="[{ label: 'Catálogos Auxiliares' }, { label: 'Materiais' }]"
      [showNewButton]="true"
      newLabel="Novo Material"
      newPermission="catalogo:CREATE"
      (newClick)="openModal()"
    >
      <button type="button" class="btn btn-light border btn-sm" (click)="loadAll()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar
      </button>
    </app-page-header>

    <app-problem-alert [problem]="problem()" (dismissed)="problem.set(null)" (reloadRequested)="loadAll()" />

    <app-data-table
      [data]="filteredMateriais()"
      [columns]="columns()"
      [actions]="actions"
      [loading]="loading()"
      searchPlaceholder="Buscar material por descrição ou subgrupo..."
      emptyTitle="Nenhum material cadastrado"
      (actionClick)="onAction($event)"
    >
      <div table-filters style="min-width: 220px">
        <select
          class="form-select form-select-sm"
          aria-label="Filtrar por subgrupo"
          [value]="filterSubgrupoId() ?? ''"
          (change)="onFilterSubgrupo($event)"
        >
          <option value="">Todos os subgrupos</option>
          @for (sg of subgrupos(); track sg.id) {
            <option [value]="sg.id">{{ sg.descricao }}</option>
          }
        </select>
      </div>
    </app-data-table>

    <ng-template #formModal let-modal>
      <div class="modal-header bg-primary text-white py-2 px-3">
        <h5 class="modal-title fs-15 fw-semibold mb-0">
          {{ editing() ? 'Alterar Material' : 'Novo Material' }}
        </h5>
        <button type="button" class="btn-close btn-close-white" aria-label="Fechar" (click)="modal.dismiss()"></button>
      </div>

      <form [formGroup]="form" (ngSubmit)="save(modal)" novalidate>
        <div class="modal-body">
          <div class="mb-3">
            <label class="form-label fw-medium">Descrição do Material *</label>
            <input
              type="text"
              class="form-control"
              placeholder="Ex.: Notebook Corporativo 14 polegadas"
              formControlName="descricao"
              [class.is-invalid]="form.controls.descricao.invalid && form.controls.descricao.touched"
            />
            <div class="invalid-feedback">Informe a descrição do material.</div>
          </div>

          @if (!editing()) {
            <div class="mb-0">
              <label class="form-label fw-medium">Subgrupo *</label>
              <app-lookup-field
                [options]="subgrupoOptions()"
                modalTitle="Selecionar Subgrupo"
                placeholder="Pesquisar subgrupo..."
                formControlName="subgrupoId"
                [invalid]="form.controls.subgrupoId.invalid && form.controls.subgrupoId.touched"
              />
              @if (form.controls.subgrupoId.invalid && form.controls.subgrupoId.touched) {
                <small class="text-danger">Selecione um subgrupo.</small>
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
export class MateriaisComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly service = inject(CatalogoService);
  private readonly modalService = inject(NgbModal);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toastService = inject(ToastService);

  private readonly formModal = viewChild<TemplateRef<unknown>>('formModal');

  protected readonly materiais = signal<readonly MaterialItem[]>([]);
  protected readonly subgrupos = signal<readonly SubgrupoItem[]>([]);
  protected readonly filterSubgrupoId = signal<number | null>(null);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);
  protected readonly editing = signal<MaterialItem | null>(null);

  protected readonly subgrupoMap = computed(
    () => new Map(this.subgrupos().map((s) => [s.id, s.descricao])),
  );

  protected readonly subgrupoOptions = computed<readonly LookupOption<SubgrupoItem>[]>(() =>
    this.subgrupos().map((s) => ({ id: s.id, code: s.id, label: s.descricao, raw: s })),
  );

  protected readonly filteredMateriais = computed(() => {
    const sgId = this.filterSubgrupoId();
    const list = this.materiais();
    return sgId ? list.filter((m) => m.subgrupoId === sgId) : list;
  });

  protected readonly columns = computed<readonly DataTableColumn<MaterialItem>[]>(() => {
    const sgMap = this.subgrupoMap();
    return [
      { key: 'id', label: 'Código', width: '90px' },
      { key: 'descricao', label: 'Material' },
      {
        key: 'subgrupoId',
        label: 'Subgrupo',
        formatter: (r) => sgMap.get(r.subgrupoId) ?? `#${r.subgrupoId}`,
      },
      { key: 'version', label: 'Versão', align: 'center', width: '90px', formatter: (r) => `v${r.version}` },
    ];
  });

  protected readonly actions: readonly DataTableAction<MaterialItem>[] = [
    { id: 'edit', label: 'Editar', icon: 'ri-edit-line', variant: 'primary', permission: 'catalogo:UPDATE' },
    { id: 'delete', label: 'Excluir', icon: 'ri-delete-bin-line', variant: 'danger', permission: 'catalogo:DELETE' },
  ];

  protected readonly form = this.fb.group({
    descricao: ['', [Validators.required]],
    subgrupoId: this.fb.control<number | null>(null, [Validators.required]),
  });

  ngOnInit(): void {
    this.loadAll();
  }

  protected loadAll(): void {
    this.loading.set(true);
    this.problem.set(null);

    forkJoin({
      materiais: this.service.listMateriais(),
      subgrupos: this.service.listSubgrupos().pipe(catchError(() => of([] as readonly SubgrupoItem[]))),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ materiais, subgrupos }) => {
          this.materiais.set(materiais);
          this.subgrupos.set(subgrupos);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected onFilterSubgrupo(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.filterSubgrupoId.set(val ? Number(val) : null);
  }

  protected openModal(item?: MaterialItem): void {
    this.editing.set(item ?? null);
    if (item) {
      this.form.controls.subgrupoId.clearValidators();
    } else {
      this.form.controls.subgrupoId.setValidators([Validators.required]);
    }
    this.form.reset({
      descricao: item?.descricao ?? '',
      subgrupoId: item?.subgrupoId ?? this.filterSubgrupoId(),
    });
    this.form.controls.subgrupoId.updateValueAndValidity();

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
    const { descricao, subgrupoId } = this.form.getRawValue();
    const current = this.editing();

    const req$ = current
      ? this.service.updateMaterial(current.id, {
          descricao: descricao.trim(),
          version: current.version,
        })
      : this.service.createMaterial({
          descricao: descricao.trim(),
          subgrupoId: subgrupoId as number,
        });

    req$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.toastService.success(current ? 'Material atualizado.' : 'Material cadastrado.');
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

  protected onAction(event: DataTableActionEvent<MaterialItem>): void {
    if (event.actionId === 'edit') {
      this.openModal(event.row);
    } else if (event.actionId === 'delete') {
      void this.remove(event.row);
    }
  }

  private async remove(item: MaterialItem): Promise<void> {
    if (!(await this.confirmDialog.confirmDelete(`o material "${item.descricao}"`))) {
      return;
    }
    this.service.deleteMaterial(item.id, item.version).subscribe({
      next: () => {
        this.toastService.success('Material removido.');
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
