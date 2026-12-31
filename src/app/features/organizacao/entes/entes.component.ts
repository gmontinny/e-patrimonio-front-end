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
import { Observable, finalize } from 'rxjs';
import { ParsedProblemDetail, parseHttpError } from '../../../core/http/problem-detail.model';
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
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { cnpjValidator, formatCnpj } from '../../../shared/validators/br.validators';
import { BRAZIL_UFS, EnteItem, EsferaAdministrativa } from '../organizacao.model';
import { OrganizacaoService } from '../organizacao.service';

@Component({
  selector: 'app-entes',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    ProblemAlertComponent,
    DataTableComponent,
    CpfCnpjMaskDirective,
    HasPermissionDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      title="Entes Públicos (Multi-UF)"
      subtitle="Estados, municípios e órgãos federais habilitados para gestão patrimonial e prestação de contas"
      [breadcrumbs]="[{ label: 'Organização Pública' }, { label: 'Entes' }]"
      [showNewButton]="true"
      newLabel="Novo Ente"
      newPermission="patrimonio:CREATE"
      (newClick)="openModal()"
    >
      <div *appHasPermission="'patrimonio:CREATE'" class="input-group input-group-sm" style="width: auto">
        <select
          class="form-select form-select-sm"
          style="width: auto"
          aria-label="UF para importação SICONFI/IBGE"
          [value]="importUf()"
          (change)="importUf.set($any($event.target).value)"
        >
          <option value="MT">MT</option>
          <option value="ALL">Todas UFs</option>
          @for (uf of ufs; track uf) {
            @if (uf !== 'MT') {
              <option [value]="uf">{{ uf }}</option>
            }
          }
        </select>
        <button
          type="button"
          class="btn btn-success btn-sm text-nowrap"
          [disabled]="importing()"
          (click)="importarSiconfi()"
        >
          @if (importing()) {
            <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
            Importando...
          } @else {
            <i class="ri-download-cloud-2-line me-1" aria-hidden="true"></i> Importar SICONFI/IBGE
          }
        </button>
      </div>
      <button type="button" class="btn btn-light border btn-sm" (click)="load()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar
      </button>
    </app-page-header>

    <app-problem-alert [problem]="problem()" (dismissed)="problem.set(null)" (reloadRequested)="load()" />

    <app-data-table
      [data]="entes()"
      [columns]="columns"
      [actions]="actions"
      [loading]="loading()"
      searchPlaceholder="Buscar por nome, UF, IBGE ou CNPJ..."
      emptyTitle="Nenhum ente cadastrado"
      (actionClick)="onAction($event)"
    />

    <ng-template #enteModal let-modal>
      <div class="modal-header bg-primary text-white py-2 px-3">
        <h5 class="modal-title fs-15 fw-semibold mb-0">
          {{ editing() ? 'Alterar Ente Público' : 'Novo Ente Público' }}
        </h5>
        <button type="button" class="btn-close btn-close-white" aria-label="Fechar" (click)="modal.dismiss()"></button>
      </div>

      <form [formGroup]="form" (ngSubmit)="save(modal)" novalidate>
        <div class="modal-body">
          <div class="row g-3">
            <div class="col-md-8">
              <label class="form-label fw-medium">Nome do Ente *</label>
              <input
                type="text"
                class="form-control"
                placeholder="Ex.: Governo do Estado de Mato Grosso"
                formControlName="nome"
                [class.is-invalid]="form.controls.nome.invalid && form.controls.nome.touched"
              />
              <div class="invalid-feedback">Informe o nome do ente público.</div>
            </div>

            <div class="col-md-4">
              <label class="form-label fw-medium">UF *</label>
              <select class="form-select" formControlName="uf">
                @for (uf of ufs; track uf) {
                  <option [value]="uf">{{ uf }}</option>
                }
              </select>
            </div>

            <div class="col-md-4">
              <label class="form-label fw-medium">Esfera *</label>
              <select class="form-select" formControlName="esfera">
                <option value="ESTADUAL">ESTADUAL</option>
                <option value="MUNICIPAL">MUNICIPAL</option>
                <option value="FEDERAL">FEDERAL</option>
              </select>
            </div>

            <div class="col-md-4">
              <label class="form-label fw-medium">Código IBGE *</label>
              <input
                type="text"
                class="form-control"
                placeholder="Ex.: 5103403"
                formControlName="codigoIbge"
                [class.is-invalid]="form.controls.codigoIbge.invalid && form.controls.codigoIbge.touched"
              />
              <div class="invalid-feedback">Informe o código IBGE.</div>
            </div>

            <div class="col-md-4">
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
export class EntesComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly service = inject(OrganizacaoService);
  private readonly modalService = inject(NgbModal);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);

  private readonly enteModal = viewChild<TemplateRef<unknown>>('enteModal');

  protected readonly ufs = BRAZIL_UFS;
  protected readonly entes = signal<readonly EnteItem[]>([]);
  protected readonly editing = signal<EnteItem | null>(null);
  protected readonly importUf = signal('MT');
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly importing = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);

  protected readonly columns: readonly DataTableColumn<EnteItem>[] = [
    { key: 'id', label: 'Código', width: '85px' },
    { key: 'nome', label: 'Nome do Ente' },
    { key: 'uf', label: 'UF', align: 'center', width: '70px' },
    { key: 'esfera', label: 'Esfera', width: '120px' },
    { key: 'codigoIbge', label: 'IBGE', width: '110px' },
    { key: 'cnpj', label: 'CNPJ', width: '170px', formatter: (r) => formatCnpj(r.cnpj) },
  ];

  protected readonly actions: readonly DataTableAction<EnteItem>[] = [
    {
      id: 'ugs',
      label: 'Ver Unidades Gestoras',
      icon: 'ri-building-4-line',
      variant: 'primary',
      permission: 'patrimonio:READ',
    },
    {
      id: 'edit',
      label: 'Editar Ente',
      icon: 'ri-edit-line',
      variant: 'secondary',
      permission: 'patrimonio:UPDATE',
    },
  ];

  protected readonly form = this.fb.group({
    nome: ['', [Validators.required]],
    uf: ['MT', [Validators.required]],
    esfera: this.fb.control<EsferaAdministrativa>('ESTADUAL', [Validators.required]),
    codigoIbge: ['', [Validators.required]],
    cnpj: ['', [Validators.required, cnpjValidator]],
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.problem.set(null);
    this.service
      .listEntes()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (list) => this.entes.set(list),
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected openModal(item?: EnteItem): void {
    this.editing.set(item ?? null);
    this.form.reset({
      nome: item?.nome ?? '',
      uf: item?.uf ?? 'MT',
      esfera: item?.esfera ?? 'ESTADUAL',
      codigoIbge: item?.codigoIbge ?? '',
      cnpj: item?.cnpj ? formatCnpj(item.cnpj) : '',
    });
    const tpl = this.enteModal();
    if (tpl) {
      this.modalService.open(tpl, { size: 'lg', centered: true });
    }
  }

  protected importarSiconfi(): void {
    this.importing.set(true);
    this.problem.set(null);
    this.service
      .importarEntes(this.importUf())
      .pipe(finalize(() => this.importing.set(false)))
      .subscribe({
        next: (res) => {
          this.toastService.success(
            `SICONFI/IBGE (${res.uf}): ${res.importados} ente(s) importado(s), ${res.ignoradosJaExistentes} já existente(s) de ${res.totalConsultados} consultado(s).`,
          );
          this.load();
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected save(modal: { close: () => void }): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const val = this.form.getRawValue();
    const current = this.editing();
    const basePayload = {
      nome: val.nome.trim(),
      uf: val.uf,
      esfera: val.esfera,
      codigoIbge: val.codigoIbge.trim(),
      cnpj: val.cnpj,
    };

    const req$: Observable<unknown> = current
      ? this.service.updateEnte(current.id, { ...basePayload, version: current.version })
      : this.service.createEnte(basePayload);

    req$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.toastService.success(
          current ? 'Ente público atualizado com sucesso.' : 'Ente público cadastrado com sucesso.',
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

  protected onAction(event: DataTableActionEvent<EnteItem>): void {
    if (event.actionId === 'ugs') {
      void this.router.navigate(['/organizacao/unidades-gestoras'], {
        queryParams: { enteId: event.row.id },
      });
    } else if (event.actionId === 'edit') {
      this.openModal(event.row);
    }
  }
}
