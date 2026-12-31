import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Observable, finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  ParsedProblemDetail,
  parseBlobHttpError,
} from '../../core/http/problem-detail.model';
import { ToastService } from '../../core/services/toast.service';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { ProblemAlertComponent } from '../../shared/components/problem-alert/problem-alert.component';
import { SITUACOES_FUNDIARIAS, TIPOS_IMOVEL } from '../imoveis/imovel.model';
import { InventarioService } from '../inventario/inventario.service';
import {
  EnteItem,
  LocalItem,
  SecretariaItem,
  SetorItem,
  UnidadeGestoraItem,
} from '../organizacao/organizacao.model';
import { OrganizacaoService } from '../organizacao/organizacao.service';
import { MODALIDADES_BAIXA } from '../patrimonio/patrimonio.model';
import {
  FormatoRelatorio,
  RelatorioFileResult,
} from './relatorio.model';
import { RelatorioService } from './relatorio.service';

export type RelatorioCatalogId =
  | 'patrimonio-analitico'
  | 'patrimonio-sintetico'
  | 'patrimonio-simplificado'
  | 'imoveis-analitico'
  | 'transferencias-analitico'
  | 'transferencias-sintetico'
  | 'baixas-analitico'
  | 'baixas-sintetico'
  | 'depreciacao-pcasp'
  | 'inventario-conclusivo'
  | 'termo-responsabilidade'
  | 'termo-transferencia';

interface RelatorioCardDef {
  readonly id: RelatorioCatalogId;
  readonly category: 'Patrimônio' | 'Movimentações & Baixas' | 'Contábil & Fechamento' | 'Termos Individuais';
  readonly title: string;
  readonly description: string;
  readonly icon: string;
  readonly badge: string;
}

const RELATORIO_CARDS: readonly RelatorioCardDef[] = [
  {
    id: 'patrimonio-analitico',
    category: 'Patrimônio',
    title: 'Patrimônio Analítico',
    description: 'Relação completa (A4 Paisagem) com tombamento, material, modelo, local, situação e conta PCASP.',
    icon: 'ri-file-list-3-line',
    badge: 'A4 Paisagem',
  },
  {
    id: 'patrimonio-sintetico',
    category: 'Patrimônio',
    title: 'Patrimônio Sintético',
    description: 'Consolidação quantitativa e financeira agrupada por Secretaria e Setor.',
    icon: 'ri-bar-chart-grouped-line',
    badge: 'Consolidado',
  },
  {
    id: 'patrimonio-simplificado',
    category: 'Patrimônio',
    title: 'Patrimônio Simplificado',
    description: 'Listagem rápida de campo para conferência física por unidade ou local.',
    icon: 'ri-list-check-2',
    badge: 'Campo',
  },
  {
    id: 'imoveis-analitico',
    category: 'Patrimônio',
    title: 'Bens Imóveis Analítico',
    description: 'Relação fundiária oficial com matrícula, CAR, SIGEF, situação e área geodésica PostGIS.',
    icon: 'ri-building-4-line',
    badge: 'Imobiliário',
  },
  {
    id: 'transferencias-analitico',
    category: 'Movimentações & Baixas',
    title: 'Transferências Analítico',
    description: 'Histórico detalhado de movimentações entre locais físicos por período, bem ou local.',
    icon: 'ri-truck-line',
    badge: 'Detalhado',
  },
  {
    id: 'transferencias-sintetico',
    category: 'Movimentações & Baixas',
    title: 'Transferências Sintético',
    description: 'Resumo consolidado por local de destino e situação (Em Trânsito, Recebida, Recusada).',
    icon: 'ri-route-line',
    badge: 'Resumo',
  },
  {
    id: 'baixas-analitico',
    category: 'Movimentações & Baixas',
    title: 'Baixas Analítico',
    description: 'Relação oficial de bens baixados com processo administrativo, laudo/ata e valor contábil.',
    icon: 'ri-delete-bin-6-line',
    badge: 'Legal',
  },
  {
    id: 'baixas-sintetico',
    category: 'Movimentações & Baixas',
    title: 'Baixas Sintético',
    description: 'Consolidação de bens baixados por modalidade legal (Leilão, Doação, Sinistro, etc.).',
    icon: 'ri-pie-chart-2-line',
    badge: 'Por Modalidade',
  },
  {
    id: 'depreciacao-pcasp',
    category: 'Contábil & Fechamento',
    title: 'Depreciação por Conta PCASP',
    description: 'Demonstrativo NBC TSP 07 / MCASP / FIPLAN consolidando aquisição, depreciação e valor líquido.',
    icon: 'ri-line-chart-line',
    badge: 'NBC TSP 07',
  },
  {
    id: 'inventario-conclusivo',
    category: 'Contábil & Fechamento',
    title: 'Inventário Conclusivo',
    description: 'Relatório oficial de encerramento do inventário anual com indicadores e assinaturas da comissão.',
    icon: 'ri-clipboard-line',
    badge: 'Comissão',
  },
  {
    id: 'termo-responsabilidade',
    category: 'Termos Individuais',
    title: 'Termo de Responsabilidade',
    description: 'Termo individual conforme Decreto Estadual MT nº 194/2015 com dados do bem e guardião.',
    icon: 'ri-file-shield-2-line',
    badge: 'Decreto 194/2015',
  },
  {
    id: 'termo-transferencia',
    category: 'Termos Individuais',
    title: 'Termo de Transferência',
    description: 'Guia formal de movimentação com origem, destino, coordenadas e campos de assinatura.',
    icon: 'ri-exchange-funds-line',
    badge: 'Guia Oficial',
  },
];

@Component({
  selector: 'app-relatorios',
  standalone: true,
  imports: [ReactiveFormsModule, PageHeaderComponent, ProblemAlertComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      title="Central de Relatórios Oficiais"
      subtitle="Emissão de relatórios corporativos em PDF e Excel (XLSX) processados no servidor via JasperReports 7.x com identidade institucional do Governo de MT"
      [breadcrumbs]="[{ label: 'Controle & Relatórios' }, { label: 'Central de Relatórios' }]"
    >
      <button type="button" class="btn btn-light border btn-sm" (click)="loadCatalogs()" [disabled]="loadingCatalogs()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar Filtros
      </button>
    </app-page-header>

    <app-problem-alert [problem]="problem()" (dismissed)="problem.set(null)" />

    <div class="row g-3">
      <!-- Coluna Esquerda: Catálogo de Relatórios (Cards Xintra) -->
      <div class="col-xl-7">
        @for (group of groupedCards(); track group.category) {
          <div class="mb-3">
            <h2 class="fs-12 fw-bold text-uppercase text-muted mb-2 px-1">
              {{ group.category }}
            </h2>
            <div class="row g-2">
              @for (card of group.items; track card.id) {
                <div class="col-md-6">
                  <button
                    type="button"
                    class="card custom-card h-100 w-100 text-start mb-0 border transition-all"
                    [class.border-primary]="selectedId() === card.id"
                    [class.shadow-sm]="selectedId() === card.id"
                    [class.bg-primary-transparent]="selectedId() === card.id"
                    (click)="selectReport(card.id)"
                  >
                    <div class="card-body p-3">
                      <div class="d-flex align-items-start gap-2">
                        <span
                          class="avatar avatar-sm rounded flex-shrink-0"
                          [class.bg-primary]="selectedId() === card.id"
                          [class.text-white]="selectedId() === card.id"
                          [class.bg-primary-transparent]="selectedId() !== card.id"
                          [class.text-primary]="selectedId() !== card.id"
                        >
                          <i [class]="card.icon + ' fs-16'" aria-hidden="true"></i>
                        </span>
                        <div class="flex-grow-1 min-w-0">
                          <div class="d-flex justify-content-between align-items-center gap-1 mb-1">
                            <span class="fw-semibold fs-13 text-default text-truncate">
                              {{ card.title }}
                            </span>
                            <span class="badge bg-light text-dark border fs-10 flex-shrink-0">
                              {{ card.badge }}
                            </span>
                          </div>
                          <p class="fs-11 text-muted mb-0 lh-sm">{{ card.description }}</p>
                        </div>
                      </div>
                    </div>
                  </button>
                </div>
              }
            </div>
          </div>
        }
      </div>

      <!-- Coluna Direita: Parâmetros Dinâmicos & Emissão -->
      <div class="col-xl-5">
        <div class="card custom-card sticky-xl-top" style="top: 84px">
          <div class="card-header bg-primary text-white py-3">
            <div class="d-flex align-items-center gap-2">
              <i [class]="selectedCard().icon + ' fs-20'" aria-hidden="true"></i>
              <div>
                <h3 class="h6 mb-0 fw-semibold">{{ selectedCard().title }}</h3>
                <div class="fs-11 opacity-75">{{ selectedCard().category }} • JasperReports 7.x</div>
              </div>
            </div>
          </div>

          <form [formGroup]="form" (ngSubmit)="emitir('PDF', true)" novalidate>
            <div class="card-body">
              <p class="fs-12 text-muted mb-3">{{ selectedCard().description }}</p>

              <!-- Filtros: Patrimônio (Analítico / Sintético / Simplificado) -->
              @if (isPatrimonioReport()) {
                <div class="row g-3">
                  <div class="col-md-6">
                    <label class="form-label fs-12 fw-medium">Ente (para listar UGs)</label>
                    <select class="form-select form-select-sm" formControlName="enteId" (change)="onEnteChange()">
                      <option [ngValue]="null">Todos os entes</option>
                      @for (e of entes(); track e.id) {
                        <option [ngValue]="e.id">{{ e.nome }} ({{ e.uf }})</option>
                      }
                    </select>
                  </div>

                  <div class="col-md-6">
                    <label class="form-label fs-12 fw-medium">Unidade Gestora</label>
                    <select class="form-select form-select-sm" formControlName="unidadeGestoraId" (change)="onUgChange()">
                      <option [ngValue]="null">Todas as UGs</option>
                      @for (ug of unidades(); track ug.id) {
                        <option [ngValue]="ug.id">{{ ug.codigo }} — {{ ug.nome }}</option>
                      }
                    </select>
                  </div>

                  <div class="col-md-6">
                    <label class="form-label fs-12 fw-medium">Secretaria</label>
                    <select class="form-select form-select-sm" formControlName="secretariaId" (change)="onSecretariaChange()">
                      <option [ngValue]="null">Todas as secretarias</option>
                      @for (s of secretarias(); track s.id) {
                        <option [ngValue]="s.id">{{ s.sigla ? s.sigla + ' — ' + s.descricao : s.descricao }}</option>
                      }
                    </select>
                  </div>

                  <div class="col-md-6">
                    <label class="form-label fs-12 fw-medium">Setor</label>
                    <select class="form-select form-select-sm" formControlName="setorId" (change)="onSetorChange()">
                      <option [ngValue]="null">Todos os setores</option>
                      @for (st of setores(); track st.id) {
                        <option [ngValue]="st.id">{{ st.descricao }}</option>
                      }
                    </select>
                  </div>

                  <div class="col-12">
                    <label class="form-label fs-12 fw-medium">Local Físico</label>
                    <select class="form-select form-select-sm" formControlName="localId">
                      <option [ngValue]="null">Todos os locais</option>
                      @for (l of locais(); track l.id) {
                        <option [ngValue]="l.id">{{ l.descricao }}</option>
                      }
                    </select>
                  </div>

                  <div class="col-md-6">
                    <label class="form-label fs-12 fw-medium">Situação do Bem</label>
                    <select class="form-select form-select-sm" formControlName="situacao">
                      <option value="">Todas</option>
                      <option value="ATIVO">Ativo</option>
                      <option value="INATIVO">Inativo</option>
                      <option value="EM_MANUTENCAO">Em Manutenção</option>
                      <option value="OCIOSO">Ocioso</option>
                      <option value="BAIXADO">Baixado</option>
                    </select>
                  </div>

                  <div class="col-md-6">
                    <label class="form-label fs-12 fw-medium">Conta Contábil PCASP</label>
                    <input
                      type="text"
                      class="form-control form-control-sm"
                      placeholder="Ex.: 1.2.3.1.1.01.02"
                      formControlName="contaPcasp"
                    />
                  </div>
                </div>
              }

              <!-- Filtros: Imóveis Analítico -->
              @if (selectedId() === 'imoveis-analitico') {
                <div class="row g-3">
                  <div class="col-md-6">
                    <label class="form-label fs-12 fw-medium">Tipo de Imóvel</label>
                    <select class="form-select form-select-sm" formControlName="tipoImovel">
                      <option value="">Todos os tipos</option>
                      @for (t of tiposImovel; track t.value) {
                        <option [value]="t.value">{{ t.label }}</option>
                      }
                    </select>
                  </div>
                  <div class="col-md-6">
                    <label class="form-label fs-12 fw-medium">Situação Fundiária</label>
                    <select class="form-select form-select-sm" formControlName="situacaoFundiaria">
                      <option value="">Todas as situações</option>
                      @for (s of situacoesFundiarias; track s.value) {
                        <option [value]="s.value">{{ s.label }}</option>
                      }
                    </select>
                  </div>
                </div>
              }

              <!-- Filtros: Transferências -->
              @if (isTransferenciasReport()) {
                <div class="row g-3">
                  <div class="col-md-6">
                    <label class="form-label fs-12 fw-medium">Data Inicial</label>
                    <input type="date" class="form-control form-control-sm" formControlName="dataInicio" />
                  </div>

                  <div class="col-md-6">
                    <label class="form-label fs-12 fw-medium">Data Final</label>
                    <input type="date" class="form-control form-control-sm" formControlName="dataFim" />
                  </div>

                  <div class="col-md-6">
                    <label class="form-label fs-12 fw-medium">Nº Tombamento (Bem)</label>
                    <input
                      type="text"
                      class="form-control form-control-sm"
                      placeholder="Opcional"
                      formControlName="bemId"
                    />
                  </div>

                  <div class="col-md-6">
                    <label class="form-label fs-12 fw-medium">Local (Origem ou Destino)</label>
                    <select class="form-select form-select-sm" formControlName="localId">
                      <option [ngValue]="null">Todos os locais</option>
                      @for (l of locais(); track l.id) {
                        <option [ngValue]="l.id">{{ l.descricao }}</option>
                      }
                    </select>
                  </div>
                </div>
              }

              <!-- Filtros: Baixas -->
              @if (isBaixasReport()) {
                <div class="row g-3">
                  <div class="col-md-6">
                    <label class="form-label fs-12 fw-medium">Data Inicial</label>
                    <input type="date" class="form-control form-control-sm" formControlName="dataInicio" />
                  </div>

                  <div class="col-md-6">
                    <label class="form-label fs-12 fw-medium">Data Final</label>
                    <input type="date" class="form-control form-control-sm" formControlName="dataFim" />
                  </div>

                  <div class="col-12">
                    <label class="form-label fs-12 fw-medium">Modalidade Legal de Baixa</label>
                    <select class="form-select form-select-sm" formControlName="modalidade">
                      <option value="">Todas as modalidades</option>
                      @for (m of modalidades; track m.value) {
                        <option [value]="m.value">{{ m.label }}</option>
                      }
                    </select>
                  </div>
                </div>
              }

              <!-- Filtros: Depreciação PCASP -->
              @if (selectedId() === 'depreciacao-pcasp') {
                <div class="row g-3">
                  <div class="col-md-6">
                    <label class="form-label fs-12 fw-medium">Ente (para listar UGs)</label>
                    <select class="form-select form-select-sm" formControlName="enteId" (change)="onEnteChange()">
                      <option [ngValue]="null">Todos os entes</option>
                      @for (e of entes(); track e.id) {
                        <option [ngValue]="e.id">{{ e.nome }} ({{ e.uf }})</option>
                      }
                    </select>
                  </div>

                  <div class="col-md-6">
                    <label class="form-label fs-12 fw-medium">Unidade Gestora</label>
                    <select class="form-select form-select-sm" formControlName="unidadeGestoraId">
                      <option [ngValue]="null">Todas as UGs</option>
                      @for (ug of unidades(); track ug.id) {
                        <option [ngValue]="ug.id">{{ ug.codigo }} — {{ ug.nome }}</option>
                      }
                    </select>
                  </div>

                  <div class="col-12">
                    <label class="form-label fs-12 fw-medium">Competência de Referência (YYYY-MM)</label>
                    <input
                      type="month"
                      class="form-control form-control-sm"
                      formControlName="competencia"
                    />
                    <div class="form-text fs-11">
                      Deixe em branco para consolidar todas as competências apuradas.
                    </div>
                  </div>
                </div>
              }

              <!-- Filtros: Inventário Conclusivo -->
              @if (selectedId() === 'inventario-conclusivo') {
                <div class="row g-3">
                  <div class="col-12">
                    <label class="form-label fs-12 fw-medium">ID da Campanha de Inventário *</label>
                    <input
                      type="number"
                      min="1"
                      class="form-control form-control-sm"
                      placeholder="Ex.: 1"
                      formControlName="inventarioId"
                    />
                  </div>
                  @if (recentInventarioIds().length > 0) {
                    <div class="col-12">
                      <div class="fs-11 text-muted mb-1">Campanhas acessadas recentemente:</div>
                      <div class="d-flex flex-wrap gap-1">
                        @for (invId of recentInventarioIds(); track invId) {
                          <button
                            type="button"
                            class="btn btn-light border btn-sm py-0 px-2 fs-11"
                            (click)="form.controls.inventarioId.setValue(invId)"
                          >
                            Inventário #{{ invId }}
                          </button>
                        }
                      </div>
                    </div>
                  }
                </div>
              }

              <!-- Filtros: Termo de Responsabilidade -->
              @if (selectedId() === 'termo-responsabilidade') {
                <div class="row g-3">
                  <div class="col-12">
                    <label class="form-label fs-12 fw-medium">Nº Tombamento do Bem *</label>
                    <input
                      type="text"
                      class="form-control form-control-sm"
                      placeholder="Informe o código de tombamento do bem"
                      formControlName="bemId"
                    />
                  </div>
                </div>
              }

              <!-- Filtros: Termo de Transferência -->
              @if (selectedId() === 'termo-transferencia') {
                <div class="row g-3">
                  <div class="col-12">
                    <label class="form-label fs-12 fw-medium">ID da Transferência *</label>
                    <input
                      type="number"
                      min="1"
                      class="form-control form-control-sm"
                      placeholder="Ex.: 1"
                      formControlName="transferenciaId"
                    />
                  </div>
                </div>
              }

              <hr class="my-3" />

              <!-- Ações de Emissão -->
              <div class="d-grid gap-2">
                <button
                  type="submit"
                  class="btn btn-primary"
                  [disabled]="emitting()"
                >
                  @if (emitting() && activeAction() === 'preview') {
                    <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
                    Gerando PDF no servidor...
                  } @else {
                    <i class="ri-eye-line me-1" aria-hidden="true"></i> Visualizar PDF Oficial
                  }
                </button>

                <div class="row g-2">
                  <div class="col-6 d-grid">
                    <button
                      type="button"
                      class="btn btn-outline-primary btn-sm"
                      [disabled]="emitting()"
                      (click)="emitir('PDF', false)"
                    >
                      @if (emitting() && activeAction() === 'pdf') {
                        <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                      } @else {
                        <i class="ri-file-pdf-2-line me-1" aria-hidden="true"></i>
                      }
                      Baixar PDF
                    </button>
                  </div>
                  <div class="col-6 d-grid">
                    <button
                      type="button"
                      class="btn btn-success btn-sm"
                      [disabled]="emitting()"
                      (click)="emitir('XLSX', false)"
                    >
                      @if (emitting() && activeAction() === 'xlsx') {
                        <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                      } @else {
                        <i class="ri-file-excel-2-line me-1" aria-hidden="true"></i>
                      }
                      Baixar Excel (XLSX)
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  class="btn btn-light border btn-sm"
                  [disabled]="emitting()"
                  (click)="clearFilters()"
                >
                  <i class="ri-eraser-line me-1" aria-hidden="true"></i> Limpar Filtros
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  `,
})
export class RelatoriosComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly relatorioService = inject(RelatorioService);
  private readonly organizacaoService = inject(OrganizacaoService);
  private readonly inventarioService = inject(InventarioService);
  private readonly toastService = inject(ToastService);

  protected readonly modalidades = MODALIDADES_BAIXA;
  protected readonly tiposImovel = TIPOS_IMOVEL;
  protected readonly situacoesFundiarias = SITUACOES_FUNDIARIAS;
  protected readonly selectedId = signal<RelatorioCatalogId>('patrimonio-analitico');
  protected readonly loadingCatalogs = signal(false);
  protected readonly emitting = signal(false);
  protected readonly activeAction = signal<'preview' | 'pdf' | 'xlsx' | null>(null);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);

  protected readonly entes = signal<readonly EnteItem[]>([]);
  protected readonly unidades = signal<readonly UnidadeGestoraItem[]>([]);
  protected readonly secretarias = signal<readonly SecretariaItem[]>([]);
  protected readonly setores = signal<readonly SetorItem[]>([]);
  protected readonly locais = signal<readonly LocalItem[]>([]);
  protected readonly recentInventarioIds = signal<readonly number[]>([]);

  protected readonly selectedCard = computed(
    () => RELATORIO_CARDS.find((c) => c.id === this.selectedId()) ?? RELATORIO_CARDS[0],
  );

  protected readonly groupedCards = computed(() => {
    const categories: RelatorioCardDef['category'][] = [
      'Patrimônio',
      'Movimentações & Baixas',
      'Contábil & Fechamento',
      'Termos Individuais',
    ];
    return categories.map((category) => ({
      category,
      items: RELATORIO_CARDS.filter((c) => c.category === category),
    }));
  });

  protected readonly isPatrimonioReport = computed(() =>
    this.selectedId().startsWith('patrimonio-'),
  );
  protected readonly isTransferenciasReport = computed(() =>
    this.selectedId().startsWith('transferencias-'),
  );
  protected readonly isBaixasReport = computed(() => this.selectedId().startsWith('baixas-'));

  protected readonly form = this.fb.group({
    enteId: this.fb.control<number | null>(null),
    unidadeGestoraId: this.fb.control<number | null>(null),
    secretariaId: this.fb.control<number | null>(null),
    setorId: this.fb.control<number | null>(null),
    localId: this.fb.control<number | null>(null),
    situacao: [''],
    contaPcasp: [''],
    dataInicio: [''],
    dataFim: [''],
    bemId: [''],
    modalidade: [''],
    competencia: [''],
    tipoImovel: [''],
    situacaoFundiaria: [''],
    inventarioId: this.fb.control<number | null>(null),
    transferenciaId: this.fb.control<number | null>(null),
  });

  ngOnInit(): void {
    this.recentInventarioIds.set(this.inventarioService.getRecentIds());
    this.loadCatalogs();
  }

  protected loadCatalogs(): void {
    this.loadingCatalogs.set(true);
    forkJoin({
      entes: this.organizacaoService
        .listEntes()
        .pipe(catchError(() => of([] as readonly EnteItem[]))),
      secretarias: this.organizacaoService
        .listSecretarias()
        .pipe(catchError(() => of([] as readonly SecretariaItem[]))),
      setores: this.organizacaoService
        .listSetores()
        .pipe(catchError(() => of([] as readonly SetorItem[]))),
      locais: this.organizacaoService
        .listLocais()
        .pipe(catchError(() => of([] as readonly LocalItem[]))),
    })
      .pipe(finalize(() => this.loadingCatalogs.set(false)))
      .subscribe((res) => {
        this.entes.set(res.entes);
        this.secretarias.set(res.secretarias);
        this.setores.set(res.setores);
        this.locais.set(res.locais);
        if (res.entes.length > 0 && !this.form.controls.enteId.value) {
          this.loadUnidades(res.entes[0].id);
        }
      });
  }

  protected selectReport(id: RelatorioCatalogId): void {
    this.selectedId.set(id);
    this.problem.set(null);
  }

  protected onEnteChange(): void {
    const enteId = this.form.controls.enteId.value;
    this.form.controls.unidadeGestoraId.setValue(null);
    this.form.controls.secretariaId.setValue(null);
    this.form.controls.setorId.setValue(null);
    this.form.controls.localId.setValue(null);
    if (enteId) {
      this.loadUnidades(enteId);
    } else {
      this.unidades.set([]);
    }
    this.loadSecretariasByUg(null);
  }

  protected onUgChange(): void {
    const ugId = this.form.controls.unidadeGestoraId.value;
    this.form.controls.secretariaId.setValue(null);
    this.form.controls.setorId.setValue(null);
    this.form.controls.localId.setValue(null);
    this.loadSecretariasByUg(ugId);
  }

  protected onSecretariaChange(): void {
    const secId = this.form.controls.secretariaId.value;
    this.form.controls.setorId.setValue(null);
    this.form.controls.localId.setValue(null);
    this.organizacaoService
      .listSetores(secId)
      .pipe(catchError(() => of([] as readonly SetorItem[])))
      .subscribe((list) => this.setores.set(list));
  }

  protected onSetorChange(): void {
    const setorId = this.form.controls.setorId.value;
    this.form.controls.localId.setValue(null);
    this.organizacaoService
      .listLocais(setorId)
      .pipe(catchError(() => of([] as readonly LocalItem[])))
      .subscribe((list) => this.locais.set(list));
  }

  private loadSecretariasByUg(ugId: number | null): void {
    this.organizacaoService
      .listSecretarias(ugId)
      .pipe(catchError(() => of([] as readonly SecretariaItem[])))
      .subscribe((list) => this.secretarias.set(list));
  }

  protected clearFilters(): void {
    this.problem.set(null);
    this.form.reset({
      enteId: null,
      unidadeGestoraId: null,
      secretariaId: null,
      setorId: null,
      localId: null,
      situacao: '',
      contaPcasp: '',
      dataInicio: '',
      dataFim: '',
      bemId: '',
      modalidade: '',
      competencia: '',
      tipoImovel: '',
      situacaoFundiaria: '',
      inventarioId: null,
      transferenciaId: null,
    });
  }

  protected emitir(formato: FormatoRelatorio, inlinePreview: boolean): void {
    const request$ = this.buildReportRequest(formato, !inlinePreview);
    if (!request$) {
      return;
    }

    this.problem.set(null);
    this.emitting.set(true);
    this.activeAction.set(inlinePreview ? 'preview' : formato === 'PDF' ? 'pdf' : 'xlsx');

    const title = this.selectedCard().title;

    request$
      .pipe(
        finalize(() => {
          this.emitting.set(false);
          this.activeAction.set(null);
        }),
      )
      .subscribe({
        next: (file) => {
          this.relatorioService.presentFile(file, title, inlinePreview);
          if (!inlinePreview) {
            this.toastService.success(`Arquivo ${file.filename} gerado com sucesso.`);
          }
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            void parseBlobHttpError(err).then((parsed) => this.problem.set(parsed));
          }
        },
      });
  }

  private buildReportRequest(
    formato: FormatoRelatorio,
    download: boolean,
  ): Observable<RelatorioFileResult> | null {
    const v = this.form.getRawValue();
    const id = this.selectedId();

    switch (id) {
      case 'patrimonio-analitico':
      case 'patrimonio-sintetico':
      case 'patrimonio-simplificado': {
        const tipo = id.replace('patrimonio-', '') as 'analitico' | 'sintetico' | 'simplificado';
        return this.relatorioService.emitirPatrimonio(
          tipo,
          {
            unidadeGestoraId: v.unidadeGestoraId,
            secretariaId: v.secretariaId,
            setorId: v.setorId,
            localId: v.localId,
            situacao: v.situacao || null,
            contaPcasp: v.contaPcasp.trim() || null,
          },
          formato,
          download,
        );
      }

      case 'imoveis-analitico':
        return this.relatorioService.emitirImoveisAnalitico(
          {
            tipoImovel: v.tipoImovel || null,
            situacaoFundiaria: v.situacaoFundiaria || null,
          },
          formato,
          download,
        );

      case 'transferencias-analitico':
      case 'transferencias-sintetico': {
        const tipo = id.replace('transferencias-', '') as 'analitico' | 'sintetico';
        return this.relatorioService.emitirTransferencias(
          tipo,
          {
            dataInicio: v.dataInicio || null,
            dataFim: v.dataFim || null,
            bemId: v.bemId.trim() || null,
            localId: v.localId,
          },
          formato,
          download,
        );
      }

      case 'baixas-analitico':
      case 'baixas-sintetico': {
        const tipo = id.replace('baixas-', '') as 'analitico' | 'sintetico';
        return this.relatorioService.emitirBaixas(
          tipo,
          {
            dataInicio: v.dataInicio || null,
            dataFim: v.dataFim || null,
            modalidade: v.modalidade || null,
          },
          formato,
          download,
        );
      }

      case 'depreciacao-pcasp':
        return this.relatorioService.emitirDepreciacaoPcasp(
          {
            unidadeGestoraId: v.unidadeGestoraId,
            competencia: v.competencia || null,
          },
          formato,
          download,
        );

      case 'inventario-conclusivo':
        if (!v.inventarioId || v.inventarioId < 1) {
          this.toastService.warning('Informe o ID da campanha de inventário.');
          return null;
        }
        return this.relatorioService.emitirInventarioConclusivo(
          v.inventarioId,
          formato,
          download,
        );

      case 'termo-responsabilidade':
        if (!v.bemId.trim()) {
          this.toastService.warning('Informe o número de tombamento do bem.');
          return null;
        }
        return this.relatorioService.emitirTermoResponsabilidade(
          v.bemId.trim(),
          formato,
          download,
        );

      case 'termo-transferencia':
        if (!v.transferenciaId || v.transferenciaId < 1) {
          this.toastService.warning('Informe o ID da transferência.');
          return null;
        }
        return this.relatorioService.emitirTermoTransferencia(
          v.transferenciaId,
          formato,
          download,
        );
    }
  }

  private loadUnidades(enteId: number): void {
    this.organizacaoService
      .listUnidadesGestoras(enteId)
      .pipe(catchError(() => of([] as readonly UnidadeGestoraItem[])))
      .subscribe((list) => this.unidades.set(list));
  }
}
