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
import { ActivatedRoute } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AccountProfile, PermissaoItem, formatCpf } from '../../../core/auth/auth.model';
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
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { RecursoItem } from '../identidade.model';
import { IdentidadeService } from '../identidade.service';

interface MatrixRow {
  readonly recurso: RecursoItem;
  readonly existing: PermissaoItem | null;
  consultar: boolean;
  inserir: boolean;
  alterar: boolean;
  excluir: boolean;
  dirty: boolean;
}

@Component({
  selector: 'app-recursos',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    ProblemAlertComponent,
    DataTableComponent,
    LookupFieldComponent,
    HasPermissionDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      title="Recursos & Matriz de Permissões"
      subtitle="Cadastro de recursos protegidos (auth_recurso) e controle granular por usuário (auth_permissao)"
      [breadcrumbs]="[{ label: 'Administração' }, { label: 'Recursos & Permissões' }]"
      [showNewButton]="activeTab() === 'recursos'"
      newLabel="Novo Recurso"
      newPermission="recursos:CREATE"
      (newClick)="openModal()"
    >
      <button type="button" class="btn btn-light border btn-sm" (click)="loadBaseData()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar
      </button>
    </app-page-header>

    <app-problem-alert
      [problem]="problem()"
      (dismissed)="problem.set(null)"
      (reloadRequested)="loadBaseData()"
    />

    <ul class="nav nav-tabs mb-3">
      <li class="nav-item">
        <button
          type="button"
          class="nav-link"
          [class.active]="activeTab() === 'recursos'"
          (click)="activeTab.set('recursos')"
        >
          <i class="ri-apps-line me-1" aria-hidden="true"></i> Recursos Protegidos ({{ recursos().length }})
        </button>
      </li>
      <li class="nav-item">
        <button
          type="button"
          class="nav-link"
          [class.active]="activeTab() === 'permissoes'"
          (click)="activeTab.set('permissoes')"
        >
          <i class="ri-shield-check-line me-1" aria-hidden="true"></i> Matriz de Permissões
        </button>
      </li>
    </ul>

    @if (activeTab() === 'recursos') {
      <app-data-table
        [data]="recursos()"
        [columns]="columns"
        [actions]="actions"
        [loading]="loading()"
        searchPlaceholder="Buscar por nome técnico, descrição ou URL..."
        emptyTitle="Nenhum recurso cadastrado"
        (actionClick)="onAction($event)"
      />
    } @else {
      <div class="card custom-card mb-0">
        <div class="card-header d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div style="min-width: 320px; max-width: 520px; flex: 1">
            <label class="form-label fs-12 fw-semibold text-muted mb-1">Selecione o Usuário</label>
            <app-lookup-field
              [options]="userLookupOptions()"
              modalTitle="Selecionar Usuário"
              placeholder="Digite nome ou CPF do usuário..."
              (optionSelected)="onSelectUser($event)"
            />
          </div>

          @if (selectedUser()) {
            <div class="text-end">
              <div class="fw-semibold fs-13">{{ selectedUser()?.nome }}</div>
              <small class="text-muted">{{ selectedUser()?.email }}</small>
            </div>
          }
        </div>

        <div class="card-body p-0">
          @if (!selectedUser()) {
            <div class="text-center text-muted py-5">
              <i class="ri-user-search-line fs-28 d-block mb-2" aria-hidden="true"></i>
              Selecione um usuário acima para visualizar e editar suas permissões por recurso.
            </div>
          } @else if (loadingMatrix()) {
            <div class="text-center py-5 text-muted">
              <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
              Carregando matriz de permissões...
            </div>
          } @else {
            <div class="table-responsive">
              <table class="table table-hover align-middle mb-0">
                <thead class="table-light">
                  <tr>
                    <th>Recurso</th>
                    <th>Descrição</th>
                    <th class="text-center">Consultar</th>
                    <th class="text-center">Inserir</th>
                    <th class="text-center">Alterar</th>
                    <th class="text-center">Excluir</th>
                    <th class="text-end">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of matrixRows(); track row.recurso.id) {
                    <tr [class.table-warning]="row.dirty">
                      <td class="fw-semibold"><code>{{ row.recurso.nome }}</code></td>
                      <td class="fs-13 text-muted">{{ row.recurso.descricao }}</td>
                      <td class="text-center">
                        <input
                          type="checkbox"
                          class="form-check-input"
                          [checked]="row.consultar"
                          (change)="toggleFlag(row, 'consultar', $event)"
                        />
                      </td>
                      <td class="text-center">
                        <input
                          type="checkbox"
                          class="form-check-input"
                          [checked]="row.inserir"
                          (change)="toggleFlag(row, 'inserir', $event)"
                        />
                      </td>
                      <td class="text-center">
                        <input
                          type="checkbox"
                          class="form-check-input"
                          [checked]="row.alterar"
                          (change)="toggleFlag(row, 'alterar', $event)"
                        />
                      </td>
                      <td class="text-center">
                        <input
                          type="checkbox"
                          class="form-check-input"
                          [checked]="row.excluir"
                          (change)="toggleFlag(row, 'excluir', $event)"
                        />
                      </td>
                      <td class="text-end text-nowrap">
                        <button
                          *appHasPermission="'permissoes:UPDATE'"
                          type="button"
                          class="btn btn-sm btn-primary me-1"
                          [disabled]="savingRowId() === row.recurso.id"
                          (click)="savePermissionRow(row)"
                        >
                          <i class="ri-save-line me-1" aria-hidden="true"></i> Salvar
                        </button>
                        @if (row.existing) {
                          <button
                            *appHasPermission="'permissoes:DELETE'"
                            type="button"
                            class="btn btn-sm btn-outline-danger"
                            title="Revogar permissão"
                            [disabled]="savingRowId() === row.recurso.id"
                            (click)="revokePermissionRow(row)"
                          >
                            <i class="ri-delete-bin-line" aria-hidden="true"></i>
                          </button>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </div>
      </div>
    }

    <!-- Modal Criar / Editar Recurso -->
    <ng-template #recursoModal let-modal>
      <div class="modal-header bg-primary text-white py-2 px-3">
        <h5 class="modal-title fs-15 fw-semibold mb-0">
          {{ editing() ? 'Alterar Recurso' : 'Novo Recurso Protegido' }}
        </h5>
        <button type="button" class="btn-close btn-close-white" aria-label="Fechar" (click)="modal.dismiss()"></button>
      </div>

      <form [formGroup]="form" (ngSubmit)="saveRecurso(modal)" novalidate>
        <div class="modal-body">
          <div class="row g-3">
            <div class="col-md-6">
              <label class="form-label fw-medium">Nome Técnico *</label>
              <input
                type="text"
                class="form-control"
                placeholder="ex.: patrimonio"
                formControlName="nome"
                [class.is-invalid]="form.controls.nome.invalid && form.controls.nome.touched"
              />
              <div class="invalid-feedback">Informe o identificador técnico do recurso.</div>
            </div>

            <div class="col-md-6">
              <label class="form-label fw-medium">Ordem</label>
              <input type="number" class="form-control" formControlName="ordem" />
            </div>

            <div class="col-md-12">
              <label class="form-label fw-medium">Descrição *</label>
              <input
                type="text"
                class="form-control"
                formControlName="descricao"
                [class.is-invalid]="form.controls.descricao.invalid && form.controls.descricao.touched"
              />
              <div class="invalid-feedback">Informe a descrição do recurso.</div>
            </div>

            <div class="col-md-6">
              <label class="form-label fw-medium">Ícone (opcional)</label>
              <input type="text" class="form-control" placeholder="ri-archive-2-line" formControlName="icone" />
            </div>

            <div class="col-md-6">
              <label class="form-label fw-medium">URL (opcional)</label>
              <input type="text" class="form-control" placeholder="/patrimonio/bens" formControlName="url" />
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
export class RecursosComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly service = inject(IdentidadeService);
  private readonly route = inject(ActivatedRoute);
  private readonly modalService = inject(NgbModal);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toastService = inject(ToastService);

  private readonly recursoModal = viewChild<TemplateRef<unknown>>('recursoModal');

  protected readonly activeTab = signal<'recursos' | 'permissoes'>('recursos');
  protected readonly recursos = signal<readonly RecursoItem[]>([]);
  protected readonly accounts = signal<readonly AccountProfile[]>([]);
  protected readonly selectedUser = signal<AccountProfile | null>(null);
  protected readonly matrixRows = signal<readonly MatrixRow[]>([]);

  protected readonly loading = signal(false);
  protected readonly loadingMatrix = signal(false);
  protected readonly saving = signal(false);
  protected readonly savingRowId = signal<number | null>(null);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);
  protected readonly editing = signal<RecursoItem | null>(null);

  protected readonly userLookupOptions = computed<readonly LookupOption<AccountProfile>[]>(() =>
    this.accounts().map((acc) => ({
      id: acc.id,
      code: formatCpf(acc.cpf),
      label: acc.nome,
      subtitle: `${acc.email}${acc.roleNome ? ' • ' + acc.roleNome : ''}`,
      raw: acc,
    })),
  );

  protected readonly columns: readonly DataTableColumn<RecursoItem>[] = [
    { key: 'ordem', label: 'Ordem', width: '80px', align: 'center' },
    { key: 'nome', label: 'Nome Técnico' },
    { key: 'descricao', label: 'Descrição' },
    { key: 'url', label: 'URL' },
    { key: 'version', label: 'Versão', align: 'center', width: '85px', formatter: (r) => `v${r.version}` },
  ];

  protected readonly actions: readonly DataTableAction<RecursoItem>[] = [
    { id: 'edit', label: 'Editar', icon: 'ri-edit-line', variant: 'primary', permission: 'recursos:UPDATE' },
    { id: 'delete', label: 'Excluir', icon: 'ri-delete-bin-line', variant: 'danger', permission: 'recursos:DELETE' },
  ];

  protected readonly form = this.fb.group({
    nome: ['', [Validators.required, Validators.maxLength(64)]],
    descricao: ['', [Validators.required, Validators.maxLength(150)]],
    ordem: this.fb.control<number | null>(0),
    icone: [''],
    url: [''],
  });

  ngOnInit(): void {
    const queryTab = this.route.snapshot.queryParamMap.get('tab');
    if (queryTab === 'permissoes') {
      this.activeTab.set('permissoes');
    }
    this.loadBaseData();
  }

  protected loadBaseData(): void {
    this.loading.set(true);
    this.problem.set(null);

    forkJoin({
      recursos: this.service.listRecursos(),
      accounts: this.service.listAccounts().pipe(catchError(() => of([] as readonly AccountProfile[]))),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ recursos, accounts }) => {
          this.recursos.set([...recursos].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0)));
          this.accounts.set(accounts);

          const initialUserId = this.route.snapshot.queryParamMap.get('userId');
          const target =
            this.selectedUser() ??
            (initialUserId ? accounts.find((a) => a.id === initialUserId) ?? null : null);
          if (target) {
            this.selectedUser.set(target);
            this.loadMatrix(target.id);
          }
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected onSelectUser(option: LookupOption<AccountProfile> | null): void {
    const user = option?.raw ?? null;
    this.selectedUser.set(user);
    if (user) {
      this.loadMatrix(user.id);
    } else {
      this.matrixRows.set([]);
    }
  }

  protected loadMatrix(userId: string): void {
    this.loadingMatrix.set(true);
    this.problem.set(null);
    this.service
      .listPermissoes(userId)
      .pipe(finalize(() => this.loadingMatrix.set(false)))
      .subscribe({
        next: (perms) => {
          const permByRecurso = new Map(perms.map((p) => [p.recursoId, p]));
          const rows: MatrixRow[] = this.recursos().map((recurso) => {
            const existing = permByRecurso.get(recurso.id) ?? null;
            return {
              recurso,
              existing,
              consultar: existing?.consultar ?? false,
              inserir: existing?.inserir ?? false,
              alterar: existing?.alterar ?? false,
              excluir: existing?.excluir ?? false,
              dirty: false,
            };
          });
          this.matrixRows.set(rows);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected toggleFlag(
    row: MatrixRow,
    field: 'consultar' | 'inserir' | 'alterar' | 'excluir',
    event: Event,
  ): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.matrixRows.update((rows) =>
      rows.map((r) =>
        r.recurso.id === row.recurso.id ? { ...r, [field]: checked, dirty: true } : r,
      ),
    );
  }

  protected savePermissionRow(row: MatrixRow): void {
    const user = this.selectedUser();
    if (!user) {
      return;
    }

    this.savingRowId.set(row.recurso.id);
    this.problem.set(null);

    this.service
      .setPermissao(user.id, row.recurso.id, {
        consultar: row.consultar,
        inserir: row.inserir,
        alterar: row.alterar,
        excluir: row.excluir,
        version: row.existing?.version ?? 0,
      })
      .pipe(finalize(() => this.savingRowId.set(null)))
      .subscribe({
        next: () => {
          this.toastService.success(`Permissão de "${row.recurso.nome}" salva.`);
          this.loadMatrix(user.id);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected async revokePermissionRow(row: MatrixRow): Promise<void> {
    const user = this.selectedUser();
    if (!user || !row.existing) {
      return;
    }

    const confirmed = await this.confirmDialog.confirmDelete(
      `a permissão de "${user.nome}" no recurso "${row.recurso.nome}"`,
    );
    if (!confirmed) {
      return;
    }

    this.savingRowId.set(row.recurso.id);
    this.service
      .deletePermissao(user.id, row.recurso.id, row.existing.version)
      .pipe(finalize(() => this.savingRowId.set(null)))
      .subscribe({
        next: () => {
          this.toastService.success('Permissão revogada com sucesso.');
          this.loadMatrix(user.id);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected openModal(item?: RecursoItem): void {
    this.editing.set(item ?? null);
    this.form.reset({
      nome: item?.nome ?? '',
      descricao: item?.descricao ?? '',
      ordem: item?.ordem ?? this.recursos().length + 1,
      icone: item?.icone ?? '',
      url: item?.url ?? '',
    });
    const tpl = this.recursoModal();
    if (tpl) {
      this.modalService.open(tpl, { size: 'lg', centered: true });
    }
  }

  protected saveRecurso(modal: { close: () => void }): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const val = this.form.getRawValue();
    const current = this.editing();

    const payload = {
      nome: val.nome.trim(),
      descricao: val.descricao.trim(),
      ordem: val.ordem,
      icone: val.icone.trim() || null,
      url: val.url.trim() || null,
    };

    const req$ = current
      ? this.service.updateRecurso(current.id, { ...payload, version: current.version })
      : this.service.createRecurso(payload);

    req$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.toastService.success(current ? 'Recurso atualizado.' : 'Recurso criado.');
        modal.close();
        this.loadBaseData();
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse) {
          this.problem.set(parseHttpError(err));
        }
      },
    });
  }

  protected onAction(event: DataTableActionEvent<RecursoItem>): void {
    if (event.actionId === 'edit') {
      this.openModal(event.row);
    } else if (event.actionId === 'delete') {
      void this.deleteRecurso(event.row);
    }
  }

  private async deleteRecurso(item: RecursoItem): Promise<void> {
    const confirmed = await this.confirmDialog.confirmDelete(`o recurso "${item.nome}"`);
    if (!confirmed) {
      return;
    }

    this.service.deleteRecurso(item.id, item.version).subscribe({
      next: () => {
        this.toastService.success('Recurso removido com sucesso.');
        this.loadBaseData();
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse) {
          this.problem.set(parseHttpError(err));
        }
      },
    });
  }
}
