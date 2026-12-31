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
import { UppercaseDirective } from '../../../shared/directives/uppercase.directive';
import { EnteItem, SecretariaItem, UnidadeGestoraItem } from '../organizacao.model';
import { OrganizacaoService } from '../organizacao.service';

@Component({
  selector: 'app-secretarias',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    ProblemAlertComponent,
    DataTableComponent,
    UppercaseDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      title="Secretarias"
      subtitle="Cadastro de secretarias e órgãos vinculados às Unidades Gestoras (Ente → UG → Secretaria)"
      [breadcrumbs]="[{ label: 'Organização Pública' }, { label: 'Secretarias' }]"
      [showNewButton]="true"
      newLabel="Nova Secretaria"
      newPermission="catalogo:CREATE"
      (newClick)="openModal()"
    >
      <button type="button" class="btn btn-light border btn-sm" (click)="loadAll()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar
      </button>
    </app-page-header>

    <app-problem-alert [problem]="problem()" (dismissed)="problem.set(null)" (reloadRequested)="loadAll()" />

    <ng-template #siglaTpl let-row>
      @if (row.sigla) {
        <span class="badge bg-primary">{{ row.sigla }}</span>
      } @else {
        <span class="text-muted fs-12">—</span>
      }
    </ng-template>

    <app-data-table
      [data]="items()"
      [columns]="columns()"
      [actions]="actions"
      [loading]="loading()"
      searchPlaceholder="Buscar secretaria por sigla, código ou descrição..."
      emptyTitle="Nenhuma secretaria cadastrada"
      (actionClick)="onAction($event)"
    >
      <div table-filters class="d-flex align-items-center flex-wrap gap-2">
        <select
          class="form-select form-select-sm"
          style="width: auto; max-width: 200px"
          aria-label="Filtrar por Ente"
          [value]="filterEnteId() ?? ''"
          (change)="onFilterEnteChange($event)"
        >
          <option value="">Todos os Entes</option>
          @for (e of entes(); track e.id) {
            <option [value]="e.id">{{ e.uf }} — {{ e.nome }}</option>
          }
        </select>

        <select
          class="form-select form-select-sm"
          style="width: auto; max-width: 260px"
          aria-label="Filtrar por Unidade Gestora"
          [value]="filterUgId() ?? ''"
          (change)="onFilterUgChange($event)"
        >
          <option value="">Todas as Unidades Gestoras</option>
          @for (ug of filterUnidades(); track ug.id) {
            <option [value]="ug.id">{{ ug.codigo }} — {{ ug.nome }}</option>
          }
        </select>
      </div>
    </app-data-table>

    <ng-template #formModal let-modal>
      <div class="modal-header bg-primary text-white py-2 px-3">
        <h5 class="modal-title fs-15 fw-semibold mb-0">
          {{ editing() ? 'Alterar Secretaria' : 'Nova Secretaria' }}
        </h5>
        <button type="button" class="btn-close btn-close-white" aria-label="Fechar" (click)="modal.dismiss()"></button>
      </div>

      <form [formGroup]="form" (ngSubmit)="save(modal)" novalidate>
        <div class="modal-body">
          <div class="row g-3">
            <div class="col-md-6">
              <label class="form-label fw-medium">Ente (para filtrar UGs)</label>
              <select
                class="form-select"
                [value]="modalEnteId() ?? ''"
                (change)="onModalEnteChange($event)"
              >
                <option value="">Selecione o Ente...</option>
                @for (e of entes(); track e.id) {
                  <option [value]="e.id">{{ e.uf }} — {{ e.nome }}</option>
                }
              </select>
            </div>

            <div class="col-md-6">
              <label class="form-label fw-medium">Unidade Gestora (UG)</label>
              <select class="form-select" formControlName="unidadeGestoraId">
                <option [ngValue]="null">Sem vínculo específico</option>
                @for (ug of modalUnidades(); track ug.id) {
                  <option [ngValue]="ug.id">{{ ug.codigo }} — {{ ug.nome }}</option>
                }
              </select>
            </div>

            <div class="col-md-4">
              <label class="form-label fw-medium">Sigla</label>
              <input
                type="text"
                maxlength="20"
                class="form-control"
                placeholder="Ex.: SEPLAG"
                appUppercase
                formControlName="sigla"
              />
            </div>

            <div class="col-md-8">
              <label class="form-label fw-medium">Descrição da Secretaria *</label>
              <input
                type="text"
                class="form-control"
                placeholder="Ex.: Secretaria de Estado de Planejamento e Gestão"
                formControlName="descricao"
                [class.is-invalid]="form.controls.descricao.invalid && form.controls.descricao.touched"
              />
              <div class="invalid-feedback">Informe a descrição da secretaria.</div>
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
export class SecretariasComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly service = inject(OrganizacaoService);
  private readonly modalService = inject(NgbModal);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toastService = inject(ToastService);

  private readonly formModal = viewChild<TemplateRef<unknown>>('formModal');
  private readonly siglaTpl = viewChild<TemplateRef<{ $implicit: SecretariaItem }>>('siglaTpl');

  protected readonly items = signal<readonly SecretariaItem[]>([]);
  protected readonly entes = signal<readonly EnteItem[]>([]);
  protected readonly allUnidades = signal<readonly UnidadeGestoraItem[]>([]);
  protected readonly filterEnteId = signal<number | null>(null);
  protected readonly filterUgId = signal<number | null>(null);
  protected readonly modalEnteId = signal<number | null>(null);

  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);
  protected readonly editing = signal<SecretariaItem | null>(null);

  protected readonly ugMap = computed(
    () => new Map(this.allUnidades().map((u) => [u.id, `${u.codigo} — ${u.nome}`])),
  );

  protected readonly filterUnidades = computed(() => {
    const eid = this.filterEnteId();
    return eid ? this.allUnidades().filter((u) => u.enteId === eid) : this.allUnidades();
  });

  protected readonly modalUnidades = computed(() => {
    const eid = this.modalEnteId();
    return eid ? this.allUnidades().filter((u) => u.enteId === eid) : this.allUnidades();
  });

  protected readonly columns = computed<readonly DataTableColumn<SecretariaItem>[]>(() => {
    const ugs = this.ugMap();
    return [
      { key: 'id', label: 'Código', width: '85px' },
      { key: 'sigla', label: 'Sigla', width: '115px', align: 'center', template: this.siglaTpl() },
      { key: 'descricao', label: 'Descrição' },
      {
        key: 'unidadeGestoraId',
        label: 'Unidade Gestora',
        formatter: (r) => (r.unidadeGestoraId ? ugs.get(r.unidadeGestoraId) ?? `UG #${r.unidadeGestoraId}` : '—'),
      },
      { key: 'version', label: 'Versão', align: 'center', width: '85px', formatter: (r) => `v${r.version}` },
    ];
  });

  protected readonly actions: readonly DataTableAction<SecretariaItem>[] = [
    { id: 'edit', label: 'Editar', icon: 'ri-edit-line', variant: 'primary', permission: 'catalogo:UPDATE' },
    { id: 'delete', label: 'Excluir', icon: 'ri-delete-bin-line', variant: 'danger', permission: 'catalogo:DELETE' },
  ];

  protected readonly form = this.fb.group({
    sigla: ['', [Validators.maxLength(20)]],
    descricao: ['', [Validators.required]],
    unidadeGestoraId: this.fb.control<number | null>(null),
  });

  ngOnInit(): void {
    this.loadAll();
  }

  protected loadAll(): void {
    this.loading.set(true);
    this.problem.set(null);

    forkJoin({
      entes: this.service.listEntes().pipe(catchError(() => of([] as readonly EnteItem[]))),
      secretarias: this.service.listSecretarias(this.filterUgId()),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ entes, secretarias }) => {
          this.entes.set(entes);
          this.items.set(secretarias);
          this.loadAllUnidades(entes);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected loadSecretarias(): void {
    this.loading.set(true);
    this.problem.set(null);
    this.service
      .listSecretarias(this.filterUgId())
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

  protected onFilterEnteChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.filterEnteId.set(val ? Number(val) : null);
    this.filterUgId.set(null);
    this.loadSecretarias();
  }

  protected onFilterUgChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.filterUgId.set(val ? Number(val) : null);
    this.loadSecretarias();
  }

  protected onModalEnteChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.modalEnteId.set(val ? Number(val) : null);
    this.form.controls.unidadeGestoraId.setValue(null);
  }

  protected openModal(item?: SecretariaItem): void {
    this.editing.set(item ?? null);
    const linkedUg = item?.unidadeGestoraId
      ? this.allUnidades().find((u) => u.id === item.unidadeGestoraId) ?? null
      : null;
    this.modalEnteId.set(linkedUg?.enteId ?? this.filterEnteId() ?? this.entes()[0]?.id ?? null);
    this.form.reset({
      sigla: item?.sigla ?? '',
      descricao: item?.descricao ?? '',
      unidadeGestoraId: item?.unidadeGestoraId ?? this.filterUgId(),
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
    const { sigla, descricao, unidadeGestoraId } = this.form.getRawValue();
    const current = this.editing();

    const req$ = current
      ? this.service.updateSecretaria(
          current.id,
          descricao.trim(),
          current.version,
          sigla,
          unidadeGestoraId,
        )
      : this.service.createSecretaria(descricao.trim(), sigla, unidadeGestoraId);

    req$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.toastService.success(current ? 'Secretaria atualizada.' : 'Secretaria cadastrada.');
        modal.close();
        this.loadSecretarias();
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse) {
          this.problem.set(parseHttpError(err));
        }
      },
    });
  }

  protected onAction(event: DataTableActionEvent<SecretariaItem>): void {
    if (event.actionId === 'edit') {
      this.openModal(event.row);
    } else if (event.actionId === 'delete') {
      void this.remove(event.row);
    }
  }

  private async remove(item: SecretariaItem): Promise<void> {
    if (!(await this.confirmDialog.confirmDelete(`a secretaria "${item.descricao}"`))) {
      return;
    }
    this.service.deleteSecretaria(item.id, item.version).subscribe({
      next: () => {
        this.toastService.success('Secretaria removida.');
        this.loadSecretarias();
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
