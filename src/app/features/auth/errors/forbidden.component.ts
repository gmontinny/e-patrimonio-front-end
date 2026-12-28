import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-forbidden',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card custom-card shadow-sm border-0 text-center" style="width: 100%; max-width: 480px">
      <div class="card-body p-4 p-sm-5">
        <span class="avatar avatar-xxl rounded-circle bg-danger-transparent text-danger mb-3">
          <i class="ri-shield-keyhole-line fs-32"></i>
        </span>
        <p class="text-danger fw-bold fs-14 text-uppercase mb-1">Erro 403</p>
        <h1 class="h4 fw-bold mb-2">Acesso Não Autorizado</h1>
        <p class="text-muted fs-14 mb-4">
          Sua conta não possui permissão para acessar este módulo ou executar esta operação.
          Caso precise de acesso, solicite ao administrador de patrimônio.
        </p>
        <div class="d-flex justify-content-center gap-2 flex-wrap">
          <a routerLink="/dashboard" class="btn btn-primary">
            <i class="ri-dashboard-3-line me-1"></i> Ir para o Dashboard
          </a>
          <a routerLink="/minha-conta" class="btn btn-outline-primary">
            <i class="ri-shield-check-line me-1"></i> Ver Minhas Permissões
          </a>
        </div>
      </div>
    </div>
  `,
})
export class ForbiddenComponent {}
