import {
  Directive,
  TemplateRef,
  ViewContainerRef,
  effect,
  inject,
  input,
} from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';

/**
 * Diretiva estrutural para controle granular de elementos por permissão RBAC.
 * Uso: `*appHasPermission="'patrimonio:CREATE'"` ou `*appHasPermission="'catalogo:alterar'"`.
 */
@Directive({
  selector: '[appHasPermission]',
  standalone: true,
})
export class HasPermissionDirective {
  private readonly templateRef = inject(TemplateRef<unknown>);
  private readonly viewContainer = inject(ViewContainerRef);
  private readonly authService = inject(AuthService);

  readonly appHasPermission = input.required<string>();

  private hasView = false;

  constructor() {
    effect(() => {
      // Observa alterações de autenticação e permissões carregadas
      this.authService.isAuthenticated();
      this.authService.permissions();
      this.authService.permissionsLoaded();

      const allowed = this.authService.hasPermissionExpression(this.appHasPermission());

      if (allowed && !this.hasView) {
        this.viewContainer.createEmbeddedView(this.templateRef);
        this.hasView = true;
      } else if (!allowed && this.hasView) {
        this.viewContainer.clear();
        this.hasView = false;
      }
    });
  }
}
