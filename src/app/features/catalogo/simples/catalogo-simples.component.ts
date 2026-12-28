import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  effect,
  inject,
  input,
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
import { SimpleCatalogoData } from '../catalogo.model';
import { CatalogoService, SimpleCatalogoEndpoint } from '../catalogo.service';

@Component({
  selector: 'app-catalogo-simples',
  standalone: true,
  imports: [ReactiveFormsModule, PageHeaderComponent, ProblemAlertComponent, DataTableComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      [title]="title()"
      [subtitle]="subtitle()"
      [breadcrumbs]="[{ label: 'Catálogos Auxiliares' }, { label: title() }]"
      [showNewButton]="true"
      [newLabel]="'Novo ' + singular()"
      newPermission="catalogo:CREATE"
      (newClick)="openModal()"
    >
      <button type="button" class="btn btn-light border btn-sm" (click)="load()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar
      </button>
    </app-page-header>

    <app-problem-alert [problem]="problem()" (dismissed)="problem.set(null)" (reloadRequested)="load()" />

    <app-data-table
      [data]="items()"
      [columns]="columns"
      [actions]="actions"
      [loading]="loading()"
      [searchPlaceholder]="'Buscar ' + title().toLowerCase() + '...'"
      [emptyTitle]="'Nenhum ' + singular().toLowerCase() + ' cadastrado'"
      (actionClick)="onAction($event)"
    />

    <ng-template #formModal let-modal>
      <div class="modal-header bg-primary text-white py-2 px-3">
        <h5 class="modal-title fs-15 fw-semibold mb-0">
          {{ editing() ? 'Alterar ' + singular() : 'Novo ' + singular() }}
        </h5>
        <button type="button" class="btn-close btn-close-white" aria-label="Fechar" (click)="modal.dismiss()"></button>
      </div>

      <form [formGroup]="form" (ngSubmit)="save(modal)" novalidate>
        <div class="modal-body">
          <label class="form-label fw-medium">Descrição *</label>
          <input
            type="text"
            class="form-control"
            formControlName="descricao"
            [class.is-invalid]="form.controls.descricao.invalid && form.controls.descricao.touched"
          />
          <div class="invalid-feedback">Informe a descrição.</div>
        </div>

        <div class="modal-footer py-2 px-3">
          <button type="button" class="btn btn-light border btn-sm" (click)="modal.dismiss()">Cancelar</button>
          <button type="submit" class="btn btn-primary btn-sm" [disabled]="saving()">Salvar</button>
        </div>
      </form>
    </ng-template>
  `,
})
export class CatalogoSimplesComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly service = inject(CatalogoService);
  private readonly modalService = inject(NgbModal);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toastService = inject(ToastService);

  private readonly formModal = viewChild<TemplateRef<unknown>>('formModal');

  readonly endpoint = input.required<SimpleCatalogoEndpoint>();
  readonly title = input.required<string>();
  readonly singular = input.required<string>();
  readonly subtitle = input<string | null>(null);

  protected readonly items = signal<readonly SimpleCatalogoData[]>([]);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);
  protected readonly editing = signal<SimpleCatalogoData | null>(null);

  protected readonly columns: readonly DataTableColumn<SimpleCatalogoData>[] = [
    { key: 'id', label: 'Código', width: '90px' },
    { key: 'descricao', label: 'Descrição' },
    { key: 'version', label: 'Versão', align: 'center', width: '90px', formatter: (r) => `v${r.version}` },
  ];

  protected readonly actions: readonly DataTableAction<SimpleCatalogoData>[] = [
    { id: 'edit', label: 'Editar', icon: 'ri-edit-line', variant: 'primary', permission: 'catalogo:UPDATE' },
    { id: 'delete', label: 'Excluir', icon: 'ri-delete-bin-line', variant: 'danger', permission: 'catalogo:DELETE' },
  ];

  protected readonly form = this.fb.group({
    descricao: ['', [Validators.required]],
  });

  constructor() {
    effect(() => {
      this.endpoint();
      this.load();
    });
  }

  protected load(): void {
    this.loading.set(true);
    this.problem.set(null);
    this.service
      .listSimple(this.endpoint())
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

  protected openModal(item?: SimpleCatalogoData): void {
    this.editing.set(item ?? null);
    this.form.reset({ descricao: item?.descricao ?? '' });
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
    const descricao = this.form.controls.descricao.value.trim();
    const current = this.editing();
    const ep = this.endpoint();

    const req$ = current
      ? this.service.updateSimple(ep, current.id, descricao, current.version)
      : this.service.createSimple(ep, descricao);

    req$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.toastService.success(
          current ? `${this.singular()} atualizado.` : `${this.singular()} cadastrado.`,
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

  protected onAction(event: DataTableActionEvent<SimpleCatalogoData>): void {
    if (event.actionId === 'edit') {
      this.openModal(event.row);
    } else if (event.actionId === 'delete') {
      void this.remove(event.row);
    }
  }

  private async remove(item: SimpleCatalogoData): Promise<void> {
    if (!(await this.confirmDialog.confirmDelete(`"${item.descricao}"`))) {
      return;
    }
    this.service.deleteSimple(this.endpoint(), item.id, item.version).subscribe({
      next: () => {
        this.toastService.success(`${this.singular()} removido.`);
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
