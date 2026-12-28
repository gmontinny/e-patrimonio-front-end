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
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { finalize } from 'rxjs';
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
import { RoleItem } from '../identidade.model';
import { IdentidadeService } from '../identidade.service';

@Component({
  selector: 'app-roles',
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
      title="Perfis de Acesso (Roles)"
      subtitle="Cadastro de perfis organizacionais atribuídos às contas de usuário"
      [breadcrumbs]="[{ label: 'Administração' }, { label: 'Perfis (Roles)' }]"
      [showNewButton]="true"
      newLabel="Novo Perfil"
      newPermission="roles:CREATE"
      (newClick)="openModal()"
    >
      <button type="button" class="btn btn-light border btn-sm" (click)="loadRoles()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar
      </button>
    </app-page-header>

    <app-problem-alert
      [problem]="problem()"
      (dismissed)="problem.set(null)"
      (reloadRequested)="loadRoles()"
    />

    <app-data-table
      [data]="roles()"
      [columns]="columns"
      [actions]="actions"
      [loading]="loading()"
      searchPlaceholder="Buscar por nome ou descrição do perfil..."
      emptyTitle="Nenhum perfil cadastrado"
      (actionClick)="onAction($event)"
    />

    <ng-template #roleModal let-modal>
      <div class="modal-header bg-primary text-white py-2 px-3">
        <h5 class="modal-title fs-15 fw-semibold mb-0">
          {{ editing() ? 'Alterar Perfil' : 'Novo Perfil de Acesso' }}
        </h5>
        <button type="button" class="btn-close btn-close-white" aria-label="Fechar" (click)="modal.dismiss()"></button>
      </div>

      <form [formGroup]="form" (ngSubmit)="save(modal)" novalidate>
        <div class="modal-body">
          <div class="mb-3">
            <label class="form-label fw-medium">Nome do Perfil *</label>
            <input
              type="text"
              class="form-control"
              placeholder="EX.: GESTOR_PATRIMONIO"
              appUppercase
              formControlName="nome"
              [class.is-invalid]="form.controls.nome.invalid && form.controls.nome.touched"
            />
            <div class="invalid-feedback">Informe o nome do perfil.</div>
          </div>

          <div class="mb-0">
            <label class="form-label fw-medium">Descrição</label>
            <textarea
              rows="3"
              class="form-control"
              placeholder="Descreva as responsabilidades deste perfil..."
              formControlName="descricao"
            ></textarea>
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
  `,
})
export class RolesComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly service = inject(IdentidadeService);
  private readonly modalService = inject(NgbModal);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toastService = inject(ToastService);

  private readonly roleModal = viewChild<TemplateRef<unknown>>('roleModal');

  protected readonly roles = signal<readonly RoleItem[]>([]);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);
  protected readonly editing = signal<RoleItem | null>(null);

  protected readonly columns: readonly DataTableColumn<RoleItem>[] = [
    { key: 'id', label: 'Código', width: '90px' },
    { key: 'nome', label: 'Nome do Perfil' },
    { key: 'descricao', label: 'Descrição' },
    { key: 'version', label: 'Versão', align: 'center', width: '90px', formatter: (r) => `v${r.version}` },
  ];

  protected readonly actions: readonly DataTableAction<RoleItem>[] = [
    { id: 'edit', label: 'Editar', icon: 'ri-edit-line', variant: 'primary', permission: 'roles:UPDATE' },
    { id: 'delete', label: 'Excluir', icon: 'ri-delete-bin-line', variant: 'danger', permission: 'roles:DELETE' },
  ];

  protected readonly form = this.fb.group({
    nome: ['', [Validators.required, Validators.maxLength(50)]],
    descricao: ['', [Validators.maxLength(150)]],
  });

  ngOnInit(): void {
    this.loadRoles();
  }

  protected loadRoles(): void {
    this.loading.set(true);
    this.problem.set(null);
    this.service
      .listRoles()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (list) => this.roles.set(list),
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected openModal(item?: RoleItem): void {
    this.editing.set(item ?? null);
    this.form.reset({
      nome: item?.nome ?? '',
      descricao: item?.descricao ?? '',
    });
    const tpl = this.roleModal();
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
    this.problem.set(null);
    const { nome, descricao } = this.form.getRawValue();
    const current = this.editing();

    const req$ = current
      ? this.service.updateRole(current.id, {
          nome: nome.trim(),
          descricao: descricao.trim() || null,
          version: current.version,
        })
      : this.service.createRole({
          nome: nome.trim(),
          descricao: descricao.trim() || null,
        });

    req$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.toastService.success(current ? 'Perfil atualizado.' : 'Perfil criado.');
        modal.close();
        this.loadRoles();
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse) {
          this.problem.set(parseHttpError(err));
        }
      },
    });
  }

  protected onAction(event: DataTableActionEvent<RoleItem>): void {
    if (event.actionId === 'edit') {
      this.openModal(event.row);
    } else if (event.actionId === 'delete') {
      void this.deleteItem(event.row);
    }
  }

  private async deleteItem(item: RoleItem): Promise<void> {
    const confirmed = await this.confirmDialog.confirmDelete(`o perfil "${item.nome}"`);
    if (!confirmed) {
      return;
    }

    this.service.deleteRole(item.id, item.version).subscribe({
      next: () => {
        this.toastService.success('Perfil removido com sucesso.');
        this.loadRoles();
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse) {
          this.problem.set(parseHttpError(err));
        }
      },
    });
  }
}
