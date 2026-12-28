import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card custom-card shadow-sm border-0 text-center" style="width: 100%; max-width: 480px">
      <div class="card-body p-4 p-sm-5">
        <span class="avatar avatar-xxl rounded-circle bg-primary-transparent text-primary mb-3">
          <i class="ri-compass-3-line fs-32"></i>
        </span>
        <p class="text-primary fw-bold fs-14 text-uppercase mb-1">Erro 404</p>
        <h1 class="h4 fw-bold mb-2">Página Não Encontrada</h1>
        <p class="text-muted fs-14 mb-4">
          O endereço informado não existe ou foi movido no sistema e-Patrimônio.
        </p>
        <a routerLink="/dashboard" class="btn btn-primary">
          <i class="ri-home-4-line me-1"></i> Voltar ao Painel Principal
        </a>
      </div>
    </div>
  `,
})
export class NotFoundComponent {}
