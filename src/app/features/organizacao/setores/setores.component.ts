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
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { ProblemAlertComponent } from '../../../shared/components/problem-alert/problem-alert.component';
import {
  EnteItem,
  SecretariaItem,
  SetorItem,
  UnidadeGestoraItem,
  formatSecretariaLabel,
} from '../organizacao.model';
import { OrganizacaoService } from '../organizacao.service';

@Component({
  selector: 'app-setores',
  standalone: true,
  imports: [ReactiveFormsModule, PageHeaderComponent, ProblemAlertComponent, DataTableComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      title="Setores"
      subtitle="Departamentos e coordenadorias vinculados às Secretarias (Ente → UG → Secretaria → Setor)"
      [breadcrumbs]="[{ label: 'Organização Pública' }, { label: 'Setores' }]"
      [showNewButton]="true"
      newLabel="Novo Setor"
      newPermission="catalogo:CREATE"
      (newClick)="openModal()"
    >
      <button type="button" class="btn btn-light border btn-sm" (click)="loadAll()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar
      </button>
    </app-page-header>

    <app-problem-alert [problem]="problem()" (dismissed)="problem.set(null)" (reloadRequested)="loadAll()" />

    <app-data-table
      [data]="items()"
      [columns]="columns()"
      [actions]="actions"
      [loading]="loading()"
      searchPlaceholder="Buscar setor por código, descrição ou secretaria..."
      emptyTitle="Nenhum setor cadastrado"
      (actionClick)="onAction($event)"
    >
      <div table-filters class="d-flex align-items-center flex-wrap gap-2">
        <select
          class="form-select form-select-sm"
          style="width: auto; max-width: 190px"
          aria-label="Filtrar por UG"
          [value]="filterUgId() ?? ''"
          (change)="onFilterUgChange($event)"
        >
          <option value="">Todas as UGs</option>
          @for (ug of allUnidades(); track ug.id) {
            <option [value]="ug.id">{{ ug.codigo }} — {{ ug.nome }}</option>
          }
        </select>

        <select
          class="form-select form-select-sm"
          style="width: auto; max-width: 260px"
          aria-label="Filtrar por Secretaria"
          [value]="filterSecretariaId() ?? ''"
          (change)="onFilterSecretariaChange($event)"
        >
          <option value="">Todas as Secretarias</option>
          @for (s of filterSecretarias(); track s.id) {
            <option [value]="s.id">{{ formatSec(s) }}</option>
          }
        </select>
      </div>
    </app-data-table>

    <ng-template #formModal let-modal>
      <div class="modal-header bg-primary text-white py-2 px-3">
        <h5 class="modal-title fs-15 fw-semibold mb-0">
          {{ editing() ? 'Alterar Setor' : 'Novo Setor' }}
        </h5>
        <button type="button" class="btn-close btn-close-white" aria-label="Fechar" (click)="modal.dismiss()"></button>
      </div>

      <form [formGroup]="form" (ngSubmit)="save(modal)" novalidate>
        <div class="modal-body">
          <div class="row g-3">
            <div class="col-md-6">
              <label class="form-label fw-medium">Filtrar por Unidade Gestora</label>
              <select
                class="form-select"
                [value]="modalUgId() ?? ''"
                (change)="onModalUgChange($event)"
              >
                <option value="">Todas as UGs</option>
                @for (ug of allUnidades(); track ug.id) {
                  <option [value]="ug.id">{{ ug.codigo }} — {{ ug.nome }}</option>
                }
              </select>
            </div>

            <div class="col-md-6">
              <label class="form-label fw-medium">Secretaria Vinculada</label>
              <select class="form-select" formControlName="secretariaId">
                <option [ngValue]="null">Sem vínculo específico</option>
                @for (s of modalSecretarias(); track s.id) {
                  <option [ngValue]="s.id">{{ formatSec(s) }}</option>
                }
              </select>
            </div>

            <div class="col-12">
              <label class="form-label fw-medium">Descrição do Setor *</label>
              <input
                type="text"
                class="form-control"
                placeholder="Ex.: Coordenadoria de Patrimônio e Almoxarifado"
                formControlName="descricao"
                [class.is-invalid]="form.controls.descricao.invalid && form.controls.descricao.touched"
              />
              <div class="invalid-feedback">Informe a descrição do setor.</div>
            </div>
          </div>
        </div>

        <div class="modal-footer py-2 px-3">
          <button type="button" class="btn btn-light border btn-sm" (click)="modal.dismiss()">Cancelar</button>
          <button type="submit" class="btn btn-primary btn-sm" [disabled]="saving()">Salvar</button>
        </div>
      </form>
    </ng-template>
  `,
})
export class SetoresComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly service = inject(OrganizacaoService);
  private readonly modalService = inject(NgbModal);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toastService = inject(ToastService);

  private readonly formModal = viewChild<TemplateRef<unknown>>('formModal');

  protected readonly items = signal<readonly SetorItem[]>([]);
  protected readonly secretarias = signal<readonly SecretariaItem[]>([]);
  protected readonly allUnidades = signal<readonly UnidadeGestoraItem[]>([]);
  protected readonly filterUgId = signal<number | null>(null);
  protected readonly filterSecretariaId = signal<number | null>(null);
  protected readonly modalUgId = signal<number | null>(null);

  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);
  protected readonly editing = signal<SetorItem | null>(null);

  protected readonly secretariaMap = computed(
    () => new Map(this.secretarias().map((s) => [s.id, formatSecretariaLabel(s)])),
  );

  protected readonly filterSecretarias = computed(() => {
    const ugId = this.filterUgId();
    return ugId
      ? this.secretarias().filter((s) => s.unidadeGestoraId === ugId)
      : this.secretarias();
  });

  protected readonly modalSecretarias = computed(() => {
    const ugId = this.modalUgId();
    return ugId
      ? this.secretarias().filter((s) => s.unidadeGestoraId === ugId)
      : this.secretarias();
  });

  protected readonly columns = computed<readonly DataTableColumn<SetorItem>[]>(() => {
    const secMap = this.secretariaMap();
    return [
      { key: 'id', label: 'Código', width: '85px' },
      { key: 'descricao', label: 'Descrição do Setor' },
      {
        key: 'secretariaId',
        label: 'Secretaria',
        formatter: (r) =>
          r.secretariaId ? secMap.get(r.secretariaId) ?? `Secretaria #${r.secretariaId}` : '—',
      },
      { key: 'version', label: 'Versão', align: 'center', width: '85px', formatter: (r) => `v${r.version}` },
    ];
  });

  protected readonly actions: readonly DataTableAction<SetorItem>[] = [
    { id: 'edit', label: 'Editar', icon: 'ri-edit-line', variant: 'primary', permission: 'catalogo:UPDATE' },
    { id: 'delete', label: 'Excluir', icon: 'ri-delete-bin-line', variant: 'danger', permission: 'catalogo:DELETE' },
  ];

  protected readonly form = this.fb.group({
    descricao: ['', [Validators.required]],
    secretariaId: this.fb.control<number | null>(null),
  });

  ngOnInit(): void {
    this.loadAll();
  }

  protected loadAll(): void {
    this.loading.set(true);
    this.problem.set(null);

    forkJoin({
      entes: this.service.listEntes().pipe(catchError(() => of([] as readonly EnteItem[]))),
      secretarias: this.service
        .listSecretarias()
        .pipe(catchError(() => of([] as readonly SecretariaItem[]))),
      setores: this.service.listSetores(this.filterSecretariaId()),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ entes, secretarias, setores }) => {
          this.secretarias.set(secretarias);
          this.items.set(setores);
          this.loadAllUnidades(entes);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected loadSetores(): void {
    this.loading.set(true);
    this.problem.set(null);
    this.service
      .listSetores(this.filterSecretariaId())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (list) => this.items.set(list),
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected onFilterUgChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.filterUgId.set(val ? Number(val) : null);
    this.filterSecretariaId.set(null);
    this.loadSetores();
  }

  protected onFilterSecretariaChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.filterSecretariaId.set(val ? Number(val) : null);
    this.loadSetores();
  }

  protected onModalUgChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.modalUgId.set(val ? Number(val) : null);
    this.form.controls.secretariaId.setValue(null);
  }

  protected openModal(item?: SetorItem): void {
    this.editing.set(item ?? null);
    const linkedSec = item?.secretariaId
      ? this.secretarias().find((s) => s.id === item.secretariaId) ?? null
      : null;
    this.modalUgId.set(linkedSec?.unidadeGestoraId ?? this.filterUgId());
    this.form.reset({
      descricao: item?.descricao ?? '',
      secretariaId: item?.secretariaId ?? this.filterSecretariaId(),
    });
    const tpl = this.formModal();
    if (tpl) {
      this.modalService.open(tpl, { size: 'lg', centered: true });
    }
  }

  protected save(modal: { close: () => void }): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const { descricao, secretariaId } = this.form.getRawValue();
    const current = this.editing();

    const req$ = current
      ? this.service.updateSetor(current.id, descricao.trim(), current.version, secretariaId)
      : this.service.createSetor(descricao.trim(), secretariaId);

    req$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.toastService.success(current ? 'Setor atualizado.' : 'Setor cadastrado.');
        modal.close();
        this.loadSetores();
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse) {
          this.problem.set(parseHttpError(err));
        }
      },
    });
  }

  protected onAction(event: DataTableActionEvent<SetorItem>): void {
    if (event.actionId === 'edit') {
      this.openModal(event.row);
    } else if (event.actionId === 'delete') {
      void this.remove(event.row);
    }
  }

  protected formatSec(sec: SecretariaItem): string {
    return formatSecretariaLabel(sec);
  }

  private async remove(item: SetorItem): Promise<void> {
    if (!(await this.confirmDialog.confirmDelete(`o setor "${item.descricao}"`))) {
      return;
    }
    this.service.deleteSetor(item.id, item.version).subscribe({
      next: () => {
        this.toastService.success('Setor removido.');
        this.loadSetores();
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse) {
          this.problem.set(parseHttpError(err));
        }
      },
    });
  }

  private loadAllUnidades(entes: readonly EnteItem[]): void {
    if (entes.length === 0) {
      this.allUnidades.set([]);
      return;
    }
    forkJoin(
      entes.map((e) =>
        this.service
          .listUnidadesGestoras(e.id)
          .pipe(catchError(() => of([] as readonly UnidadeGestoraItem[]))),
      ),
    ).subscribe((lists) => {
      this.allUnidades.set(lists.flat());
    });
  }
}
