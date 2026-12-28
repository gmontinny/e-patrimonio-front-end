import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-authentication-layout',
  standalone: true,
  imports: [RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .auth-shell {
        min-height: 100vh;
        background:
          radial-gradient(circle at top right, rgba(0, 139, 71, 0.08), transparent 40%),
          radial-gradient(circle at bottom left, rgba(27, 50, 129, 0.12), transparent 45%),
          var(--default-body-bg-color);
      }
    `,
  ],
  template: `
    <div class="auth-shell d-flex flex-column">
      <div class="mt-accent-bar"></div>
      <div class="flex-grow-1 d-flex align-items-center justify-content-center p-3">
        <router-outlet />
      </div>
      <footer class="text-center py-3 text-muted fs-12">
        e-Patrimônio • Governo do Estado de Mato Grosso — Gestão Patrimonial Pública
      </footer>
    </div>
  `,
})
export class AuthenticationLayoutComponent {}
