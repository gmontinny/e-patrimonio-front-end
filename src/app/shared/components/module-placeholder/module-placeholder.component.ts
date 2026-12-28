import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-module-placeholder',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="d-flex align-items-center justify-content-between page-header-breadcrumb flex-wrap gap-2 mb-3">
      <div>
        <nav aria-label="breadcrumb">
          <ol class="breadcrumb mb-1">
            <li class="breadcrumb-item"><a routerLink="/dashboard">e-Patrimônio</a></li>
            <li class="breadcrumb-item active" aria-current="page">{{ title() }}</li>
          </ol>
        </nav>
        <h1 class="page-title fw-semibold fs-18 mb-0">{{ title() }}</h1>
      </div>
      <a routerLink="/dashboard" class="btn btn-outline-primary btn-sm">
        <i class="ri-arrow-left-line me-1"></i> Voltar ao Dashboard
      </a>
    </div>

    <div class="card custom-card">
      <div class="card-body py-5 text-center">
        <span class="avatar avatar-xl rounded-circle bg-primary-transparent text-primary mb-3">
          <i class="ri-tools-line fs-28"></i>
        </span>
        <h2 class="h5 fw-semibold mb-2">{{ title() }}</h2>
        <p class="text-muted mx-auto mb-3" style="max-width: 520px">
          Módulo estruturado na arquitetura de rotas lazy-loaded do e-Patrimônio.
          Implementação planejada para a <strong>{{ phase() }}</strong> do roadmap.
        </p>
        <span class="badge bg-warning text-dark">Aguardando implementação da {{ phase() }}</span>
      </div>
    </div>
  `,
})
export class ModulePlaceholderComponent {
  readonly title = input('Módulo');
  readonly phase = input('próxima fase');
}
