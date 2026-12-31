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
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ParsedProblemDetail, parseHttpError } from '../../../core/http/problem-detail.model';
import { ToastService } from '../../../core/services/toast.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { ProblemAlertComponent } from '../../../shared/components/problem-alert/problem-alert.component';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { EnteItem, UnidadeGestoraItem } from '../../organizacao/organizacao.model';
import { OrganizacaoService } from '../../organizacao/organizacao.service';
import {
  AlertaAnomaliaItem,
  CATEGORIAS_ALERTA,
  CategoriaAlerta,
  MinutaResultadoItem,
  SEVERIDADES_ALERTA,
  SeveridadeAlerta,
  resolveAlertaRoute,
} from '../inteligencia.model';
import { InteligenciaService } from '../inteligencia.service';

@Component({
  selector: 'app-radar-cge',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    PageHeaderComponent,
    ProblemAlertComponent,
    HasPermissionDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      title="Radar de Anomalias CGE-MT"
      subtitle="Detecção proativa de riscos patrimoniais (baixas precoces, ciclos de transferência, divergências GPS, sobreposições e fornecedores)"
      [breadcrumbs]="[{ label: 'Inteligência Patrimonial' }, { label: 'Radar CGE' }]"
    >
      <a routerLink="/inteligencia/grafo" class="btn btn-outline-primary btn-sm">
        <i class="ri-share-line me-1" aria-hidden="true"></i> Grafo de Vínculos (Neo4j)
      </a>
      <button type="button" class="btn btn-light border btn-sm" (click)="loadAll()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar Radar
      </button>
    </app-page-header>

    <app-problem-alert
      [problem]="problem()"
      (dismissed)="problem.set(null)"
      (reloadRequested)="loadAll()"
    />

    <!-- Banner de Status das Capacidades (Degradação Graciosa) -->
    @if (inteligenciaService.status(); as st) {
      <div class="card custom-card mb-3">
        <div class="card-body py-2 px-3 d-flex flex-wrap align-items-center justify-content-between gap-2 fs-12">
          <div class="d-flex flex-wrap align-items-center gap-2">
            <span class="badge" [class.bg-success]="st.iaDisponivel" [class.bg-secondary]="!st.iaDisponivel">
              <i class="ri-sparkling-2-line me-1" aria-hidden="true"></i>
              IA: {{ st.iaDisponivel ? (st.providerAtivo + (st.modeloAtivo ? ' (' + st.modeloAtivo + ')' : '')) : 'Desativada' }}
            </span>
            <span class="badge" [class.bg-primary]="st.neo4jAtivo" [class.bg-secondary]="!st.neo4jAtivo">
              <i class="ri-node-tree me-1" aria-hidden="true"></i>
              Grafo Neo4j: {{ st.neo4jAtivo ? 'Ativo' : 'Indisponível (modo leve)' }}
            </span>
            <span class="badge bg-warning text-dark">
              <i class="ri-shield-user-line me-1" aria-hidden="true"></i>
              Human-in-the-Loop (somente leitura)
            </span>
          </div>
          @if (!st.iaDisponivel) {
            <span class="text-muted">
              O Radar determinístico CGE opera normalmente mesmo com o provedor de IA desabilitado.
            </span>
          }
        </div>
      </div>
    }

    <!-- KPIs por Severidade -->
    <div class="row g-3 mb-3">
      <div class="col-6 col-xl-3">
        <div class="card custom-card border-start border-danger border-4 mb-0">
          <div class="card-body py-3">
            <div class="fs-11 text-uppercase text-muted fw-semibold">Alertas Críticos</div>
            <div class="fs-24 fw-bold text-danger">{{ counts().critica }}</div>
          </div>
        </div>
      </div>
      <div class="col-6 col-xl-3">
        <div class="card custom-card border-start border-warning border-4 mb-0">
          <div class="card-body py-3">
            <div class="fs-11 text-uppercase text-muted fw-semibold">Severidade Alta</div>
            <div class="fs-24 fw-bold text-dark">{{ counts().alta }}</div>
          </div>
        </div>
      </div>
      <div class="col-6 col-xl-3">
        <div class="card custom-card border-start border-primary border-4 mb-0">
          <div class="card-body py-3">
            <div class="fs-11 text-uppercase text-muted fw-semibold">Severidade Média</div>
            <div class="fs-24 fw-bold text-primary">{{ counts().media }}</div>
          </div>
        </div>
      </div>
      <div class="col-6 col-xl-3">
        <div class="card custom-card border-start border-success border-4 mb-0">
          <div class="card-body py-3">
            <div class="fs-11 text-uppercase text-muted fw-semibold">Severidade Baixa</div>
            <div class="fs-24 fw-bold text-success">{{ counts().baixa }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Filtros -->
    <div class="card custom-card mb-3">
      <div class="card-body py-3">
        <div class="row g-3 align-items-end">
          <div class="col-md-3">
            <label class="form-label fs-12 fw-medium mb-1">Unidade Gestora</label>
            <select
              class="form-select form-select-sm"
              [ngModel]="filterUgId()"
              (ngModelChange)="filterUgId.set($event); loadAlertas()"
            >
              <option [ngValue]="null">Todas as UGs</option>
              @for (ug of unidades(); track ug.id) {
                <option [ngValue]="ug.id">{{ ug.codigo }} — {{ ug.nome }}</option>
              }
            </select>
          </div>
          <div class="col-md-3">
            <label class="form-label fs-12 fw-medium mb-1">Severidade</label>
            <select
              class="form-select form-select-sm"
              [ngModel]="filterSeveridade()"
              (ngModelChange)="filterSeveridade.set($event); loadAlertas()"
            >
              <option value="">Todas</option>
              @for (s of severidades; track s.value) {
                <option [value]="s.value">{{ s.label }}</option>
              }
            </select>
          </div>
          <div class="col-md-3">
            <label class="form-label fs-12 fw-medium mb-1">Categoria de Risco</label>
            <select
              class="form-select form-select-sm"
              [ngModel]="filterCategoria()"
              (ngModelChange)="filterCategoria.set($event); loadAlertas()"
            >
              <option value="">Todas</option>
              @for (c of categorias; track c.value) {
                <option [value]="c.value">{{ c.label }}</option>
              }
            </select>
          </div>
          <div class="col-md-3">
            <label class="form-label fs-12 fw-medium mb-1">Pesquisar texto / tombamento</label>
            <input
              type="search"
              class="form-control form-control-sm"
              placeholder="Filtrar alertas..."
              [ngModel]="searchTerm()"
              (ngModelChange)="searchTerm.set($event)"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Lista de Alertas -->
    <div class="card custom-card mb-0">
      <div class="card-header py-2 d-flex justify-content-between align-items-center">
        <span class="fw-semibold fs-14">Apontamentos de Auditoria ({{ filteredAlertas().length }})</span>
      </div>
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th style="width: 110px">Severidade</th>
              <th style="width: 140px">Categoria</th>
              <th>Anomalia / Evidências</th>
              <th style="width: 140px">Bem / Referência</th>
              <th class="text-end" style="width: 240px">Ações</th>
            </tr>
          </thead>
          <tbody>
            @if (loading()) {
              <tr>
                <td colspan="5" class="text-center py-4 text-muted">
                  Analisando indicadores de integridade patrimonial...
                </td>
              </tr>
            } @else {
              @for (alerta of filteredAlertas(); track alerta.id) {
                <tr>
                  <td>
                    <span
                      class="badge"
                      [class.bg-danger]="alerta.severidade === 'CRITICA'"
                      [class.bg-warning]="alerta.severidade === 'ALTA'"
                      [class.text-dark]="alerta.severidade === 'ALTA'"
                      [class.bg-primary]="alerta.severidade === 'MEDIA'"
                      [class.bg-success]="alerta.severidade === 'BAIXA'"
                    >
                      {{ alerta.severidade }}
                    </span>
                  </td>
                  <td>
                    <span class="badge bg-light text-dark border">{{ categoriaLabel(alerta.categoria) }}</span>
                  </td>
                  <td>
                    <div class="fw-semibold fs-13">{{ alerta.titulo }}</div>
                    <div class="fs-12 text-muted">{{ alerta.descricao }}</div>
                    @if (formatEvidencias(alerta.evidencias); as evs) {
                      @if (evs.length > 0) {
                        <div class="d-flex flex-wrap gap-1 mt-1">
                          @for (ev of evs; track ev.key) {
                            <span class="badge bg-light text-dark border fs-10">
                              {{ ev.key }}: {{ ev.value }}
                            </span>
                          }
                        </div>
                      }
                    }
                  </td>
                  <td class="font-monospace fs-12">{{ alerta.bemId || '—' }}</td>
                  <td class="text-end text-nowrap">
                    @if (resolveRoute(alerta); as target) {
                      <a
                        [routerLink]="target"
                        class="btn btn-outline-primary btn-sm py-0 px-2 me-1"
                        title="Inspecionar registro auditado"
                      >
                        <i class="ri-external-link-line me-1" aria-hidden="true"></i> Inspecionar
                      </a>
                    }
                    @if (alerta.bemId && inteligenciaService.neo4jAtivo()) {
                      <a
                        [routerLink]="['/inteligencia/grafo']"
                        [queryParams]="{ bemId: alerta.bemId }"
                        class="btn btn-light border btn-sm py-0 px-2 me-1"
                        title="Explorar vínculos no Grafo Neo4j"
                      >
                        <i class="ri-share-line" aria-hidden="true"></i>
                      </a>
                    }
                    <button
                      *appHasPermission="'inteligencia:CREATE'"
                      type="button"
                      class="btn btn-success btn-sm py-0 px-2"
                      [disabled]="generatingMinutaId() === alerta.id || !inteligenciaService.iaDisponivel()"
                      [title]="inteligenciaService.iaDisponivel() ? 'Gerar rascunho de Nota Técnica com IA' : 'IA desabilitada neste ambiente'"
                      (click)="gerarNotaTecnica(alerta)"
                    >
                      @if (generatingMinutaId() === alerta.id) {
                        <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
                      } @else {
                        <i class="ri-sparkling-2-line me-1" aria-hidden="true"></i> Nota IA
                      }
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="text-center py-5 text-muted">
                    <i class="ri-shield-check-line fs-28 d-block text-success mb-2" aria-hidden="true"></i>
                    Nenhuma anomalia encontrada para os filtros selecionados.
                  </td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
    </div>

    <!-- Modal Nota Técnica IA (Editável — Revisão Humana Obrigatória) -->
    <ng-template #minutaModal let-modal>
      <div class="modal-header bg-primary text-white py-2 px-3">
        <h5 class="modal-title fs-15 fw-semibold mb-0">
          <i class="ri-sparkling-2-line me-1" aria-hidden="true"></i>
          {{ activeMinuta()?.titulo || 'Rascunho de Nota Técnica (IA)' }}
        </h5>
        <button type="button" class="btn-close btn-close-white" aria-label="Fechar" (click)="modal.dismiss()"></button>
      </div>
      <div class="modal-body">
        <div class="alert alert-warning py-2 px-3 fs-12 mb-3">
          <i class="ri-user-follow-line me-1" aria-hidden="true"></i>
          <strong>Revisão humana obrigatória:</strong>
          {{ activeMinuta()?.avisoGovernanca || 'Rascunho assistido por IA — revise, edite e valide antes de oficializar em processo administrativo.' }}
        </div>
        <textarea
          rows="14"
          class="form-control font-monospace fs-12"
          [ngModel]="editableMinuta()"
          (ngModelChange)="editableMinuta.set($event)"
        ></textarea>
      </div>
      <div class="modal-footer py-2 px-3 d-flex justify-content-between">
        <small class="text-muted">
          Provedor: {{ activeMinuta()?.provider || 'IA' }} {{ activeMinuta()?.model ? '(' + activeMinuta()?.model + ')' : '' }}
        </small>
        <div class="d-flex gap-2">
          <button type="button" class="btn btn-outline-primary btn-sm" (click)="copyMinuta()">
            <i class="ri-file-copy-line me-1" aria-hidden="true"></i> Copiar Texto
          </button>
          <button type="button" class="btn btn-light border btn-sm" (click)="modal.close()">Fechar</button>
        </div>
      </div>
    </ng-template>
  `,
})
export class RadarCgeComponent implements OnInit {
  protected readonly inteligenciaService = inject(InteligenciaService);
  private readonly organizacaoService = inject(OrganizacaoService);
  private readonly modalService = inject(NgbModal);
  private readonly toastService = inject(ToastService);

  private readonly minutaModal = viewChild<TemplateRef<unknown>>('minutaModal');

  protected readonly severidades = SEVERIDADES_ALERTA;
  protected readonly categorias = CATEGORIAS_ALERTA;

  protected readonly alertas = signal<readonly AlertaAnomaliaItem[]>([]);
  protected readonly unidades = signal<readonly UnidadeGestoraItem[]>([]);
  protected readonly filterUgId = signal<number | null>(null);
  protected readonly filterSeveridade = signal<SeveridadeAlerta | ''>('');
  protected readonly filterCategoria = signal<CategoriaAlerta | ''>('');
  protected readonly searchTerm = signal('');

  protected readonly loading = signal(false);
  protected readonly generatingMinutaId = signal<string | null>(null);
  protected readonly activeMinuta = signal<MinutaResultadoItem | null>(null);
  protected readonly editableMinuta = signal('');
  protected readonly problem = signal<ParsedProblemDetail | null>(null);

  protected readonly counts = computed(() => {
    const list = this.alertas();
    return {
      critica: list.filter((a) => a.severidade === 'CRITICA').length,
      alta: list.filter((a) => a.severidade === 'ALTA').length,
      media: list.filter((a) => a.severidade === 'MEDIA').length,
      baixa: list.filter((a) => a.severidade === 'BAIXA').length,
    };
  });

  protected readonly filteredAlertas = computed(() => {
    const q = this.searchTerm().trim().toLowerCase();
    if (!q) return this.alertas();
    return this.alertas().filter(
      (a) =>
        a.titulo.toLowerCase().includes(q) ||
        a.descricao.toLowerCase().includes(q) ||
        (a.bemId ?? '').toLowerCase().includes(q),
    );
  });

  ngOnInit(): void {
    this.loadAll();
  }

  protected loadAll(): void {
    this.loading.set(true);
    this.problem.set(null);

    forkJoin({
      status: this.inteligenciaService.loadStatus(true),
      entes: this.organizacaoService
        .listEntes()
        .pipe(catchError(() => of([] as readonly EnteItem[]))),
    }).subscribe(({ entes }) => {
      if (entes.length > 0) {
        this.organizacaoService
          .listUnidadesGestoras(entes[0].id)
          .pipe(catchError(() => of([] as readonly UnidadeGestoraItem[])))
          .subscribe((ugs) => this.unidades.set(ugs));
      }
      this.loadAlertas();
    });
  }

  protected loadAlertas(): void {
    this.loading.set(true);
    this.problem.set(null);

    this.inteligenciaService
      .listarAlertas({
        unidadeGestoraId: this.filterUgId(),
        severidade: this.filterSeveridade(),
        categoria: this.filterCategoria(),
      })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (list) => this.alertas.set(list),
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected gerarNotaTecnica(alerta: AlertaAnomaliaItem): void {
    this.generatingMinutaId.set(alerta.id);
    this.problem.set(null);

    this.inteligenciaService
      .gerarMinuta({
        tipo: 'NOTA_TECNICA_ANOMALIA',
        referenciaId: alerta.bemId || alerta.id,
        observacoes: `[${alerta.severidade}/${alerta.categoria}] ${alerta.titulo}: ${alerta.descricao}`,
      })
      .pipe(finalize(() => this.generatingMinutaId.set(null)))
      .subscribe({
        next: (res) => {
          this.activeMinuta.set(res);
          this.editableMinuta.set(res.conteudoMarkdown);
          const tpl = this.minutaModal();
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

  protected copyMinuta(): void {
    void navigator.clipboard?.writeText(this.editableMinuta()).then(() => {
      this.toastService.success('Nota técnica copiada para a área de transferência.');
    });
  }

  protected resolveRoute(alerta: AlertaAnomaliaItem): string | null {
    return resolveAlertaRoute(alerta);
  }

  protected categoriaLabel(cat: string): string {
    return CATEGORIAS_ALERTA.find((c) => c.value === cat)?.label ?? cat;
  }

  protected formatEvidencias(
    evidencias?: Readonly<Record<string, unknown>> | null,
  ): readonly { key: string; value: string }[] {
    if (!evidencias) return [];
    return Object.entries(evidencias)
      .slice(0, 6)
      .map(([key, value]) => ({
        key,
        value: typeof value === 'object' ? JSON.stringify(value) : String(value ?? ''),
      }));
  }
}
