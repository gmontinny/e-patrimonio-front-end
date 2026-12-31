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
import { NonNullableFormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgbModal, NgbPagination } from '@ng-bootstrap/ng-bootstrap';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ParsedProblemDetail, parseBlobHttpError, parseHttpError } from '../../core/http/problem-detail.model';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { ToastService } from '../../core/services/toast.service';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { ProblemAlertComponent } from '../../shared/components/problem-alert/problem-alert.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { UppercaseDirective } from '../../shared/directives/uppercase.directive';
import { EnteItem, UnidadeGestoraItem } from '../organizacao/organizacao.model';
import { OrganizacaoService } from '../organizacao/organizacao.service';
import { MinutaResultadoItem } from '../inteligencia/inteligencia.model';
import { InteligenciaService } from '../inteligencia/inteligencia.service';
import { BemItem } from '../patrimonio/patrimonio.model';
import { PatrimonioService } from '../patrimonio/patrimonio.service';
import { FormatoRelatorio } from '../relatorios/relatorio.model';
import { RelatorioService } from '../relatorios/relatorio.service';
import {
  InventarioConferenciaItem,
  InventarioItem,
  RESULTADOS_CONFERENCIA,
  ResultadoConferencia,
} from './inventario.model';
import { InventarioService } from './inventario.service';

@Component({
  selector: 'app-inventario',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    NgbPagination,
    PageHeaderComponent,
    ProblemAlertComponent,
    StatusBadgeComponent,
    HasPermissionDirective,
    UppercaseDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      title="Inventário Físico-Financeiro Anual"
      subtitle="Campanhas por Unidade Gestora, conferência in loco por tombamento/leitor de código de barras e conciliação de divergências"
      [breadcrumbs]="[{ label: 'Gestão Patrimonial' }, { label: 'Inventário Anual' }]"
      [showNewButton]="true"
      newLabel="Nova Campanha"
      newPermission="patrimonio:CREATE"
      (newClick)="openCreateModal()"
    >
      <button
        *appHasPermission="'relatorios:READ'"
        type="button"
        class="btn btn-outline-primary btn-sm"
        (click)="emitirRelatorioConclusivo('PDF', true)"
        [disabled]="!inventario() || emittingReport()"
      >
        @if (emittingReport()) {
          <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
        } @else {
          <i class="ri-file-pdf-2-line me-1" aria-hidden="true"></i>
        }
        Relatório Conclusivo (PDF)
      </button>
      <button
        *appHasPermission="'relatorios:READ'"
        type="button"
        class="btn btn-success btn-sm"
        (click)="emitirRelatorioConclusivo('XLSX', false)"
        [disabled]="!inventario() || emittingReport()"
      >
        <i class="ri-file-excel-2-line me-1" aria-hidden="true"></i> Conclusivo (XLSX)
      </button>
      <button
        *appHasPermission="'inteligencia:CREATE'"
        type="button"
        class="btn btn-primary btn-sm"
        (click)="gerarAtaIa()"
        [disabled]="!inventario() || generatingAta()"
      >
        @if (generatingAta()) {
          <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
          Gerando Ata...
        } @else {
          <i class="ri-sparkling-2-line me-1" aria-hidden="true"></i> Rascunho de Ata (IA)
        }
      </button>
    </app-page-header>

    <app-problem-alert
      [problem]="problem()"
      (dismissed)="problem.set(null)"
      (reloadRequested)="reloadCurrent()"
    />

    <!-- Catálogo Paginado de Campanhas de Inventário (Fase 16 Back-End) -->
    <div class="card custom-card mb-3 no-print">
      <div class="card-header py-2 d-flex flex-wrap justify-content-between align-items-center gap-2">
        <span class="fw-semibold fs-13">
          <i class="ri-list-ordered text-primary me-1" aria-hidden="true"></i>
          Campanhas de Inventário ({{ totalCampanhas() }})
        </span>
        <div class="d-flex flex-wrap align-items-center gap-2">
          <select
            class="form-select form-select-sm"
            style="width: auto; max-width: 220px"
            aria-label="Filtrar campanhas por UG"
            [value]="filterUgId() ?? ''"
            (change)="onFilterUg($event)"
          >
            <option value="">Todas as UGs</option>
            @for (ug of unidades(); track ug.id) {
              <option [value]="ug.id">{{ ug.codigo }} — {{ ug.nome }}</option>
            }
          </select>
          <input
            type="number"
            min="2000"
            max="2100"
            class="form-control form-control-sm"
            style="width: 110px"
            placeholder="Exercício"
            [value]="filterExercicio() ?? ''"
            (change)="onFilterExercicio($event)"
          />
          <div class="input-group input-group-sm" style="width: 155px">
            <input
              type="number"
              min="1"
              class="form-control"
              placeholder="ID direto..."
              [value]="searchIdInput()"
              (input)="searchIdInput.set($any($event.target).value)"
              (keydown.enter)="openById()"
            />
            <button type="button" class="btn btn-primary" (click)="openById()" [disabled]="loading()" title="Carregar por ID">
              <i class="ri-search-line" aria-hidden="true"></i>
            </button>
          </div>
          <button
            type="button"
            class="btn btn-light border btn-sm"
            (click)="loadCampanhas()"
            [disabled]="loadingCampanhas()"
            title="Atualizar campanhas"
          >
            <i class="ri-refresh-line" aria-hidden="true"></i>
          </button>
        </div>
      </div>

      <div class="table-responsive">
        <table class="table table-sm table-hover align-middle mb-0 fs-13">
          <thead class="table-light">
            <tr>
              <th>ID</th>
              <th>Exercício</th>
              <th>Portaria</th>
              <th>Unidade Gestora</th>
              <th>Início</th>
              <th class="text-center">Situação</th>
              <th class="text-end">Ação</th>
            </tr>
          </thead>
          <tbody>
            @for (c of campanhas(); track c.id) {
              <tr
                style="cursor: pointer"
                [class.table-primary]="inventario()?.id === c.id"
                (click)="loadInventario(c.id)"
              >
                <td class="fw-semibold">#{{ c.id }}</td>
                <td>{{ c.exercicio }}</td>
                <td>{{ c.numeroPortaria }}</td>
                <td>UG #{{ c.unidadeGestoraId }}</td>
                <td>{{ c.dataInicio || '—' }}</td>
                <td class="text-center">
                  <app-status-badge [status]="c.situacao" />
                </td>
                <td class="text-end">
                  <button
                    type="button"
                    class="btn btn-sm py-0 px-2"
                    [class.btn-primary]="inventario()?.id === c.id"
                    [class.btn-outline-primary]="inventario()?.id !== c.id"
                    (click)="$event.stopPropagation(); loadInventario(c.id)"
                  >
                    {{ inventario()?.id === c.id ? 'Selecionado' : 'Abrir' }}
                  </button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7" class="text-center py-3 text-muted fs-12">
                  Nenhuma campanha de inventário encontrada para os filtros aplicados.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (totalCampanhas() > campanhasPageSize) {
        <div class="card-footer bg-white d-flex justify-content-between align-items-center py-2">
          <small class="text-muted">Total: {{ totalCampanhas() }} campanha(s)</small>
          <ngb-pagination
            class="mb-0"
            size="sm"
            [collectionSize]="totalCampanhas()"
            [page]="campanhasPage()"
            [pageSize]="campanhasPageSize"
            [maxSize]="5"
            (pageChange)="onCampanhasPageChange($event)"
          />
        </div>
      }
    </div>

    @if (!inventario()) {
      <div class="card custom-card">
        <div class="card-body text-center py-5 text-muted">
          <i class="ri-clipboard-line fs-32 d-block mb-2 text-primary" aria-hidden="true"></i>
          <h2 class="h6 fw-semibold text-default mb-1">Nenhuma campanha selecionada</h2>
          <p class="fs-13 mb-3">
            Crie uma nova campanha de inventário anual ou informe o ID de uma campanha existente acima.
          </p>
          <button
            *appHasPermission="'patrimonio:CREATE'"
            type="button"
            class="btn btn-primary btn-sm"
            (click)="openCreateModal()"
          >
            <i class="ri-add-line me-1" aria-hidden="true"></i> Criar Primeira Campanha
          </button>
        </div>
      </div>
    } @else if (inventario(); as inv) {
      <!-- Cabeçalho Oficial MT visível apenas na impressão -->
      <div class="d-none d-print-flex align-items-center gap-3 border-bottom pb-3 mb-3">
        <img
          src="assets/images/brand-logos/brasao-mt.png"
          alt="Brasão Governo de Mato Grosso"
          style="width: 56px; height: 56px"
        />
        <div>
          <div class="fw-bold fs-16">GOVERNO DO ESTADO DE MATO GROSSO</div>
          <div class="fs-13">Relatório de Conciliação de Inventário Patrimonial — Exercício {{ inv.exercicio }}</div>
        </div>
      </div>

      <!-- Painel da Campanha -->
      <div class="card custom-card mb-3">
        <div class="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div class="d-flex align-items-center gap-2">
            <span class="fw-bold fs-15">Inventário #{{ inv.id }} — Exercício {{ inv.exercicio }}</span>
            <app-status-badge [status]="inv.situacao" />
          </div>

          <div class="d-flex gap-2 no-print">
            @if (inv.situacao === 'ABERTO') {
              <button
                *appHasPermission="'patrimonio:UPDATE'"
                type="button"
                class="btn btn-success btn-sm"
                [disabled]="saving()"
                (click)="iniciarCampanha(inv)"
              >
                <i class="ri-play-line me-1" aria-hidden="true"></i> Iniciar Conferência
              </button>
            }
            @if (inv.situacao === 'EM_ANDAMENTO') {
              <button
                *appHasPermission="'patrimonio:UPDATE'"
                type="button"
                class="btn btn-danger btn-sm"
                [disabled]="saving()"
                (click)="encerrarCampanha(inv)"
              >
                <i class="ri-lock-line me-1" aria-hidden="true"></i> Encerrar Inventário
              </button>
            }
          </div>
        </div>

        <div class="card-body">
          <div class="row g-3 mb-3 fs-13">
            <div class="col-md-3">
              <div class="text-muted fs-12">Portaria</div>
              <div class="fw-semibold">{{ inv.numeroPortaria }}</div>
            </div>
            <div class="col-md-3">
              <div class="text-muted fs-12">Unidade Gestora</div>
              <div class="fw-medium">UG #{{ inv.unidadeGestoraId }}</div>
            </div>
            <div class="col-md-3">
              <div class="text-muted fs-12">Início / Encerramento</div>
              <div>{{ inv.dataInicio || '—' }} → {{ inv.dataEncerramento || 'Em aberto' }}</div>
            </div>
            <div class="col-md-3">
              <div class="text-muted fs-12">Progresso de Conferência</div>
              <div class="fw-bold text-primary">
                {{ itens().length }} / {{ totalBensAtivos() }} bens ({{ progressoPercent() }}%)
              </div>
            </div>
          </div>

          <div class="progress mb-3" style="height: 10px">
            <div
              class="progress-bar bg-success"
              role="progressbar"
              [style.width.%]="progressoPercent()"
              [attr.aria-valuenow]="progressoPercent()"
              aria-valuemin="0"
              aria-valuemax="100"
            ></div>
          </div>

          <!-- Resumo de Conciliação -->
          <div class="row g-2 text-center">
            <div class="col-6 col-md-3">
              <div class="p-2 rounded border bg-success-transparent">
                <div class="fs-18 fw-bold text-success">{{ stats().encontrados }}</div>
                <div class="fs-11 text-muted">Encontrados</div>
              </div>
            </div>
            <div class="col-6 col-md-3">
              <div class="p-2 rounded border bg-danger-transparent">
                <div class="fs-18 fw-bold text-danger">{{ stats().naoLocalizados }}</div>
                <div class="fs-11 text-muted">Não Localizados</div>
              </div>
            </div>
            <div class="col-6 col-md-3">
              <div class="p-2 rounded border bg-warning-transparent">
                <div class="fs-18 fw-bold text-dark">{{ stats().outroSetor }}</div>
                <div class="fs-11 text-muted">Outro Setor</div>
              </div>
            </div>
            <div class="col-6 col-md-3">
              <div class="p-2 rounded border bg-light">
                <div class="fs-18 fw-bold text-primary">{{ stats().semTombamento }}</div>
                <div class="fs-11 text-muted">Sem Tombamento</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Lançamento Ágil in loco (apenas EM_ANDAMENTO) -->
      @if (inv.situacao === 'EM_ANDAMENTO') {
        <div *appHasPermission="'patrimonio:UPDATE'" class="card custom-card mb-3 no-print">
          <div class="card-header bg-light py-2 fw-semibold fs-13">
            <i class="ri-barcode-line text-primary me-1" aria-hidden="true"></i>
            Conferência Rápida in loco (Leitor de Código de Barras / Tombamento)
          </div>
          <form [formGroup]="itemForm" (ngSubmit)="registrarConferencia()" novalidate>
            <div class="card-body">
              <div class="row g-3 align-items-end">
                <div class="col-md-4">
                  <label class="form-label fs-13 fw-medium">Nº Patrimônio (Tombamento) *</label>
                  <input
                    type="text"
                    class="form-control"
                    list="bens-datalist"
                    placeholder="Bipe ou digite o tombamento..."
                    appUppercase
                    formControlName="bemId"
                    [class.is-invalid]="itemForm.controls.bemId.invalid && itemForm.controls.bemId.touched"
                  />
                  <datalist id="bens-datalist">
                    @for (b of bens(); track b.id) {
                      <option [value]="b.id">{{ b.id }} {{ b.serial ? '(' + b.serial + ')' : '' }}</option>
                    }
                  </datalist>
                </div>

                <div class="col-md-3">
                  <label class="form-label fs-13 fw-medium">Resultado *</label>
                  <select class="form-select" formControlName="resultado">
                    @for (res of resultados; track res.value) {
                      <option [value]="res.value">{{ res.label }}</option>
                    }
                  </select>
                </div>

                <div class="col-md-3">
                  <label class="form-label fs-13 fw-medium">Observação</label>
                  <input
                    type="text"
                    class="form-control"
                    placeholder="Ex.: Sala 102, etiqueta avariada..."
                    formControlName="observacao"
                  />
                </div>

                <div class="col-md-2 d-grid">
                  <button type="submit" class="btn btn-primary" [disabled]="saving()">
                    <i class="ri-check-double-line me-1" aria-hidden="true"></i> Conferir
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      }

      <!-- Lista de Itens Conferidos + Filtro de Divergências -->
      <div class="card custom-card mb-0">
        <div class="card-header d-flex flex-wrap justify-content-between align-items-center gap-2 py-2">
          <span class="fw-semibold fs-13">Itens Conferidos ({{ filteredItens().length }})</span>
          <div class="btn-group btn-group-sm no-print" role="group">
            <button
              type="button"
              class="btn"
              [class.btn-primary]="!onlyDivergences()"
              [class.btn-outline-primary]="onlyDivergences()"
              (click)="onlyDivergences.set(false)"
            >
              Todos ({{ itens().length }})
            </button>
            <button
              type="button"
              class="btn"
              [class.btn-warning]="onlyDivergences()"
              [class.btn-outline-warning]="!onlyDivergences()"
              (click)="onlyDivergences.set(true)"
            >
              Apenas Divergências ({{ stats().divergencias }})
            </button>
          </div>
        </div>

        <div class="table-responsive">
          <table class="table table-sm table-hover align-middle mb-0">
            <thead class="table-light">
              <tr>
                <th>#</th>
                <th>Tombamento (Bem)</th>
                <th class="text-center">Resultado</th>
                <th>Observação</th>
              </tr>
            </thead>
            <tbody>
              @for (item of filteredItens(); track item.id) {
                <tr>
                  <td class="text-muted">{{ item.id }}</td>
                  <td class="fw-semibold">{{ item.bemId }}</td>
                  <td class="text-center">
                    <app-status-badge [status]="item.resultado" />
                  </td>
                  <td class="text-muted">{{ item.observacao || '—' }}</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="4" class="text-center py-4 text-muted">
                    Nenhum item conferido para o filtro selecionado.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }

    <!-- Modal Criar Campanha de Inventário -->
    <ng-template #createModal let-modal>
      <div class="modal-header bg-primary text-white py-2 px-3">
        <h5 class="modal-title fs-15 fw-semibold mb-0">Nova Campanha de Inventário Anual</h5>
        <button type="button" class="btn-close btn-close-white" aria-label="Fechar" (click)="modal.dismiss()"></button>
      </div>

      <form [formGroup]="createForm" (ngSubmit)="createCampanha(modal)" novalidate>
        <div class="modal-body">
          <div class="row g-3">
            <div class="col-md-6">
              <label class="form-label fw-medium">Ente Público</label>
              <select class="form-select" (change)="onEnteFilterChange($event)">
                <option value="">Selecione um Ente...</option>
                @for (e of entes(); track e.id) {
                  <option [value]="e.id">{{ e.uf }} — {{ e.nome }}</option>
                }
              </select>
            </div>

            <div class="col-md-6">
              <label class="form-label fw-medium">Unidade Gestora (UG) *</label>
              @if (unidades().length > 0) {
                <select class="form-select" formControlName="unidadeGestoraId">
                  <option [ngValue]="null">Selecione a UG...</option>
                  @for (ug of unidades(); track ug.id) {
                    <option [ngValue]="ug.id">{{ ug.codigo }} — {{ ug.nome }}</option>
                  }
                </select>
              } @else {
                <input
                  type="number"
                  min="1"
                  class="form-control"
                  placeholder="Informe o ID da UG"
                  formControlName="unidadeGestoraId"
                />
              }
            </div>

            <div class="col-md-4">
              <label class="form-label fw-medium">Exercício (Ano) *</label>
              <input type="number" min="2000" max="2100" class="form-control" formControlName="exercicio" />
            </div>

            <div class="col-md-4">
              <label class="form-label fw-medium">Nº da Portaria *</label>
              <input
                type="text"
                class="form-control"
                placeholder="Ex.: PORT-001/2026"
                appUppercase
                formControlName="numeroPortaria"
              />
            </div>

            <div class="col-md-4">
              <label class="form-label fw-medium">Data de Início *</label>
              <input type="date" class="form-control" formControlName="dataInicio" />
            </div>
          </div>
        </div>

        <div class="modal-footer py-2 px-3">
          <button type="button" class="btn btn-light border btn-sm" (click)="modal.dismiss()">Cancelar</button>
          <button type="submit" class="btn btn-primary btn-sm" [disabled]="saving()">Criar Campanha</button>
        </div>
      </form>
    </ng-template>

    <!-- Modal Rascunho de Ata de Inventário (IA — Revisão Humana Obrigatória) -->
    <ng-template #ataModal let-modal>
      <div class="modal-header bg-primary text-white py-2 px-3">
        <h5 class="modal-title fs-15 fw-semibold mb-0">
          <i class="ri-sparkling-2-line me-1" aria-hidden="true"></i>
          {{ activeAta()?.titulo || 'Rascunho de Ata de Inventário (IA)' }}
        </h5>
        <button type="button" class="btn-close btn-close-white" aria-label="Fechar" (click)="modal.dismiss()"></button>
      </div>
      <div class="modal-body">
        <div class="alert alert-warning py-2 px-3 fs-12 mb-3">
          <i class="ri-user-follow-line me-1" aria-hidden="true"></i>
          <strong>Revisão humana obrigatória:</strong>
          {{ activeAta()?.avisoGovernanca || 'Revise e edite o rascunho antes de incluir no processo oficial de inventário.' }}
        </div>
        <textarea
          rows="14"
          class="form-control font-monospace fs-12"
          [ngModel]="editableAta()"
          (ngModelChange)="editableAta.set($event)"
        ></textarea>
      </div>
      <div class="modal-footer py-2 px-3">
        <button type="button" class="btn btn-outline-primary btn-sm" (click)="copyAta()">
          <i class="ri-file-copy-line me-1" aria-hidden="true"></i> Copiar Ata
        </button>
        <button type="button" class="btn btn-light border btn-sm" (click)="modal.close()">Fechar</button>
      </div>
    </ng-template>
  `,
})
export class InventarioComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly inventarioService = inject(InventarioService);
  private readonly organizacaoService = inject(OrganizacaoService);
  private readonly patrimonioService = inject(PatrimonioService);
  private readonly relatorioService = inject(RelatorioService);
  private readonly inteligenciaService = inject(InteligenciaService);
  private readonly modalService = inject(NgbModal);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toastService = inject(ToastService);

  private readonly createModal = viewChild<TemplateRef<unknown>>('createModal');
  private readonly ataModal = viewChild<TemplateRef<unknown>>('ataModal');

  protected readonly resultados = RESULTADOS_CONFERENCIA;
  protected readonly inventario = signal<InventarioItem | null>(null);
  protected readonly itens = signal<readonly InventarioConferenciaItem[]>([]);
  protected readonly bens = signal<readonly BemItem[]>([]);
  protected readonly entes = signal<readonly EnteItem[]>([]);
  protected readonly unidades = signal<readonly UnidadeGestoraItem[]>([]);
  protected readonly campanhas = signal<readonly InventarioItem[]>([]);
  protected readonly totalCampanhas = signal(0);
  protected readonly campanhasPage = signal(1);
  protected readonly campanhasPageSize = 5;
  protected readonly filterUgId = signal<number | null>(null);
  protected readonly filterExercicio = signal<number | null>(null);
  protected readonly loadingCampanhas = signal(false);
  protected readonly recentIds = signal<readonly number[]>([]);

  protected readonly searchIdInput = signal('');
  protected readonly onlyDivergences = signal(false);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly emittingReport = signal(false);
  protected readonly generatingAta = signal(false);
  protected readonly activeAta = signal<MinutaResultadoItem | null>(null);
  protected readonly editableAta = signal('');
  protected readonly problem = signal<ParsedProblemDetail | null>(null);

  protected readonly totalBensAtivos = computed(
    () => this.bens().filter((b) => !b.statusBaixa).length,
  );

  protected readonly progressoPercent = computed(() => {
    const total = this.totalBensAtivos();
    if (total === 0) return this.itens().length > 0 ? 100 : 0;
    return Math.min(100, Math.round((this.itens().length / total) * 100));
  });

  protected readonly stats = computed(() => {
    const list = this.itens();
    const encontrados = list.filter((i) => i.resultado === 'ENCONTRADO').length;
    const naoLocalizados = list.filter((i) => i.resultado === 'NAO_LOCALIZADO').length;
    const outroSetor = list.filter((i) => i.resultado === 'OUTRO_SETOR').length;
    const semTombamento = list.filter((i) => i.resultado === 'SEM_TOMBAMENTO').length;
    return {
      encontrados,
      naoLocalizados,
      outroSetor,
      semTombamento,
      divergencias: naoLocalizados + outroSetor + semTombamento,
    };
  });

  protected readonly filteredItens = computed(() => {
    const list = this.itens();
    return this.onlyDivergences() ? list.filter((i) => i.resultado !== 'ENCONTRADO') : list;
  });

  protected readonly createForm = this.fb.group({
    unidadeGestoraId: this.fb.control<number | null>(null, [Validators.required, Validators.min(1)]),
    exercicio: [new Date().getFullYear(), [Validators.required]],
    numeroPortaria: ['', [Validators.required]],
    dataInicio: [new Date().toISOString().slice(0, 10), [Validators.required]],
  });

  protected readonly itemForm = this.fb.group({
    bemId: ['', [Validators.required]],
    resultado: this.fb.control<ResultadoConferencia>('ENCONTRADO', [Validators.required]),
    observacao: [''],
  });

  ngOnInit(): void {
    this.recentIds.set(this.inventarioService.getRecentIds());

    forkJoin({
      bens: this.patrimonioService.listBens().pipe(catchError(() => of([] as readonly BemItem[]))),
      entes: this.organizacaoService.listEntes().pipe(catchError(() => of([] as readonly EnteItem[]))),
    }).subscribe(({ bens, entes }) => {
      this.bens.set(bens);
      this.entes.set(entes);
      if (entes.length > 0) {
        this.loadUnidades(entes[0].id);
      }
    });

    const firstRecent = this.recentIds()[0];
    if (firstRecent) {
      this.loadInventario(firstRecent);
    }
    this.loadCampanhas();
  }

  protected loadCampanhas(): void {
    this.loadingCampanhas.set(true);
    this.inventarioService
      .listarPaged({
        unidadeGestoraId: this.filterUgId(),
        exercicio: this.filterExercicio(),
        page: Math.max(0, this.campanhasPage() - 1),
        size: this.campanhasPageSize,
      })
      .pipe(finalize(() => this.loadingCampanhas.set(false)))
      .subscribe({
        next: (res) => {
          this.campanhas.set(res.items);
          this.totalCampanhas.set(res.page.totalElements);
          if (!this.inventario() && res.items.length > 0) {
            this.loadInventario(res.items[0].id);
          }
        },
        error: () => {
          this.campanhas.set([]);
          this.totalCampanhas.set(0);
        },
      });
  }

  protected onFilterUg(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.filterUgId.set(val ? Number(val) : null);
    this.campanhasPage.set(1);
    this.loadCampanhas();
  }

  protected onFilterExercicio(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    const parsed = Number.parseInt(val, 10);
    this.filterExercicio.set(Number.isFinite(parsed) ? parsed : null);
    this.campanhasPage.set(1);
    this.loadCampanhas();
  }

  protected onCampanhasPageChange(nextPage: number): void {
    this.campanhasPage.set(nextPage);
    this.loadCampanhas();
  }

  protected openById(): void {
    const id = Number.parseInt(String(this.searchIdInput()), 10);
    if (Number.isFinite(id) && id > 0) {
      this.loadInventario(id);
    }
  }

  protected reloadCurrent(): void {
    const current = this.inventario();
    if (current) {
      this.loadInventario(current.id);
    }
  }

  protected loadInventario(id: number): void {
    this.loading.set(true);
    this.problem.set(null);

    forkJoin({
      inv: this.inventarioService.buscar(id),
      itens: this.inventarioService.listarItens(id).pipe(catchError(() => of([] as readonly InventarioConferenciaItem[]))),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ inv, itens }) => {
          this.inventario.set(inv);
          this.itens.set(itens);
          this.recentIds.set(this.inventarioService.getRecentIds());
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected openCreateModal(): void {
    this.createForm.reset({
      unidadeGestoraId: this.unidades()[0]?.id ?? null,
      exercicio: new Date().getFullYear(),
      numeroPortaria: '',
      dataInicio: new Date().toISOString().slice(0, 10),
    });
    const tpl = this.createModal();
    if (tpl) {
      this.modalService.open(tpl, { size: 'lg', centered: true });
    }
  }

  protected onEnteFilterChange(event: Event): void {
    const enteId = Number((event.target as HTMLSelectElement).value);
    if (enteId > 0) {
      this.loadUnidades(enteId);
    }
  }

  protected createCampanha(modal: { close: () => void }): void {
    if (this.createForm.invalid) {
      this.createForm.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const val = this.createForm.getRawValue();
    this.inventarioService
      .criar({
        unidadeGestoraId: Number(val.unidadeGestoraId),
        exercicio: Number(val.exercicio),
        numeroPortaria: val.numeroPortaria.trim(),
        dataInicio: val.dataInicio,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: ({ id }) => {
          this.toastService.success('Campanha de inventário criada com sucesso.');
          this.recentIds.set(this.inventarioService.getRecentIds());
          modal.close();
          if (id) {
            this.loadInventario(id);
          }
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected async iniciarCampanha(inv: InventarioItem): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Iniciar Conferência de Inventário',
      text: `Deseja iniciar a campanha #${inv.id} (Portaria ${inv.numeroPortaria}) para conferência in loco?`,
      confirmButtonText: 'Sim, iniciar',
    });
    if (!ok) return;

    this.saving.set(true);
    this.inventarioService
      .iniciar(inv.id, inv.version)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (updated) => {
          this.inventario.set(updated);
          this.toastService.success('Inventário iniciado (EM ANDAMENTO).');
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected async encerrarCampanha(inv: InventarioItem): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Encerrar Campanha de Inventário',
      text: `Deseja encerrar definitivamente o Inventário #${inv.id}? Após o encerramento não será possível lançar novos itens.`,
      confirmButtonText: 'Sim, encerrar inventário',
      danger: true,
    });
    if (!ok) return;

    this.saving.set(true);
    this.inventarioService
      .encerrar(inv.id, {
        dataEncerramento: new Date().toISOString().slice(0, 10),
        version: inv.version,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (updated) => {
          this.inventario.set(updated);
          this.toastService.success('Inventário encerrado com sucesso.');
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected registrarConferencia(): void {
    const inv = this.inventario();
    if (!inv || this.itemForm.invalid) {
      this.itemForm.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const val = this.itemForm.getRawValue();
    this.inventarioService
      .registrarItem(inv.id, {
        bemId: val.bemId.trim(),
        resultado: val.resultado,
        observacao: val.observacao.trim() || null,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.toastService.success(`Bem ${val.bemId.trim()} conferido (${val.resultado}).`);
          this.itemForm.reset({ bemId: '', resultado: 'ENCONTRADO', observacao: '' });
          this.loadInventario(inv.id);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected emitirRelatorioConclusivo(formato: FormatoRelatorio, inlinePreview: boolean): void {
    const inv = this.inventario();
    if (!inv) {
      return;
    }
    this.emittingReport.set(true);
    this.problem.set(null);
    this.relatorioService
      .emitirInventarioConclusivo(inv.id, formato, !inlinePreview)
      .pipe(finalize(() => this.emittingReport.set(false)))
      .subscribe({
        next: (file) => {
          this.relatorioService.presentFile(
            file,
            `Relatório Conclusivo — Inventário #${inv.id} (${inv.exercicio})`,
            inlinePreview,
          );
          if (!inlinePreview) {
            this.toastService.success(`Relatório ${file.filename} gerado com sucesso.`);
          }
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            void parseBlobHttpError(err).then((parsed) => this.problem.set(parsed));
          }
        },
      });
  }

  protected gerarAtaIa(): void {
    const inv = this.inventario();
    if (!inv) return;

    this.generatingAta.set(true);
    this.problem.set(null);
    const st = this.stats();

    this.inteligenciaService
      .gerarMinuta({
        tipo: 'ATA_INVENTARIO',
        referenciaId: String(inv.id),
        observacoes: `Exercício ${inv.exercicio}, Portaria ${inv.numeroPortaria}. Encontrados: ${st.encontrados}, Não localizados: ${st.naoLocalizados}, Divergências: ${st.divergencias}.`,
      })
      .pipe(finalize(() => this.generatingAta.set(false)))
      .subscribe({
        next: (res) => {
          this.activeAta.set(res);
          this.editableAta.set(res.conteudoMarkdown);
          const tpl = this.ataModal();
          if (tpl) {
            this.modalService.open(tpl, { size: 'lg', centered: true, scrollable: true });
          }
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected copyAta(): void {
    void navigator.clipboard?.writeText(this.editableAta()).then(() => {
      this.toastService.success('Ata de inventário copiada para a área de transferência.');
    });
  }

  private loadUnidades(enteId: number): void {
    this.organizacaoService
      .listUnidadesGestoras(enteId)
      .pipe(catchError(() => of([] as readonly UnidadeGestoraItem[])))
      .subscribe((list) => this.unidades.set(list));
  }
}
