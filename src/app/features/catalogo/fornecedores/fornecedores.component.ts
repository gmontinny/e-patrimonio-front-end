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
import { CpfCnpjMaskDirective } from '../../../shared/directives/cpf-cnpj-mask.directive';
import { cnpjValidator, formatCnpj } from '../../../shared/validators/br.validators';
import { FornecedorItem } from '../catalogo.model';
import { CatalogoService } from '../catalogo.service';

@Component({
  selector: 'app-fornecedores',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    ProblemAlertComponent,
    DataTableComponent,
    CpfCnpjMaskDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      title="Fornecedores"
      subtitle="Empresas fornecedoras de bens patrimoniais adquiridas via licitação, dispensa ou contrato"
      [breadcrumbs]="[{ label: 'Catálogos Auxiliares' }, { label: 'Fornecedores' }]"
      [showNewButton]="true"
      newLabel="Novo Fornecedor"
      newPermission="catalogo:CREATE"
      (newClick)="openModal()"
    >
      <button type="button" class="btn btn-light border btn-sm" (click)="load()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar
      </button>
    </app-page-header>

    <app-problem-alert [problem]="problem()" (dismissed)="problem.set(null)" (reloadRequested)="load()" />

    <app-data-table
      [data]="fornecedores()"
      [columns]="columns"
      [actions]="actions"
      [loading]="loading()"
      searchPlaceholder="Buscar por razão social, nome fantasia, CNPJ ou e-mail..."
      emptyTitle="Nenhum fornecedor cadastrado"
      (actionClick)="onAction($event)"
    />

    <ng-template #formModal let-modal>
      <div class="modal-header bg-primary text-white py-2 px-3">
        <h5 class="modal-title fs-15 fw-semibold mb-0">
          {{ editing() ? 'Alterar Fornecedor' : 'Novo Fornecedor' }}
        </h5>
        <button type="button" class="btn-close btn-close-white" aria-label="Fechar" (click)="modal.dismiss()"></button>
      </div>

      <form [formGroup]="form" (ngSubmit)="save(modal)" novalidate>
        <div class="modal-body">
          <div class="row g-3">
            <div class="col-md-7">
              <label class="form-label fw-medium">Razão Social *</label>
              <input
                type="text"
                class="form-control"
                formControlName="razaoSocial"
                [class.is-invalid]="form.controls.razaoSocial.invalid && form.controls.razaoSocial.touched"
              />
              <div class="invalid-feedback">Informe a razão social.</div>
            </div>

            <div class="col-md-5">
              <label class="form-label fw-medium">Nome Fantasia *</label>
              <input
                type="text"
                class="form-control"
                formControlName="nomeFantasia"
                [class.is-invalid]="form.controls.nomeFantasia.invalid && form.controls.nomeFantasia.touched"
              />
              <div class="invalid-feedback">Informe o nome fantasia.</div>
            </div>

            @if (!editing()) {
              <div class="col-md-5">
                <label class="form-label fw-medium">CNPJ *</label>
                <input
                  type="text"
                  class="form-control"
                  maxlength="18"
                  placeholder="00.000.000/0000-00"
                  appCpfCnpjMask="cnpj"
                  formControlName="cnpj"
                  [class.is-invalid]="form.controls.cnpj.invalid && form.controls.cnpj.touched"
                />
                <div class="invalid-feedback">Informe um CNPJ válido (14 dígitos).</div>
              </div>
            }

            <div [class]="editing() ? 'col-md-6' : 'col-md-7'">
              <label class="form-label fw-medium">E-mail *</label>
              <input
                type="email"
                class="form-control"
                formControlName="email"
                [class.is-invalid]="form.controls.email.invalid && form.controls.email.touched"
              />
              <div class="invalid-feedback">Informe um e-mail válido.</div>
            </div>

            <div class="col-md-4">
              <label class="form-label fw-medium">Telefone</label>
              <input type="text" class="form-control" placeholder="(65) 3613-0000" formControlName="telefone" />
            </div>

            <div class="col-md-4">
              <label class="form-label fw-medium">Celular</label>
              <input type="text" class="form-control" placeholder="(65) 99999-0000" formControlName="celular" />
            </div>

            <div class="col-md-4">
              <label class="form-label fw-medium">Pessoa de Contato</label>
              <input type="text" class="form-control" formControlName="contato" />
            </div>

            <div class="col-md-8">
              <label class="form-label fw-medium">Endereço *</label>
              <input
                type="text"
                class="form-control"
                formControlName="endereco"
                [class.is-invalid]="form.controls.endereco.invalid && form.controls.endereco.touched"
              />
              <div class="invalid-feedback">Informe o endereço.</div>
            </div>

            <div class="col-md-4">
              <label class="form-label fw-medium">Bairro *</label>
              <input
                type="text"
                class="form-control"
                formControlName="bairro"
                [class.is-invalid]="form.controls.bairro.invalid && form.controls.bairro.touched"
              />
              <div class="invalid-feedback">Informe o bairro.</div>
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
export class FornecedoresComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly service = inject(CatalogoService);
  private readonly modalService = inject(NgbModal);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toastService = inject(ToastService);

  private readonly formModal = viewChild<TemplateRef<unknown>>('formModal');

  protected readonly fornecedores = signal<readonly FornecedorItem[]>([]);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);
  protected readonly editing = signal<FornecedorItem | null>(null);

  protected readonly columns: readonly DataTableColumn<FornecedorItem>[] = [
    { key: 'cnpj', label: 'CNPJ', width: '175px', formatter: (r) => formatCnpj(r.cnpj) },
    { key: 'razaoSocial', label: 'Razão Social' },
    { key: 'nomeFantasia', label: 'Nome Fantasia' },
    { key: 'email', label: 'E-mail' },
    { key: 'bairro', label: 'Bairro', width: '150px' },
  ];

  protected readonly actions: readonly DataTableAction<FornecedorItem>[] = [
    { id: 'edit', label: 'Editar', icon: 'ri-edit-line', variant: 'primary', permission: 'catalogo:UPDATE' },
    { id: 'delete', label: 'Excluir', icon: 'ri-delete-bin-line', variant: 'danger', permission: 'catalogo:DELETE' },
  ];

  protected readonly form = this.fb.group({
    razaoSocial: ['', [Validators.required]],
    nomeFantasia: ['', [Validators.required]],
    cnpj: ['', [Validators.required, cnpjValidator]],
    email: ['', [Validators.required, Validators.email]],
    telefone: [''],
    celular: [''],
    contato: [''],
    endereco: ['', [Validators.required]],
    bairro: ['', [Validators.required]],
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.problem.set(null);
    this.service
      .listFornecedores()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (list) => this.fornecedores.set(list),
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected openModal(item?: FornecedorItem): void {
    this.editing.set(item ?? null);
    if (item) {
      this.form.controls.cnpj.clearValidators();
    } else {
      this.form.controls.cnpj.setValidators([Validators.required, cnpjValidator]);
    }

    this.form.reset({
      razaoSocial: item?.razaoSocial ?? '',
      nomeFantasia: item?.nomeFantasia ?? '',
      cnpj: item ? formatCnpj(item.cnpj) : '',
      email: item?.email ?? '',
      telefone: item?.telefone ?? '',
      celular: item?.celular ?? '',
      contato: item?.contato ?? '',
      endereco: item?.endereco ?? '',
      bairro: item?.bairro ?? '',
    });
    this.form.controls.cnpj.updateValueAndValidity();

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
    const val = this.form.getRawValue();
    const current = this.editing();

    const base = {
      razaoSocial: val.razaoSocial.trim(),
      nomeFantasia: val.nomeFantasia.trim(),
      email: val.email.trim(),
      telefone: val.telefone.trim() || null,
      celular: val.celular.trim() || null,
      contato: val.contato.trim() || null,
      endereco: val.endereco.trim(),
      bairro: val.bairro.trim(),
    };

    const req$ = current
      ? this.service.updateFornecedor(current.id, { ...base, version: current.version })
      : this.service.createFornecedor({ ...base, cnpj: val.cnpj });

    req$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.toastService.success(
          current ? 'Fornecedor atualizado com sucesso.' : 'Fornecedor cadastrado com sucesso.',
        );
        modal.close();
        this.load();
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse) {
          this.problem.set(parseHttpError(err));
        }
      },
    });
  }

  protected onAction(event: DataTableActionEvent<FornecedorItem>): void {
    if (event.actionId === 'edit') {
      this.openModal(event.row);
    } else if (event.actionId === 'delete') {
      void this.remove(event.row);
    }
  }

  private async remove(item: FornecedorItem): Promise<void> {
    if (!(await this.confirmDialog.confirmDelete(`o fornecedor "${item.nomeFantasia}"`))) {
      return;
    }
    this.service.deleteFornecedor(item.id, item.version).subscribe({
      next: () => {
        this.toastService.success('Fornecedor removido.');
        this.load();
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse) {
          this.problem.set(parseHttpError(err));
        }
      },
    });
  }
}
