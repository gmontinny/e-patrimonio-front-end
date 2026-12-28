import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card custom-card shadow-sm border-0" style="width: 100%; max-width: 420px">
      <div class="card-body p-4 p-sm-5">
        <div class="text-center mb-4">
          <div class="d-inline-flex align-items-center justify-content-center mb-3">
            <img
              src="assets/images/brand-logos/brasao-mt.png"
              alt="Brasão do Governo do Estado de Mato Grosso"
              class="rounded-3 shadow-sm border border-warning border-opacity-75"
              style="width: 72px; height: 72px; object-fit: contain"
            />
          </div>
          <h1 class="h4 fw-bold text-primary mb-1">e-Patrimônio</h1>
          <p class="text-uppercase fw-semibold text-success fs-11 mb-2" style="letter-spacing: 0.08em">
            Governo do Estado de Mato Grosso
          </p>
          <p class="text-muted fs-13 mb-0">Informe seu CPF e senha institucional</p>
        </div>

        <form (submit)="$event.preventDefault()">
          <div class="mb-3">
            <label for="login-cpf" class="form-label fw-medium">CPF</label>
            <input
              id="login-cpf"
              type="text"
              class="form-control"
              placeholder="000.000.000-00"
              autocomplete="username"
            />
          </div>

          <div class="mb-3">
            <label for="login-password" class="form-label fw-medium">Senha</label>
            <div class="input-group">
              <input
                id="login-password"
                [type]="showPassword() ? 'text' : 'password'"
                class="form-control"
                placeholder="Digite sua senha"
                autocomplete="current-password"
              />
              <button
                type="button"
                class="btn btn-light border"
                [attr.aria-label]="showPassword() ? 'Ocultar senha' : 'Mostrar senha'"
                (click)="showPassword.set(!showPassword())"
              >
                <i [class]="showPassword() ? 'ri-eye-off-line' : 'ri-eye-line'"></i>
              </button>
            </div>
          </div>

          <div class="alert alert-info py-2 px-3 fs-12 mb-3">
            <i class="ri-information-line me-1"></i>
            Layout de autenticação pronto (Fase 1). A integração real com
            <code>POST /api/v1/auth/login</code> será ativada na <strong>Fase 2</strong>.
          </div>

          <div class="d-grid gap-2">
            <a routerLink="/dashboard" class="btn btn-primary">
              <i class="ri-login-circle-line me-1"></i> Entrar no Painel (Prévia)
            </a>
          </div>
        </form>
      </div>
    </div>
  `,
})
export class LoginComponent {
  protected readonly showPassword = signal(false);
}
