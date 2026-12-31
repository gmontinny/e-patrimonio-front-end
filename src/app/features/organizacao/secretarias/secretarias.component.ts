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
import { SecretariaItem } from '../organizacao.model';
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
      subtitle="Cadastro de secretarias e órgãos da estrutura administrativa"
      [breadcrumbs]="[{ label: 'Organização Pública' }, { label: 'Secretarias' }]"
      [showNewButton]="true"
      newLabel="Nova Secretaria"
      newPermission="catalogo:CREATE"
      (newClick)="openModal()"
    >
      <button type="button" class="btn btn-light border btn-sm" (click)="load()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar
      </button>
    </app-page-header>

    <app-problem-alert [problem]="problem()" (dismissed)="problem.set(null)" (reloadRequested)="load()" />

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
    />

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
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);
  protected readonly editing = signal<SecretariaItem | null>(null);

  protected readonly columns = signal<readonly DataTableColumn<SecretariaItem>[]>([]);

  protected readonly actions: readonly DataTableAction<SecretariaItem>[] = [
    { id: 'edit', label: 'Editar', icon: 'ri-edit-line', variant: 'primary', permission: 'catalogo:UPDATE' },
    { id: 'delete', label: 'Excluir', icon: 'ri-delete-bin-line', variant: 'danger', permission: 'catalogo:DELETE' },
  ];

  protected readonly form = this.fb.group({
    sigla: ['', [Validators.maxLength(20)]],
    descricao: ['', [Validators.required]],
  });

  ngOnInit(): void {
    this.columns.set([
      { key: 'id', label: 'Código', width: '90px' },
      { key: 'sigla', label: 'Sigla', width: '120px', align: 'center', template: this.siglaTpl() },
      { key: 'descricao', label: 'Descrição' },
      { key: 'version', label: 'Versão', align: 'center', width: '90px', formatter: (r) => `v${r.version}` },
    ]);
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.problem.set(null);
    this.service
      .listSecretarias()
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

  protected openModal(item?: SecretariaItem): void {
    this.editing.set(item ?? null);
    this.form.reset({
      sigla: item?.sigla ?? '',
      descricao: item?.descricao ?? '',
    });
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
    const { sigla, descricao } = this.form.getRawValue();
    const current = this.editing();

    const req$ = current
      ? this.service.updateSecretaria(current.id, descricao.trim(), current.version, sigla)
      : this.service.createSecretaria(descricao.trim(), sigla);

    req$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.toastService.success(current ? 'Secretaria atualizada.' : 'Secretaria cadastrada.');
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
