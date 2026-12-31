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
import { ActivatedRoute, RouterLink } from '@angular/router';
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
import { LookupFieldComponent } from '../../../shared/components/lookup/lookup-field.component';
import { LookupOption } from '../../../shared/components/lookup/lookup.model';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { ProblemAlertComponent } from '../../../shared/components/problem-alert/problem-alert.component';
import { UppercaseDirective } from '../../../shared/directives/uppercase.directive';
import { EnteItem, UnidadeGestoraItem } from '../organizacao.model';
import { OrganizacaoService } from '../organizacao.service';

@Component({
  selector: 'app-unidades-gestoras',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    PageHeaderComponent,
    ProblemAlertComponent,
    DataTableComponent,
    LookupFieldComponent,
    UppercaseDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      title="Unidades Gestoras (UGs)"
      subtitle="Unidades orçamentárias e gestoras vinculadas ao Ente selecionado"
      [breadcrumbs]="[{ label: 'Organização Pública' }, { label: 'Unidades Gestoras' }]"
      [showNewButton]="Boolean(selectedEnte())"
      newLabel="Nova UG"
      newPermission="patrimonio:CREATE"
      (newClick)="openModal()"
    >
      <button type="button" class="btn btn-light border btn-sm" (click)="loadEntes()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar
      </button>
    </app-page-header>

    <app-problem-alert [problem]="problem()" (dismissed)="problem.set(null)" (reloadRequested)="loadEntes()" />

    @if (!loading() && entes().length === 0) {
      <div class="alert alert-warning d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <span class="fs-13">
          <i class="ri-information-line me-1" aria-hidden="true"></i>
          Nenhum Ente Público cadastrado ainda. Cadastre ou importe entes (SICONFI/IBGE) antes de criar Unidades Gestoras.
        </span>
        <a routerLink="/organizacao/entes" class="btn btn-primary btn-sm">
          <i class="ri-government-line me-1" aria-hidden="true"></i> Ir para Entes (Multi-UF)
        </a>
      </div>
    }

    <div class="card custom-card mb-3">
      <div class="card-body py-3">
        <div class="row align-items-end g-3">
          <div class="col-md-6">
            <label class="form-label fs-12 fw-semibold text-muted mb-1">Ente Público</label>
            <app-lookup-field
              [options]="enteOptions()"
              modalTitle="Selecionar Ente Público"
              placeholder="Selecione um ente..."
              [clearable]="false"
              [formControl]="selectedEnteIdControl"
              (optionSelected)="onEnteSelected($event)"
            />
          </div>
          @if (selectedEnte(); as ente) {
            <div class="col-md-6 text-md-end">
              <span class="badge bg-primary me-1">{{ ente.uf }}</span>
              <span class="badge bg-light text-dark border me-1">{{ ente.esfera }}</span>
              <span class="fs-13 fw-medium">{{ ente.nome }}</span>
            </div>
          }
        </div>
      </div>
    </div>

    <app-data-table
      [data]="unidades()"
      [columns]="columns"
      [actions]="actions"
      [loading]="loading()"
      searchPlaceholder="Buscar por código ou nome da Unidade Gestora..."
      emptyTitle="Nenhuma Unidade Gestora encontrada"
      emptyDescription="Selecione um Ente ou cadastre uma nova Unidade Gestora."
      (actionClick)="onAction($event)"
    />

    <ng-template #ugModal let-modal>
      <div class="modal-header bg-primary text-white py-2 px-3">
        <h5 class="modal-title fs-15 fw-semibold mb-0">
          {{ editingUg() ? 'Alterar Unidade Gestora' : 'Nova Unidade Gestora' }} — {{ selectedEnte()?.nome }}
        </h5>
        <button type="button" class="btn-close btn-close-white" aria-label="Fechar" (click)="modal.dismiss()"></button>
      </div>

      <form [formGroup]="form" (ngSubmit)="save(modal)" novalidate>
        <div class="modal-body">
          <div class="row g-3">
            <div class="col-md-4">
              <label class="form-label fw-medium">Código da UG *</label>
              <input
                type="text"
                class="form-control"
                placeholder="Ex.: 010101"
                appUppercase
                formControlName="codigo"
                [class.is-invalid]="form.controls.codigo.invalid && form.controls.codigo.touched"
              />
              <div class="invalid-feedback">Informe o código da UG.</div>
            </div>

            <div class="col-md-8">
              <label class="form-label fw-medium">Nome da Unidade Gestora *</label>
              <input
                type="text"
                class="form-control"
                placeholder="Ex.: Secretaria de Estado de Planejamento e Gestão"
                formControlName="nome"
                [class.is-invalid]="form.controls.nome.invalid && form.controls.nome.touched"
              />
              <div class="invalid-feedback">Informe o nome da UG.</div>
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
export class UnidadesGestorasComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly service = inject(OrganizacaoService);
  private readonly route = inject(ActivatedRoute);
  private readonly modalService = inject(NgbModal);
  private readonly toastService = inject(ToastService);

  private readonly ugModal = viewChild<TemplateRef<unknown>>('ugModal');

  protected readonly Boolean = Boolean;
  protected readonly entes = signal<readonly EnteItem[]>([]);
  protected readonly selectedEnte = signal<EnteItem | null>(null);
  protected readonly editingUg = signal<UnidadeGestoraItem | null>(null);
  protected readonly unidades = signal<readonly UnidadeGestoraItem[]>([]);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);

  protected readonly selectedEnteIdControl = this.fb.control<number | null>(null);

  protected readonly actions: readonly DataTableAction<UnidadeGestoraItem>[] = [
    { id: 'edit', label: 'Editar UG', icon: 'ri-edit-line', variant: 'primary', permission: 'patrimonio:UPDATE' },
  ];

  protected readonly enteOptions = computed<readonly LookupOption<EnteItem>[]>(() =>
    this.entes().map((e) => ({
      id: e.id,
      code: `${e.uf}-${e.id}`,
      label: e.nome,
      subtitle: `${e.esfera} • IBGE ${e.codigoIbge}`,
      raw: e,
    })),
  );

  protected readonly columns: readonly DataTableColumn<UnidadeGestoraItem>[] = [
    { key: 'id', label: 'ID', width: '80px' },
    { key: 'codigo', label: 'Código UG', width: '140px' },
    { key: 'nome', label: 'Nome da Unidade Gestora' },
    { key: 'version', label: 'Versão', align: 'center', width: '90px', formatter: (r) => `v${r.version}` },
  ];

  protected readonly form = this.fb.group({
    codigo: ['', [Validators.required]],
    nome: ['', [Validators.required]],
  });

  ngOnInit(): void {
    this.loadEntes();
  }

  protected loadEntes(): void {
    this.loading.set(true);
    this.problem.set(null);

    this.service.listEntes().subscribe({
      next: (list) => {
        this.entes.set(list);
        const queryId = Number(this.route.snapshot.queryParamMap.get('enteId'));
        const chosen =
          this.selectedEnte() ??
          (Number.isFinite(queryId) && queryId > 0
            ? list.find((e) => e.id === queryId) ?? list[0] ?? null
            : list[0] ?? null);

        this.selectedEnte.set(chosen);
        this.selectedEnteIdControl.setValue(chosen?.id ?? null, { emitEvent: false });
        if (chosen) {
          this.loadUnidades(chosen.id);
        } else {
          this.unidades.set([]);
          this.loading.set(false);
        }
      },
      error: (err: unknown) => {
        this.loading.set(false);
        if (err instanceof HttpErrorResponse) {
          this.problem.set(parseHttpError(err));
        }
      },
    });
  }

  protected onEnteSelected(option: LookupOption<EnteItem> | null): void {
    const ente = option?.raw ?? null;
    this.selectedEnte.set(ente);
    this.selectedEnteIdControl.setValue(ente?.id ?? null, { emitEvent: false });
    if (ente) {
      this.loadUnidades(ente.id);
    } else {
      this.unidades.set([]);
    }
  }

  protected openModal(item?: UnidadeGestoraItem): void {
    this.editingUg.set(item ?? null);
    this.form.reset({
      codigo: item?.codigo ?? '',
      nome: item?.nome ?? '',
    });
    const tpl = this.ugModal();
    if (tpl) {
      this.modalService.open(tpl, { centered: true });
    }
  }

  protected onAction(event: DataTableActionEvent<UnidadeGestoraItem>): void {
    if (event.actionId === 'edit') {
      this.openModal(event.row);
    }
  }

  protected save(modal: { close: () => void }): void {
    const ente = this.selectedEnte();
    if (!ente || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const { codigo, nome } = this.form.getRawValue();
    const current = this.editingUg();
    const req$: Observable<unknown> = current
      ? this.service.updateUnidadeGestora(ente.id, current.id, {
          codigo: codigo.trim(),
          nome: nome.trim(),
          version: current.version,
        })
      : this.service.createUnidadeGestora(ente.id, {
          codigo: codigo.trim(),
          nome: nome.trim(),
        });

    req$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.toastService.success(
          current
            ? 'Unidade Gestora atualizada com sucesso.'
            : 'Unidade Gestora cadastrada com sucesso.',
        );
        modal.close();
        this.loadUnidades(ente.id);
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse) {
          this.problem.set(parseHttpError(err));
        }
      },
    });
  }

  private loadUnidades(enteId: number): void {
    this.loading.set(true);
    this.service
      .listUnidadesGestoras(enteId)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (list) => this.unidades.set(list),
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }
}
