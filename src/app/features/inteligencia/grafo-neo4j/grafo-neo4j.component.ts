import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import cytoscape, { Core } from 'cytoscape';
import { finalize } from 'rxjs';
import { ParsedProblemDetail, parseHttpError } from '../../../core/http/problem-detail.model';
import { ConfirmDialogService } from '../../../core/services/confirm-dialog.service';
import { ToastService } from '../../../core/services/toast.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { ProblemAlertComponent } from '../../../shared/components/problem-alert/problem-alert.component';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import {
  CicloTransferencia,
  GrafoNo,
  RedeBaixaFornecedor,
  SubgrafoResultadoItem,
} from '../inteligencia.model';
import { InteligenciaService } from '../inteligencia.service';

const NODE_COLORS: Readonly<Record<string, { bg: string; text: string; border: string }>> = {
  BEM: { bg: '#1b3281', text: '#ffffff', border: '#10205a' },
  LOCAL: { bg: '#008b47', text: '#ffffff', border: '#005e30' },
  SETOR: { bg: '#008b47', text: '#ffffff', border: '#005e30' },
  FORNECEDOR: { bg: '#f2c200', text: '#231f20', border: '#b38f00' },
  SERVIDOR: { bg: '#2a48a8', text: '#ffffff', border: '#1b3281' },
  GUARDIAO: { bg: '#2a48a8', text: '#ffffff', border: '#1b3281' },
  BAIXA: { bg: '#c62828', text: '#ffffff', border: '#8e1b1b' },
  TRANSFERENCIA: { bg: '#475569', text: '#ffffff', border: '#334155' },
  INVENTARIO: { bg: '#0f766e', text: '#ffffff', border: '#115e59' },
};

@Component({
  selector: 'app-grafo-neo4j',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    PageHeaderComponent,
    ProblemAlertComponent,
    HasPermissionDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .cy-canvas {
        width: 100%;
        height: 460px;
        border: 1px solid var(--default-border, #dee2e6);
        border-radius: 0.5rem;
        background: radial-gradient(circle at 1px 1px, rgba(27, 50, 129, 0.08) 1px, transparent 0);
        background-size: 20px 20px;
      }
    `,
  ],
  template: `
    <app-page-header
      title="Explorador Visual de Grafo de Vínculos (Neo4j)"
      subtitle="Análise interativa de redes Fornecedor × Bem × Servidor × Transferência × Baixa com detecção de ciclos suspeitos"
      [breadcrumbs]="[{ label: 'Inteligência Patrimonial' }, { label: 'Grafo Neo4j' }]"
    >
      <a routerLink="/inteligencia/radar" class="btn btn-outline-primary btn-sm">
        <i class="ri-radar-line me-1" aria-hidden="true"></i> Radar CGE
      </a>
      <button
        *appHasPermission="'inteligencia:CREATE'"
        type="button"
        class="btn btn-warning text-dark btn-sm"
        [disabled]="syncing() || !inteligenciaService.neo4jAtivo()"
        (click)="ressincronizar()"
      >
        @if (syncing()) {
          <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
          Sincronizando...
        } @else {
          <i class="ri-refresh-line me-1" aria-hidden="true"></i> Ressincronizar Neo4j
        }
      </button>
    </app-page-header>

    <app-problem-alert [problem]="problem()" (dismissed)="problem.set(null)" />

    @if (inteligenciaService.statusLoaded() && !inteligenciaService.neo4jAtivo()) {
      <div class="alert alert-warning d-flex align-items-center gap-2 fs-13 mb-3">
        <i class="ri-information-line fs-18" aria-hidden="true"></i>
        <span>
          O motor de grafos <strong>Neo4j</strong> está desabilitado neste ambiente (<code>NEO4J_ENABLED=false</code>).
          As demais funcionalidades do e-Patrimônio continuam operando normalmente.
        </span>
      </div>
    }

    <!-- Abas -->
    <ul class="nav nav-pills mb-3 gap-2">
      <li class="nav-item">
        <button
          type="button"
          class="nav-link py-2 px-3 fs-13"
          [class.active]="activeTab() === 'subgrafo'"
          (click)="activeTab.set('subgrafo')"
        >
          <i class="ri-share-line me-1" aria-hidden="true"></i> Subgrafo Interativo
        </button>
      </li>
      <li class="nav-item">
        <button
          type="button"
          class="nav-link py-2 px-3 fs-13"
          [class.active]="activeTab() === 'ciclos'"
          (click)="openCiclosTab()"
        >
          <i class="ri-repeat-2-line me-1" aria-hidden="true"></i> Ciclos de Transferência ({{ ciclos().length }})
        </button>
      </li>
      <li class="nav-item">
        <button
          type="button"
          class="nav-link py-2 px-3 fs-13"
          [class.active]="activeTab() === 'redes'"
          (click)="openRedesTab()"
        >
          <i class="ri-organization-chart me-1" aria-hidden="true"></i> Redes de Baixa ({{ redesBaixa().length }})
        </button>
      </li>
    </ul>

    @if (activeTab() === 'subgrafo') {
      <div class="card custom-card mb-3">
        <div class="card-body py-3">
          <div class="row g-2 align-items-end">
            <div class="col-md-5">
              <label class="form-label fs-12 fw-medium mb-1">Nº de Tombamento do Bem *</label>
              <input
                type="text"
                class="form-control form-control-sm"
                placeholder="Ex.: MT-2026-0001"
                [ngModel]="bemIdQuery()"
                (ngModelChange)="bemIdQuery.set($event)"
                (keydown.enter)="consultarSubgrafo()"
              />
            </div>
            <div class="col-md-3">
              <label class="form-label fs-12 fw-medium mb-1">Profundidade (Saltos)</label>
              <select
                class="form-select form-select-sm"
                [ngModel]="profundidade()"
                (ngModelChange)="profundidade.set(+$event)"
              >
                <option [ngValue]="1">1 salto (vínculos diretos)</option>
                <option [ngValue]="2">2 saltos (padrão)</option>
                <option [ngValue]="3">3 saltos (rede ampliada)</option>
              </select>
            </div>
            <div class="col-md-4 d-flex gap-2">
              <button
                type="button"
                class="btn btn-primary btn-sm"
                [disabled]="loadingGraph() || !bemIdQuery().trim()"
                (click)="consultarSubgrafo()"
              >
                @if (loadingGraph()) {
                  <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                } @else {
                  <i class="ri-search-line me-1" aria-hidden="true"></i> Explorar Subgrafo
                }
              </button>
              <button type="button" class="btn btn-light border btn-sm" (click)="fitGraph()" title="Ajustar zoom">
                <i class="ri-focus-3-line" aria-hidden="true"></i>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="row g-3">
        <div class="col-xl-8">
          <div class="card custom-card mb-0">
            <div class="card-header py-2 d-flex flex-wrap justify-content-between align-items-center gap-2">
              <span class="fw-semibold fs-13">
                Grafo de Relacionamentos
                @if (subgrafo(); as sg) {
                  — {{ sg.nos.length }} nó(s) • {{ sg.arestas.length }} aresta(s)
                }
              </span>
              <div class="d-flex flex-wrap gap-1 fs-10">
                <span class="badge" style="background: #1b3281">Bem</span>
                <span class="badge" style="background: #008b47">Local/Setor</span>
                <span class="badge text-dark" style="background: #f2c200">Fornecedor</span>
                <span class="badge" style="background: #2a48a8">Servidor</span>
                <span class="badge" style="background: #c62828">Baixa</span>
              </div>
            </div>
            <div class="card-body">
              <div #cyContainer class="cy-canvas"></div>
            </div>
          </div>
        </div>

        <div class="col-xl-4">
          <div class="card custom-card h-100 mb-0">
            <div class="card-header py-2 fw-semibold fs-13">
              <i class="ri-information-line text-primary me-1" aria-hidden="true"></i>
              Detalhes do Nó Selecionado
            </div>
            <div class="card-body">
              @if (selectedNode(); as node) {
                <div class="mb-2">
                  <span class="badge bg-primary me-1">{{ node.tipo }}</span>
                  <span class="font-monospace fs-12 text-muted">{{ node.id }}</span>
                </div>
                <h3 class="h6 fw-bold mb-3">{{ node.rotulo }}</h3>

                @if (nodeProps(node); as entries) {
                  @if (entries.length > 0) {
                    <dl class="row fs-12 mb-3">
                      @for (e of entries; track e.key) {
                        <dt class="col-5 text-muted text-truncate">{{ e.key }}</dt>
                        <dd class="col-7 mb-1 text-break">{{ e.value }}</dd>
                      }
                    </dl>
                  }
                }

                @if (node.tipo.toUpperCase() === 'BEM') {
                  <div class="d-grid gap-2">
                    <button
                      type="button"
                      class="btn btn-outline-primary btn-sm"
                      (click)="expandNode(node)"
                    >
                      <i class="ri-focus-2-line me-1" aria-hidden="true"></i> Expandir Subgrafo deste Bem
                    </button>
                    <a
                      [routerLink]="['/patrimonio/bens', extractBemId(node)]"
                      class="btn btn-primary btn-sm"
                    >
                      <i class="ri-folder-open-line me-1" aria-hidden="true"></i> Abrir Ficha do Bem
                    </a>
                  </div>
                }
              } @else {
                <div class="text-center text-muted py-5 fs-12">
                  <i class="ri-cursor-line fs-28 d-block mb-2" aria-hidden="true"></i>
                  Pesquise um tombamento e clique em qualquer nó do grafo para inspecionar seus vínculos e propriedades.
                </div>
              }
            </div>
          </div>
        </div>
      </div>
    } @else if (activeTab() === 'ciclos') {
      <div class="card custom-card mb-0">
        <div class="card-header py-2 d-flex justify-content-between align-items-center">
          <span class="fw-semibold fs-14">Ciclos de Transferência Detectados (A → B → A)</span>
          <button type="button" class="btn btn-light border btn-sm" (click)="loadCiclos()" [disabled]="loadingCiclos()">
            <i class="ri-refresh-line" aria-hidden="true"></i>
          </button>
        </div>
        <div class="table-responsive">
          <table class="table table-sm table-hover align-middle mb-0">
            <thead class="table-light">
              <tr>
                <th>Tombamento</th>
                <th class="text-center">Saltos</th>
                <th>Trajetória de Locais</th>
                <th class="text-end">Ações</th>
              </tr>
            </thead>
            <tbody>
              @for (c of ciclos(); track c.bemId + '-' + c.saltos) {
                <tr>
                  <td class="fw-bold font-monospace">{{ c.bemId }}</td>
                  <td class="text-center"><span class="badge bg-danger">{{ c.saltos }}</span></td>
                  <td class="fs-12">{{ c.locaisDescricoes.join(' → ') }}</td>
                  <td class="text-end text-nowrap">
                    <button
                      type="button"
                      class="btn btn-outline-primary btn-sm py-0 px-2 me-1"
                      (click)="inspectInGraph(c.bemId)"
                    >
                      <i class="ri-share-line me-1" aria-hidden="true"></i> Ver no Grafo
                    </button>
                    <a
                      [routerLink]="['/patrimonio/bens', c.bemId]"
                      class="btn btn-light border btn-sm py-0 px-2"
                    >
                      Abrir Bem
                    </a>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="4" class="text-center py-4 text-muted">
                    Nenhum ciclo suspeito de transferência detectado.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    } @else {
      <div class="card custom-card mb-0">
        <div class="card-header py-2 d-flex flex-wrap justify-content-between align-items-center gap-2">
          <span class="fw-semibold fs-14">Redes de Baixas Recorrentes (Fornecedor × Servidor)</span>
          <div class="d-flex align-items-center gap-2">
            <label class="fs-12 text-muted mb-0">Mín. baixas:</label>
            <input
              type="number"
              min="1"
              class="form-control form-control-sm"
              style="width: 80px"
              [ngModel]="minimoBaixas()"
              (ngModelChange)="minimoBaixas.set(+$event || 1)"
            />
            <button type="button" class="btn btn-primary btn-sm" (click)="loadRedesBaixa()" [disabled]="loadingRedes()">
              Consultar
            </button>
          </div>
        </div>
        <div class="table-responsive">
          <table class="table table-sm table-hover align-middle mb-0">
            <thead class="table-light">
              <tr>
                <th>Fornecedor</th>
                <th>Servidor Envolvido</th>
                <th class="text-center">Qtd. Baixas</th>
                <th>Bens Envolvidos</th>
              </tr>
            </thead>
            <tbody>
              @for (r of redesBaixa(); track r.fornecedorId + '-' + (r.servidorId ?? '')) {
                <tr>
                  <td class="fw-semibold">{{ r.fornecedorNome }}</td>
                  <td>{{ r.servidorNome || r.servidorId || '—' }}</td>
                  <td class="text-center">
                    <span class="badge bg-danger">{{ r.quantidadeBaixas }}</span>
                  </td>
                  <td>
                    <div class="d-flex flex-wrap gap-1">
                      @for (bId of r.bensIds; track bId) {
                        <button
                          type="button"
                          class="btn btn-light border btn-sm py-0 px-2 font-monospace fs-11"
                          (click)="inspectInGraph(bId)"
                        >
                          {{ bId }}
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="4" class="text-center py-4 text-muted">
                    Nenhuma concentração suspeita de baixas encontrada para o limite informado.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }
  `,
})
export class GrafoNeo4jComponent implements OnInit {
  protected readonly inteligenciaService = inject(InteligenciaService);
  private readonly route = inject(ActivatedRoute);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly cyContainer = viewChild<ElementRef<HTMLDivElement>>('cyContainer');
  private cyInstance: Core | null = null;

  protected readonly activeTab = signal<'subgrafo' | 'ciclos' | 'redes'>('subgrafo');
  protected readonly bemIdQuery = signal('');
  protected readonly profundidade = signal(2);
  protected readonly minimoBaixas = signal(3);

  protected readonly subgrafo = signal<SubgrafoResultadoItem | null>(null);
  protected readonly selectedNode = signal<GrafoNo | null>(null);
  protected readonly ciclos = signal<readonly CicloTransferencia[]>([]);
  protected readonly redesBaixa = signal<readonly RedeBaixaFornecedor[]>([]);

  protected readonly loadingGraph = signal(false);
  protected readonly loadingCiclos = signal(false);
  protected readonly loadingRedes = signal(false);
  protected readonly syncing = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);

  constructor() {
    effect(() => {
      const sg = this.subgrafo();
      const host = this.cyContainer()?.nativeElement;
      if (sg && host && this.activeTab() === 'subgrafo') {
        this.renderCytoscape(host, sg);
      }
    });

    this.destroyRef.onDestroy(() => {
      this.cyInstance?.destroy();
      this.cyInstance = null;
    });
  }

  ngOnInit(): void {
    this.inteligenciaService.loadStatus().subscribe();
    const initialBemId = this.route.snapshot.queryParamMap.get('bemId');
    if (initialBemId) {
      this.bemIdQuery.set(initialBemId);
      this.consultarSubgrafo();
    }
  }

  protected consultarSubgrafo(): void {
    const id = this.bemIdQuery().trim();
    if (!id) return;

    this.loadingGraph.set(true);
    this.problem.set(null);
    this.selectedNode.set(null);

    this.inteligenciaService
      .buscarSubgrafo(id, this.profundidade())
      .pipe(finalize(() => this.loadingGraph.set(false)))
      .subscribe({
        next: (res) => {
          this.subgrafo.set(res);
          if (res.nos.length === 0) {
            this.toastService.info('Nenhum vínculo encontrado no grafo para este tombamento.');
          }
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected openCiclosTab(): void {
    this.activeTab.set('ciclos');
    this.loadCiclos();
  }

  protected openRedesTab(): void {
    this.activeTab.set('redes');
    this.loadRedesBaixa();
  }

  protected loadCiclos(): void {
    this.loadingCiclos.set(true);
    this.inteligenciaService
      .listarCiclosTransferencia()
      .pipe(finalize(() => this.loadingCiclos.set(false)))
      .subscribe({
        next: (list) => this.ciclos.set(list),
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected loadRedesBaixa(): void {
    this.loadingRedes.set(true);
    this.inteligenciaService
      .listarRedesBaixa(this.minimoBaixas())
      .pipe(finalize(() => this.loadingRedes.set(false)))
      .subscribe({
        next: (list) => this.redesBaixa.set(list),
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected async ressincronizar(): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Ressincronizar Grafo Neo4j',
      text: 'Deseja projetar novamente os bens, transferências, fornecedores e baixas do PostgreSQL para o Neo4j?',
      confirmButtonText: 'Sim, ressincronizar',
    });
    if (!ok) return;

    this.syncing.set(true);
    this.problem.set(null);
    this.inteligenciaService
      .ressincronizarGrafo()
      .pipe(finalize(() => this.syncing.set(false)))
      .subscribe({
        next: (res) => {
          this.toastService.success(
            res.mensagem ||
              `Grafo sincronizado: ${res.nosSincronizados} nós e ${res.arestasSincronizadas} arestas.`,
          );
          if (this.bemIdQuery().trim()) {
            this.consultarSubgrafo();
          }
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected inspectInGraph(bemId: string): void {
    this.bemIdQuery.set(bemId);
    this.activeTab.set('subgrafo');
    this.consultarSubgrafo();
  }

  protected expandNode(node: GrafoNo): void {
    this.bemIdQuery.set(this.extractBemId(node));
    this.consultarSubgrafo();
  }

  protected extractBemId(node: GrafoNo): string {
    const propId = node.propriedades?.['bemId'] ?? node.propriedades?.['id'];
    return propId ? String(propId) : node.id.replace(/^BEM:/i, '');
  }

  protected fitGraph(): void {
    this.cyInstance?.fit(undefined, 40);
  }

  protected nodeProps(node: GrafoNo): readonly { key: string; value: string }[] {
    if (!node.propriedades) return [];
    return Object.entries(node.propriedades).map(([key, value]) => ({
      key,
      value: typeof value === 'object' ? JSON.stringify(value) : String(value ?? ''),
    }));
  }

  private renderCytoscape(host: HTMLDivElement, sg: SubgrafoResultadoItem): void {
    this.cyInstance?.destroy();

    const nodeMap = new Map(sg.nos.map((n) => [n.id, n]));
    const elements: cytoscape.ElementDefinition[] = [
      ...sg.nos.map((n) => {
        const palette = NODE_COLORS[n.tipo.toUpperCase()] ?? {
          bg: '#64748b',
          text: '#ffffff',
          border: '#475569',
        };
        return {
          data: {
            id: n.id,
            label: n.rotulo || n.id,
            tipo: n.tipo,
            bg: palette.bg,
            textColor: palette.text,
            borderColor: palette.border,
          },
        };
      }),
      ...sg.arestas.map((a, idx) => ({
        data: {
          id: `e-${idx}-${a.origem}-${a.destino}`,
          source: a.origem,
          target: a.destino,
          label: a.tipo,
        },
      })),
    ];

    this.cyInstance = cytoscape({
      container: host,
      elements,
      style: [
        {
          selector: 'node',
          style: {
            'background-color': 'data(bg)',
            'border-color': 'data(borderColor)',
            'border-width': 2,
            color: 'data(textColor)',
            label: 'data(label)',
            'font-size': 11,
            'font-weight': 600,
            'text-valign': 'center',
            'text-halign': 'center',
            'text-wrap': 'wrap',
            'text-max-width': '110px',
            width: 72,
            height: 72,
          },
        },
        {
          selector: 'node:selected',
          style: {
            'border-width': 4,
            'border-color': '#f2c200',
          },
        },
        {
          selector: 'edge',
          style: {
            width: 2,
            'line-color': '#94a3b8',
            'target-arrow-color': '#94a3b8',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            label: 'data(label)',
            'font-size': 9,
            color: '#475569',
            'text-background-color': '#ffffff',
            'text-background-opacity': 0.85,
            'text-background-padding': '2px',
          },
        },
      ],
      layout: {
        name: 'cose',
        animate: false,
        padding: 36,
      },
    });

    this.cyInstance.on('tap', 'node', (evt) => {
      const id = evt.target.id() as string;
      const found = nodeMap.get(id) ?? null;
      this.selectedNode.set(found);
    });
  }
}
