import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';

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
  imports: [RouterLink, PageHeaderComponent, HasPermissionDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      title="Painel de Gestão Patrimonial"
      [breadcrumbs]="[{ label: 'Dashboard' }]"
    >
      <a *appHasPermission="'patrimonio:READ'" routerLink="/patrimonio/bens" class="btn btn-primary btn-sm">
        <i class="ri-archive-2-line me-1" aria-hidden="true"></i> Bens Patrimoniais
      </a>
      <a routerLink="/minha-conta" class="btn btn-outline-primary btn-sm">
        <i class="ri-user-settings-line me-1" aria-hidden="true"></i> Meu Cadastro
      </a>
    </app-page-header>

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
                  <i [class]="card.icon + ' fs-20'" aria-hidden="true"></i>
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
            <div class="card-title">Núcleo Patrimonial & Cadastros Base (Fase 5 Ativa)</div>
            <span class="badge bg-success">Ciclo de Vida Completo Ativo</span>
          </div>
          <div class="card-body">
            <p class="text-muted mb-3">
              Conectado como <strong>{{ displayName() }}</strong>
              @if (roleLabel()) {
                (<span class="text-primary fw-medium">{{ roleLabel() }}</span>)
              }
              com <strong>{{ permissions().length }}</strong> recursos RBAC carregados, cadastros base e
              todo o <strong>Ciclo de Vida do Bem Patrimonial</strong> (Tombamento, Mapa Vetorial,
              Transferências, Termos Imprimíveis, Depreciação ApexCharts e Baixa) operacionais.
            </p>
            <div class="row g-2">
              <div class="col-md-4">
                <div class="p-3 rounded border bg-light-subtle">
                  <div class="fw-semibold fs-13 text-primary mb-1">
                    <i class="ri-clipboard-line me-1" aria-hidden="true"></i> Próxima: Fase 6
                  </div>
                  <div class="fs-12 text-muted">
                    Inventário Físico-Financeiro Anual, Dashboard gerencial com KPIs/gráficos reais e Central de Relatórios.
                  </div>
                </div>
              </div>
              <div class="col-md-4">
                <div class="p-3 rounded border bg-light-subtle">
                  <div class="fw-semibold fs-13 text-success mb-1">
                    <i class="ri-archive-2-line me-1" aria-hidden="true"></i> Ficha em 6 Abas (Ativa)
                  </div>
                  <div class="fs-12 text-muted">
                    Acesse <strong>Bens Patrimoniais</strong> para tombar bens e operar transferências, termos, depreciação e baixa.
                  </div>
                </div>
              </div>
              <div class="col-md-4">
                <div class="p-3 rounded border bg-light-subtle">
                  <div class="fw-semibold fs-13 text-dark mb-1">
                    <i class="ri-map-pin-2-line me-1" aria-hidden="true"></i> MapLibre GL JS Vetorial
                  </div>
                  <div class="fs-12 text-muted">
                    Georreferenciamento em Locais, Ficha do Bem e rotas Origem → Destino nas Transferências.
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
            <a *appHasPermission="'catalogo:READ'" routerLink="/organizacao/locais" class="btn btn-light text-start border d-flex justify-content-between align-items-center">
              <span><i class="ri-map-pin-line text-primary me-2" aria-hidden="true"></i> Organização & Locais</span>
              <i class="ri-arrow-right-s-line text-muted" aria-hidden="true"></i>
            </a>
            <a *appHasPermission="'catalogo:READ'" routerLink="/catalogo/materiais" class="btn btn-light text-start border d-flex justify-content-between align-items-center">
              <span><i class="ri-book-open-line text-success me-2" aria-hidden="true"></i> Catálogos Auxiliares</span>
              <i class="ri-arrow-right-s-line text-muted" aria-hidden="true"></i>
            </a>
            <a *appHasPermission="'patrimonio:READ'" routerLink="/inventario" class="btn btn-light text-start border d-flex justify-content-between align-items-center">
              <span><i class="ri-clipboard-line text-warning me-2" aria-hidden="true"></i> Inventário Anual</span>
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
export class DashboardComponent {
  private readonly authService = inject(AuthService);

  protected readonly displayName = this.authService.displayName;
  protected readonly roleLabel = this.authService.roleLabel;
  protected readonly permissions = this.authService.permissions;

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
