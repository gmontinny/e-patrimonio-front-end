import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  TemplateRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AccountProfile, formatCpf } from '../../../core/auth/auth.model';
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
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { CpfCnpjMaskDirective } from '../../../shared/directives/cpf-cnpj-mask.directive';
import { cpfValidator } from '../../../shared/validators/br.validators';
import { RoleItem } from '../identidade.model';
import { IdentidadeService } from '../identidade.service';

@Component({
  selector: 'app-usuarios',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    ProblemAlertComponent,
    DataTableComponent,
    StatusBadgeComponent,
    CpfCnpjMaskDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      title="Gestão de Usuários"
      subtitle="Cadastro de contas de acesso, perfis, ativação/bloqueio e redefinição de senhas"
      [breadcrumbs]="[{ label: 'Administração' }, { label: 'Usuários' }]"
      [showNewButton]="true"
      newLabel="Novo Usuário"
      newPermission="accounts:CREATE"
      (newClick)="openCreateModal()"
    >
      <button type="button" class="btn btn-light border btn-sm" (click)="loadAll()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar
      </button>
    </app-page-header>

    <app-problem-alert
      [problem]="problem()"
      (dismissed)="problem.set(null)"
      (reloadRequested)="loadAll()"
    />

    <ng-template #statusTpl let-row>
      <app-status-badge [status]="row.active" />
    </ng-template>

    <app-data-table
      [data]="accounts()"
      [columns]="columns()"
      [actions]="actions"
      [loading]="loading()"
      [serverPagination]="true"
      [totalItems]="totalAccounts()"
      searchPlaceholder="Buscar por CPF, nome ou e-mail..."
      emptyTitle="Nenhum usuário cadastrado"
      (actionClick)="onAction($event)"
      (pageChange)="onPageChange($event)"
      (searchChange)="onSearchChange($event)"
      (sortChange)="onSortChange($event)"
    >
      <div table-filters>
        <select
          class="form-select form-select-sm"
          style="width: auto"
          aria-label="Filtrar por status da conta"
          [value]="activeFilter()"
          (change)="onActiveFilter($event)"
        >
          <option value="ALL">Todos os status</option>
          <option value="true">Somente ativos</option>
          <option value="false">Somente inativos</option>
        </select>
      </div>
    </app-data-table>

    <!-- Modal Criar / Editar Usuário -->
    <ng-template #userModal let-modal>
      <div class="modal-header bg-primary text-white py-2 px-3">
        <h5 class="modal-title fs-15 fw-semibold mb-0">
          {{ editingUser() ? 'Alterar Usuário' : 'Novo Usuário' }}
        </h5>
        <button type="button" class="btn-close btn-close-white" aria-label="Fechar" (click)="modal.dismiss()"></button>
      </div>

      <form [formGroup]="form" (ngSubmit)="saveUser(modal)" novalidate>
        <div class="modal-body">
          <div class="row g-3">
            @if (!editingUser()) {
              <div class="col-md-5">
                <label class="form-label fw-medium">CPF *</label>
                <input
                  type="text"
                  class="form-control"
                  placeholder="000.000.000-00"
                  maxlength="14"
                  appCpfCnpjMask="cpf"
                  formControlName="cpf"
                  [class.is-invalid]="form.controls.cpf.invalid && form.controls.cpf.touched"
                />
                <div class="invalid-feedback">Informe um CPF válido.</div>
              </div>
            }

            <div [class]="editingUser() ? 'col-md-12' : 'col-md-7'">
              <label class="form-label fw-medium">Nome Completo *</label>
              <input
                type="text"
                class="form-control"
                formControlName="nome"
                [class.is-invalid]="form.controls.nome.invalid && form.controls.nome.touched"
              />
              <div class="invalid-feedback">Informe o nome completo (mínimo 5 caracteres).</div>
            </div>

            <div class="col-md-7">
              <label class="form-label fw-medium">E-mail Institucional *</label>
              <input
                type="email"
                class="form-control"
                formControlName="email"
                [class.is-invalid]="form.controls.email.invalid && form.controls.email.touched"
              />
              <div class="invalid-feedback">Informe um e-mail válido.</div>
            </div>

            <div class="col-md-5">
              <label class="form-label fw-medium">Perfil (Role)</label>
              <select class="form-select" formControlName="roleId">
                <option [ngValue]="null">Sem perfil atribuído</option>
                @for (role of roles(); track role.id) {
                  <option [ngValue]="role.id">{{ role.nome }}</option>
                }
              </select>
            </div>

            @if (!editingUser()) {
              <div class="col-md-12">
                <label class="form-label fw-medium">Senha Inicial *</label>
                <input
                  type="password"
                  class="form-control"
                  autocomplete="new-password"
                  formControlName="password"
                  [class.is-invalid]="form.controls.password.invalid && form.controls.password.touched"
                />
                <div class="invalid-feedback">A senha deve conter no mínimo 6 caracteres.</div>
              </div>
            } @else {
              <div class="col-md-12">
                <label class="form-label fw-medium">URL da Foto (opcional)</label>
                <input type="text" class="form-control" formControlName="imagem" />
              </div>
            }
          </div>
        </div>

        <div class="modal-footer py-2 px-3">
          <button type="button" class="btn btn-light border btn-sm" (click)="modal.dismiss()">Cancelar</button>
          <button type="submit" class="btn btn-primary btn-sm" [disabled]="saving()">
            @if (saving()) {
              <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
            }
            Salvar
          </button>
        </div>
      </form>
    </ng-template>

    <!-- Modal Alterar Senha -->
    <ng-template #passwordModal let-modal>
      <div class="modal-header bg-primary text-white py-2 px-3">
        <h5 class="modal-title fs-15 fw-semibold mb-0">
          Redefinir Senha — {{ selectedForPassword()?.nome }}
        </h5>
        <button type="button" class="btn-close btn-close-white" aria-label="Fechar" (click)="modal.dismiss()"></button>
      </div>

      <form [formGroup]="passwordForm" (ngSubmit)="savePassword(modal)" novalidate>
        <div class="modal-body">
          <p class="text-muted fs-13">
            A nova senha será criptografada via BCrypt e invalidará os tokens anteriores do usuário.
          </p>
          <div class="mb-2">
            <label class="form-label fw-medium">Nova Senha *</label>
            <input
              type="password"
              class="form-control"
              autocomplete="new-password"
              formControlName="password"
              [class.is-invalid]="passwordForm.controls.password.invalid && passwordForm.controls.password.touched"
            />
            <div class="invalid-feedback">Informe uma senha com no mínimo 6 caracteres.</div>
          </div>
        </div>

        <div class="modal-footer py-2 px-3">
          <button type="button" class="btn btn-light border btn-sm" (click)="modal.dismiss()">Cancelar</button>
          <button type="submit" class="btn btn-primary btn-sm" [disabled]="saving()">Salvar Senha</button>
        </div>
      </form>
    </ng-template>
  `,
})
export class UsuariosComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly service = inject(IdentidadeService);
  private readonly modalService = inject(NgbModal);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);

  private readonly statusTpl = viewChild<TemplateRef<{ $implicit: AccountProfile }>>('statusTpl');
  private readonly userModal = viewChild<TemplateRef<unknown>>('userModal');
  private readonly passwordModal = viewChild<TemplateRef<unknown>>('passwordModal');

  protected readonly accounts = signal<readonly AccountProfile[]>([]);
  protected readonly roles = signal<readonly RoleItem[]>([]);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);
  protected readonly editingUser = signal<AccountProfile | null>(null);
  protected readonly selectedForPassword = signal<AccountProfile | null>(null);
  protected readonly searchTerm = signal('');
  protected readonly activeFilter = signal<'ALL' | 'true' | 'false'>('ALL');
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(10);
  protected readonly sortParam = signal<string | null>(null);
  protected readonly totalAccounts = signal(0);

  protected readonly columns = signal<readonly DataTableColumn<AccountProfile>[]>([]);

  protected readonly actions: readonly DataTableAction<AccountProfile>[] = [
    { id: 'edit', label: 'Editar', icon: 'ri-edit-line', variant: 'primary', permission: 'accounts:UPDATE' },
    { id: 'password', label: 'Redefinir senha', icon: 'ri-lock-password-line', variant: 'secondary', permission: 'accounts:UPDATE' },
    { id: 'toggle-status', label: 'Ativar / Inativar', icon: 'ri-toggle-line', variant: 'warning', permission: 'accounts:UPDATE' },
    { id: 'permissions', label: 'Gerenciar permissões', icon: 'ri-shield-check-line', variant: 'light', permission: 'permissoes:READ' },
  ];

  protected readonly form = this.fb.group({
    cpf: ['', [Validators.required, cpfValidator]],
    nome: ['', [Validators.required, Validators.minLength(5)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    roleId: this.fb.control<number | null>(null),
    imagem: [''],
  });

  protected readonly passwordForm = this.fb.group({
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  ngOnInit(): void {
    this.columns.set([
      { key: 'cpf', label: 'CPF', width: '145px', formatter: (row) => formatCpf(row.cpf) },
      { key: 'nome', label: 'Nome' },
      { key: 'email', label: 'E-mail' },
      { key: 'roleNome', label: 'Perfil', formatter: (row) => row.roleNome || '—' },
      { key: 'active', label: 'Status', align: 'center', width: '110px', template: this.statusTpl() },
    ]);
    this.loadAll();
  }

  protected loadAll(): void {
    this.loading.set(true);
    this.problem.set(null);

    forkJoin({
      accountsPage: this.service.listAccountsPaged(this.buildQuery()),
      roles: this.service.listRoles().pipe(catchError(() => of([] as readonly RoleItem[]))),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ accountsPage, roles }) => {
          this.accounts.set(accountsPage.items);
          this.totalAccounts.set(accountsPage.page.totalElements);
          this.roles.set(roles);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected loadAccountsPage(): void {
    this.loading.set(true);
    this.problem.set(null);
    this.service
      .listAccountsPaged(this.buildQuery())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.accounts.set(res.items);
          this.totalAccounts.set(res.page.totalElements);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected onPageChange(event: { page: number; pageSize: number }): void {
    this.pageIndex.set(Math.max(0, event.page - 1));
    this.pageSize.set(event.pageSize);
    this.loadAccountsPage();
  }

  protected onSearchChange(term: string): void {
    this.searchTerm.set(term);
    this.pageIndex.set(0);
    this.loadAccountsPage();
  }

  protected onSortChange(event: { key: string; direction: 'asc' | 'desc' }): void {
    this.sortParam.set(`${event.key},${event.direction}`);
    this.pageIndex.set(0);
    this.loadAccountsPage();
  }

  protected onActiveFilter(event: Event): void {
    this.activeFilter.set((event.target as HTMLSelectElement).value as 'ALL' | 'true' | 'false');
    this.pageIndex.set(0);
    this.loadAccountsPage();
  }

  private buildQuery() {
    const activeVal = this.activeFilter();
    return {
      busca: this.searchTerm().trim() || null,
      active: activeVal === 'ALL' ? null : activeVal === 'true',
      page: this.pageIndex(),
      size: this.pageSize(),
      sort: this.sortParam(),
    };
  }

  protected openCreateModal(): void {
    this.editingUser.set(null);
    this.form.controls.cpf.setValidators([Validators.required, cpfValidator]);
    this.form.controls.password.setValidators([Validators.required, Validators.minLength(6)]);
    this.form.reset({ cpf: '', nome: '', email: '', password: '', roleId: null, imagem: '' });
    this.form.controls.cpf.updateValueAndValidity();
    this.form.controls.password.updateValueAndValidity();
    const tpl = this.userModal();
    if (tpl) {
      this.modalService.open(tpl, { size: 'lg', centered: true });
    }
  }

  protected openEditModal(user: AccountProfile): void {
    this.editingUser.set(user);
    this.form.controls.cpf.clearValidators();
    this.form.controls.password.clearValidators();
    this.form.reset({
      cpf: formatCpf(user.cpf),
      nome: user.nome,
      email: user.email,
      password: '',
      roleId: user.roleId ?? null,
      imagem: user.imagem ?? '',
    });
    this.form.controls.cpf.updateValueAndValidity();
    this.form.controls.password.updateValueAndValidity();
    const tpl = this.userModal();
    if (tpl) {
      this.modalService.open(tpl, { size: 'lg', centered: true });
    }
  }

  protected saveUser(modal: { close: () => void }): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.problem.set(null);
    const val = this.form.getRawValue();
    const editing = this.editingUser();

    const req$ = editing
      ? this.service.updateAccount(editing.id, {
          nome: val.nome.trim(),
          email: val.email.trim(),
          imagem: val.imagem.trim() || null,
          roleId: val.roleId,
          version: editing.version,
        })
      : this.service.createAccount({
          cpf: val.cpf,
          nome: val.nome.trim(),
          email: val.email.trim(),
          password: val.password,
          roleId: val.roleId,
        });

    req$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.toastService.success(
          editing ? 'Usuário atualizado com sucesso.' : 'Usuário cadastrado com sucesso.',
        );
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

  protected onAction(event: DataTableActionEvent<AccountProfile>): void {
    const user = event.row;
    if (event.actionId === 'edit') {
      this.openEditModal(user);
    } else if (event.actionId === 'password') {
      this.selectedForPassword.set(user);
      this.passwordForm.reset({ password: '' });
      const tpl = this.passwordModal();
      if (tpl) {
        this.modalService.open(tpl, { centered: true });
      }
    } else if (event.actionId === 'toggle-status') {
      void this.toggleUserStatus(user);
    } else if (event.actionId === 'permissions') {
      void this.router.navigate(['/identidade/recursos'], {
        queryParams: { tab: 'permissoes', userId: user.id },
      });
    }
  }

  protected savePassword(modal: { close: () => void }): void {
    const target = this.selectedForPassword();
    if (!target || this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.service
      .changePassword(target.id, {
        password: this.passwordForm.controls.password.value,
        version: target.version,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.toastService.success('Senha redefinida com sucesso.');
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

  private async toggleUserStatus(user: AccountProfile): Promise<void> {
    const nextActive = !user.active;
    const confirmed = await this.confirmDialog.confirm({
      title: nextActive ? 'Ativar usuário' : 'Inativar usuário',
      text: `Deseja realmente ${nextActive ? 'ativar' : 'bloquear o acesso de'} "${user.nome}"?`,
      confirmButtonText: nextActive ? 'Sim, ativar' : 'Sim, inativar',
      danger: !nextActive,
    });

    if (!confirmed) {
      return;
    }

    this.service.changeStatus(user.id, { active: nextActive, version: user.version }).subscribe({
      next: () => {
        this.toastService.success(
          `Conta ${nextActive ? 'ativada' : 'inativada'} com sucesso.`,
        );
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
