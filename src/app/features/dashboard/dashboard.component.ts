import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

interface KpiSummaryCard {
  readonly label: string;
  readonly value: string;
  readonly subtitle: string;
  readonly icon: string;
  readonly accentClass: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="d-flex align-items-center justify-content-between page-header-breadcrumb flex-wrap gap-2 mb-3">
      <div>
        <nav aria-label="breadcrumb">
          <ol class="breadcrumb mb-1">
            <li class="breadcrumb-item"><a routerLink="/dashboard">e-Patrimônio</a></li>
            <li class="breadcrumb-item active" aria-current="page">Dashboard</li>
          </ol>
        </nav>
        <h1 class="page-title fw-semibold fs-18 mb-0">Painel de Gestão Patrimonial</h1>
      </div>
      <div class="d-flex gap-2">
        <a routerLink="/patrimonio/bens" class="btn btn-primary btn-sm">
          <i class="ri-archive-2-line me-1"></i> Bens Patrimoniais
        </a>
        <a routerLink="/auth/login" class="btn btn-outline-primary btn-sm">
          <i class="ri-login-box-line me-1"></i> Tela de Login
        </a>
      </div>
    </div>

    <div class="row g-3 mb-3">
      @for (card of kpiCards; track card.label) {
        <div class="col-xxl-3 col-xl-6 col-md-6">
          <div class="card custom-card h-100 mb-0">
            <div class="card-body">
              <div class="d-flex align-items-start justify-content-between">
                <div>
                  <span class="text-muted fs-12 fw-medium text-uppercase">{{ card.label }}</span>
                  <h3 class="fw-bold mt-2 mb-1">{{ card.value }}</h3>
                  <span class="fs-12 text-muted">{{ card.subtitle }}</span>
                </div>
                <span class="avatar avatar-md rounded" [class]="card.accentClass">
                  <i [class]="card.icon + ' fs-20'"></i>
                </span>
              </div>
            </div>
          </div>
        </div>
      }
    </div>

    <div class="row g-3">
      <div class="col-xl-8">
        <div class="card custom-card mb-0">
          <div class="card-header justify-content-between">
            <div class="card-title">Status da Arquitetura Front-End (Fase 1 Concluída)</div>
            <span class="badge bg-success">Angular 22 + Xintra MT</span>
          </div>
          <div class="card-body">
            <p class="text-muted mb-3">
              Base visual institucional do <strong>Governo do Estado de Mato Grosso</strong> pronta com
              <strong>Angular 22 (Standalone + Signals)</strong>, proxy configurado para a API Spring Boot
              em <code>http://localhost:8080/api/v1</code> e bibliotecas compatíveis
              (<code>@ng-bootstrap/ng-bootstrap</code>, <code>leaflet</code>, <code>apexcharts</code> e
              <code>sweetalert2</code>).
            </p>
            <div class="row g-2">
              <div class="col-md-4">
                <div class="p-3 rounded border bg-light-subtle">
                  <div class="fw-semibold fs-13 text-primary mb-1">
                    <i class="ri-shield-keyhole-line me-1"></i> Próxima: Fase 2
                  </div>
                  <div class="fs-12 text-muted">
                    Autenticação JWT/Refresh, RBAC granular, interceptors RFC 9457 e menu dinâmico.
                  </div>
                </div>
              </div>
              <div class="col-md-4">
                <div class="p-3 rounded border bg-light-subtle">
                  <div class="fw-semibold fs-13 text-success mb-1">
                    <i class="ri-map-pin-2-line me-1"></i> Georreferenciamento
                  </div>
                  <div class="fs-12 text-muted">
                    Leaflet nativo pronto para SRID 4326 / PostGIS em Locais, Bens e Transferências.
                  </div>
                </div>
              </div>
              <div class="col-md-4">
                <div class="p-3 rounded border bg-light-subtle">
                  <div class="fw-semibold fs-13 text-dark mb-1">
                    <i class="ri-government-line me-1"></i> Padrão TCE / MCASP
                  </div>
                  <div class="fs-12 text-muted">
                    Estrutura pronta para depreciação NBC TSP 07, inventário anual e APLIC TCE-MT.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="col-xl-4">
        <div class="card custom-card mb-0 h-100">
          <div class="card-header">
            <div class="card-title">Acesso Rápido aos Domínios</div>
          </div>
          <div class="card-body d-grid gap-2">
            <a routerLink="/organizacao/locais" class="btn btn-light text-start border d-flex justify-content-between align-items-center">
              <span><i class="ri-map-pin-line text-primary me-2"></i> Organização & Locais</span>
              <i class="ri-arrow-right-s-line text-muted"></i>
            </a>
            <a routerLink="/catalogo/materiais" class="btn btn-light text-start border d-flex justify-content-between align-items-center">
              <span><i class="ri-book-open-line text-success me-2"></i> Catálogos Auxiliares</span>
              <i class="ri-arrow-right-s-line text-muted"></i>
            </a>
            <a routerLink="/inventario" class="btn btn-light text-start border d-flex justify-content-between align-items-center">
              <span><i class="ri-clipboard-line text-warning me-2"></i> Inventário Anual</span>
              <i class="ri-arrow-right-s-line text-muted"></i>
            </a>
            <a routerLink="/integracao-tce" class="btn btn-light text-start border d-flex justify-content-between align-items-center">
              <span><i class="ri-government-line text-primary me-2"></i> Prestação de Contas (TCE)</span>
              <i class="ri-arrow-right-s-line text-muted"></i>
            </a>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class DashboardComponent {
  protected readonly kpiCards: readonly KpiSummaryCard[] = [
    {
      label: 'Bens Ativos',
      value: '—',
      subtitle: 'Integração API na Fase 6',
      icon: 'ri-archive-2-line',
      accentClass: 'bg-primary text-white',
    },
    {
      label: 'Valor Contábil Líquido',
      value: 'R$ —',
      subtitle: 'NBC TSP 07 / MCASP',
      icon: 'ri-money-dollar-circle-line',
      accentClass: 'bg-success text-white',
    },
    {
      label: 'Em Trânsito',
      value: '—',
      subtitle: 'Transferências aguardando aceite',
      icon: 'ri-truck-line',
      accentClass: 'bg-warning text-dark',
    },
    {
      label: 'Inventários Abertos',
      value: '—',
      subtitle: 'Campanhas por Unidade Gestora',
      icon: 'ri-clipboard-line',
      accentClass: 'bg-info text-white',
    },
  ];
}
