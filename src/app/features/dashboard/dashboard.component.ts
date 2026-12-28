import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import ApexCharts from 'apexcharts';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../../core/auth/auth.service';
import { MapViewerComponent } from '../../shared/components/map/map-viewer.component';
import { MapMarkerItem } from '../../shared/components/map/map.model';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { FornecedorItem, MaterialItem } from '../catalogo/catalogo.model';
import { CatalogoService } from '../catalogo/catalogo.service';
import { EnteItem, LocalItem } from '../organizacao/organizacao.model';
import { OrganizacaoService } from '../organizacao/organizacao.service';
import { BemItem } from '../patrimonio/patrimonio.model';
import { PatrimonioService } from '../patrimonio/patrimonio.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, PageHeaderComponent, MapViewerComponent, HasPermissionDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      title="Painel de Gestão Patrimonial"
      [subtitle]="'Sessão: ' + displayName() + (roleLabel() ? ' • ' + roleLabel() : '')"
      [breadcrumbs]="[{ label: 'Dashboard' }]"
    >
      <button type="button" class="btn btn-light border btn-sm" (click)="loadMetrics()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar
      </button>
      <a *appHasPermission="'patrimonio:READ'" routerLink="/patrimonio/bens" class="btn btn-primary btn-sm">
        <i class="ri-archive-2-line me-1" aria-hidden="true"></i> Bens Patrimoniais
      </a>
      <a *appHasPermission="'patrimonio:READ'" routerLink="/relatorios" class="btn btn-outline-primary btn-sm">
        <i class="ri-file-chart-line me-1" aria-hidden="true"></i> Relatórios
      </a>
    </app-page-header>

    <!-- KPIs Reais -->
    <div class="row g-3 mb-3">
      <div class="col-xxl-3 col-xl-6 col-md-6">
        <div class="card custom-card h-100 mb-0">
          <div class="card-body">
            <div class="d-flex align-items-start justify-content-between">
              <div>
                <span class="text-muted fs-12 fw-medium text-uppercase">Bens Ativos</span>
                <h3 class="fw-bold mt-2 mb-1 text-primary">{{ kpis().ativos }}</h3>
                <span class="fs-12 text-muted">Total tombado: {{ kpis().totalBens }} bem(ns)</span>
              </div>
              <span class="avatar avatar-md rounded bg-primary text-white">
                <i class="ri-archive-2-line fs-20" aria-hidden="true"></i>
              </span>
            </div>
          </div>
        </div>
      </div>

      <div class="col-xxl-3 col-xl-6 col-md-6">
        <div class="card custom-card h-100 mb-0">
          <div class="card-body">
            <div class="d-flex align-items-start justify-content-between">
              <div>
                <span class="text-muted fs-12 fw-medium text-uppercase">Inativos / Baixados</span>
                <h3 class="fw-bold mt-2 mb-1 text-danger">{{ kpis().baixados }}</h3>
                <span class="fs-12 text-muted">Inativos: {{ kpis().inativos }} • Baixados: {{ kpis().baixados }}</span>
              </div>
              <span class="avatar avatar-md rounded bg-danger text-white">
                <i class="ri-archive-line fs-20" aria-hidden="true"></i>
              </span>
            </div>
          </div>
        </div>
      </div>

      <div class="col-xxl-3 col-xl-6 col-md-6">
        <div class="card custom-card h-100 mb-0">
          <div class="card-body">
            <div class="d-flex align-items-start justify-content-between">
              <div>
                <span class="text-muted fs-12 fw-medium text-uppercase">Locais Georreferenciados</span>
                <h3 class="fw-bold mt-2 mb-1 text-success">{{ kpis().locaisGeo }}</h3>
                <span class="fs-12 text-muted">de {{ kpis().totalLocais }} local(is) cadastrado(s)</span>
              </div>
              <span class="avatar avatar-md rounded bg-success text-white">
                <i class="ri-map-pin-2-line fs-20" aria-hidden="true"></i>
              </span>
            </div>
          </div>
        </div>
      </div>

      <div class="col-xxl-3 col-xl-6 col-md-6">
        <div class="card custom-card h-100 mb-0">
          <div class="card-body">
            <div class="d-flex align-items-start justify-content-between">
              <div>
                <span class="text-muted fs-12 fw-medium text-uppercase">Entes & Fornecedores</span>
                <h3 class="fw-bold mt-2 mb-1">{{ kpis().totalEntes }} / {{ kpis().totalFornecedores }}</h3>
                <span class="fs-12 text-muted">{{ kpis().totalMateriais }} materiais no catálogo</span>
              </div>
              <span class="avatar avatar-md rounded bg-warning text-dark">
                <i class="ri-government-line fs-20" aria-hidden="true"></i>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Gráficos ApexCharts -->
    <div class="row g-3 mb-3">
      <div class="col-xl-5">
        <div class="card custom-card h-100 mb-0">
          <div class="card-header justify-content-between py-2">
            <div class="card-title mb-0 fs-14">Distribuição dos Bens por Situação</div>
            <span class="badge bg-primary-transparent text-primary">ApexCharts</span>
          </div>
          <div class="card-body d-flex align-items-center justify-content-center">
            @if (kpis().totalBens === 0 && !loading()) {
              <div class="text-center text-muted py-4 fs-13">
                <i class="ri-pie-chart-2-line fs-28 d-block mb-2" aria-hidden="true"></i>
                Cadastre bens patrimoniais para visualizar a distribuição.
              </div>
            } @else {
              <div #donutChartHost class="w-100" style="min-height: 260px"></div>
            }
          </div>
        </div>
      </div>

      <div class="col-xl-7">
        <div class="card custom-card h-100 mb-0">
          <div class="card-header justify-content-between py-2">
            <div class="card-title mb-0 fs-14">Alocação de Bens por Local (Top 8)</div>
            <span class="badge bg-success-transparent text-success">Tempo Real</span>
          </div>
          <div class="card-body d-flex align-items-center justify-content-center">
            @if (bensByLocal().length === 0 && !loading()) {
              <div class="text-center text-muted py-4 fs-13">
                <i class="ri-bar-chart-horizontal-line fs-28 d-block mb-2" aria-hidden="true"></i>
                Nenhum bem alocado ainda.
              </div>
            } @else {
              <div #barChartHost class="w-100" style="min-height: 260px"></div>
            }
          </div>
        </div>
      </div>
    </div>

    <!-- Mapa Vetorial Geral + Acesso Rápido -->
    <div class="row g-3">
      <div class="col-xl-8">
        <div class="card custom-card mb-0">
          <div class="card-header justify-content-between py-2">
            <div class="card-title mb-0 fs-14">
              <i class="ri-map-2-line text-primary me-1" aria-hidden="true"></i>
              Mapa Vetorial Geral — Bens e Locais Georreferenciados ({{ mapMarkers().length }})
            </div>
            <a *appHasPermission="'catalogo:READ'" routerLink="/organizacao/locais" class="btn btn-sm btn-link text-decoration-none p-0">
              Gerenciar Locais
            </a>
          </div>
          <div class="card-body">
            <app-map-viewer
              [markers]="mapMarkers()"
              height="340px"
              (markerSelected)="onMarkerClick($event)"
            />
          </div>
        </div>
      </div>

      <div class="col-xl-4">
        <div class="card custom-card mb-0 h-100">
          <div class="card-header py-2">
            <div class="card-title mb-0 fs-14">Acesso Rápido Operacional</div>
          </div>
          <div class="card-body d-grid gap-2 align-content-start">
            <a *appHasPermission="'patrimonio:READ'" routerLink="/patrimonio/bens" class="btn btn-light text-start border d-flex justify-content-between align-items-center">
              <span><i class="ri-archive-2-line text-primary me-2" aria-hidden="true"></i> Bens Patrimoniais</span>
              <i class="ri-arrow-right-s-line text-muted" aria-hidden="true"></i>
            </a>
            <a *appHasPermission="'patrimonio:READ'" routerLink="/inventario" class="btn btn-light text-start border d-flex justify-content-between align-items-center">
              <span><i class="ri-clipboard-line text-warning me-2" aria-hidden="true"></i> Inventário Anual</span>
              <i class="ri-arrow-right-s-line text-muted" aria-hidden="true"></i>
            </a>
            <a *appHasPermission="'catalogo:READ'" routerLink="/organizacao/locais" class="btn btn-light text-start border d-flex justify-content-between align-items-center">
              <span><i class="ri-map-pin-line text-success me-2" aria-hidden="true"></i> Locais & Georreferenciamento</span>
              <i class="ri-arrow-right-s-line text-muted" aria-hidden="true"></i>
            </a>
            <a *appHasPermission="'patrimonio:READ'" routerLink="/relatorios" class="btn btn-light text-start border d-flex justify-content-between align-items-center">
              <span><i class="ri-file-chart-line text-primary me-2" aria-hidden="true"></i> Central de Relatórios</span>
              <i class="ri-arrow-right-s-line text-muted" aria-hidden="true"></i>
            </a>
            <a *appHasPermission="'integracao_tce:READ'" routerLink="/integracao-tce" class="btn btn-light text-start border d-flex justify-content-between align-items-center">
              <span><i class="ri-government-line text-primary me-2" aria-hidden="true"></i> Prestação de Contas (TCE)</span>
              <i class="ri-arrow-right-s-line text-muted" aria-hidden="true"></i>
            </a>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class DashboardComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly patrimonioService = inject(PatrimonioService);
  private readonly organizacaoService = inject(OrganizacaoService);
  private readonly catalogoService = inject(CatalogoService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private readonly donutChartHost = viewChild<ElementRef<HTMLDivElement>>('donutChartHost');
  private readonly barChartHost = viewChild<ElementRef<HTMLDivElement>>('barChartHost');

  private donutChart: ApexCharts | null = null;
  private barChart: ApexCharts | null = null;

  protected readonly displayName = this.authService.displayName;
  protected readonly roleLabel = this.authService.roleLabel;

  protected readonly loading = signal(false);
  protected readonly bens = signal<readonly BemItem[]>([]);
  protected readonly locais = signal<readonly LocalItem[]>([]);
  protected readonly materiais = signal<readonly MaterialItem[]>([]);
  protected readonly fornecedores = signal<readonly FornecedorItem[]>([]);
  protected readonly entes = signal<readonly EnteItem[]>([]);

  protected readonly kpis = computed(() => {
    const bensList = this.bens();
    const locaisList = this.locais();
    const ativos = bensList.filter((b) => !b.statusBaixa && b.situacao === 'ATIVO').length;
    const inativos = bensList.filter((b) => !b.statusBaixa && b.situacao === 'INATIVO').length;
    const baixados = bensList.filter((b) => b.statusBaixa).length;
    const locaisGeo = locaisList.filter(
      (l) => l.latitude !== null && l.latitude !== undefined && l.longitude !== null && l.longitude !== undefined,
    ).length;

    return {
      totalBens: bensList.length,
      ativos,
      inativos,
      baixados,
      totalLocais: locaisList.length,
      locaisGeo,
      totalMateriais: this.materiais().length,
      totalFornecedores: this.fornecedores().length,
      totalEntes: this.entes().length,
    };
  });

  protected readonly bensByLocal = computed(() => {
    const localMap = new Map(this.locais().map((l) => [l.id, l.descricao]));
    const counts = new Map<string, number>();

    for (const bem of this.bens()) {
      const label = localMap.get(bem.localId) ?? `Local #${bem.localId}`;
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }

    return Array.from(counts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  });

  /**
   * Agrega os bens por Local georreferenciado (evitando sobreposição de dezenas/centenas
   * de pinos na mesma coordenada) e envia `count` para a clusterização vetorial WebGL.
   */
  protected readonly mapMarkers = computed<readonly MapMarkerItem[]>(() => {
    const localMap = new Map(this.locais().map((l) => [l.id, l]));
    const byLocal = new Map<
      number,
      { local: LocalItem; ativos: number; inativos: number; baixados: number; total: number }
    >();

    for (const bem of this.bens()) {
      const loc = localMap.get(bem.localId);
      if (
        !loc ||
        loc.latitude === null ||
        loc.latitude === undefined ||
        loc.longitude === null ||
        loc.longitude === undefined
      ) {
        continue;
      }

      const entry = byLocal.get(loc.id) ?? {
        local: loc,
        ativos: 0,
        inativos: 0,
        baixados: 0,
        total: 0,
      };
      if (bem.statusBaixa) entry.baixados++;
      else if (bem.situacao === 'ATIVO') entry.ativos++;
      else entry.inativos++;
      entry.total++;
      byLocal.set(loc.id, entry);
    }

    const markers: MapMarkerItem[] = [];
    for (const entry of byLocal.values()) {
      markers.push({
        id: `local-bens:${entry.local.id}`,
        latitude: Number(entry.local.latitude),
        longitude: Number(entry.local.longitude),
        title: `${entry.local.descricao} (${entry.total} bem${entry.total > 1 ? 's' : ''})`,
        subtitle: `Ativos: ${entry.ativos} • Inativos: ${entry.inativos} • Baixados: ${entry.baixados} — clique para abrir listagem`,
        color: entry.baixados === entry.total ? '#c62828' : '#1b3281',
        count: entry.total,
      });
    }

    // Também exibe locais georreferenciados sem bens alocados ainda (em verde suave)
    for (const loc of this.locais()) {
      if (
        !byLocal.has(loc.id) &&
        loc.latitude !== null &&
        loc.latitude !== undefined &&
        loc.longitude !== null &&
        loc.longitude !== undefined
      ) {
        markers.push({
          id: `local:${loc.id}`,
          latitude: Number(loc.latitude),
          longitude: Number(loc.longitude),
          title: loc.descricao,
          subtitle: 'Local georreferenciado (sem bens alocados)',
          color: '#008b47',
          count: 1,
        });
      }
    }

    return markers;
  });

  constructor() {
    effect(() => {
      const host = this.donutChartHost()?.nativeElement;
      const stats = this.kpis();
      if (host && stats.totalBens > 0) {
        this.renderDonut(host, stats.ativos, stats.inativos, stats.baixados);
      }
    });

    effect(() => {
      const host = this.barChartHost()?.nativeElement;
      const byLocal = this.bensByLocal();
      if (host && byLocal.length > 0) {
        this.renderBar(host, byLocal);
      }
    });

    this.destroyRef.onDestroy(() => {
      this.donutChart?.destroy();
      this.barChart?.destroy();
    });
  }

  ngOnInit(): void {
    this.loadMetrics();
  }

  protected loadMetrics(): void {
    this.loading.set(true);
    forkJoin({
      bens: this.patrimonioService.listBens().pipe(catchError(() => of([] as readonly BemItem[]))),
      locais: this.organizacaoService.listLocais().pipe(catchError(() => of([] as readonly LocalItem[]))),
      materiais: this.catalogoService.listMateriais().pipe(catchError(() => of([] as readonly MaterialItem[]))),
      fornecedores: this.catalogoService.listFornecedores().pipe(catchError(() => of([] as readonly FornecedorItem[]))),
      entes: this.organizacaoService.listEntes().pipe(catchError(() => of([] as readonly EnteItem[]))),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe((data) => {
        this.bens.set(data.bens);
        this.locais.set(data.locais);
        this.materiais.set(data.materiais);
        this.fornecedores.set(data.fornecedores);
        this.entes.set(data.entes);
      });
  }

  protected onMarkerClick(marker: MapMarkerItem): void {
    const idStr = String(marker.id);
    if (idStr.startsWith('bem:')) {
      void this.router.navigate(['/patrimonio/bens', idStr.slice(4)]);
    } else if (idStr.startsWith('local-bens:')) {
      void this.router.navigate(['/patrimonio/bens'], {
        queryParams: { localId: idStr.slice('local-bens:'.length) },
      });
    }
  }

  private renderDonut(host: HTMLDivElement, ativos: number, inativos: number, baixados: number): void {
    const options: ApexCharts.ApexOptions = {
      chart: { type: 'donut', height: 260, fontFamily: 'Poppins, sans-serif' },
      labels: ['Ativos', 'Inativos', 'Baixados'],
      series: [ativos, inativos, baixados],
      colors: ['#008b47', '#f2c200', '#c62828'],
      legend: { position: 'bottom' },
      dataLabels: { enabled: true },
    };

    this.donutChart?.destroy();
    this.donutChart = new ApexCharts(host, options);
    void this.donutChart.render();
  }

  private renderBar(
    host: HTMLDivElement,
    items: readonly { readonly label: string; readonly count: number }[],
  ): void {
    const options: ApexCharts.ApexOptions = {
      chart: { type: 'bar', height: 260, toolbar: { show: false }, fontFamily: 'Poppins, sans-serif' },
      plotOptions: { bar: { horizontal: true, borderRadius: 4 } },
      colors: ['#1b3281'],
      series: [{ name: 'Bens Alocados', data: items.map((i) => i.count) }],
      xaxis: { categories: items.map((i) => i.label) },
    };

    this.barChart?.destroy();
    this.barChart = new ApexCharts(host, options);
    void this.barChart.render();
  }
}
