import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { PermissionOperation } from './auth.model';
import { AuthService } from './auth.service';

export const permissionGuard: CanActivateFn = (route) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isAuthenticated()) {
    return router.createUrlTree(['/auth/login']);
  }

  const expression = route.data['permission'] as string | undefined;
  const recurso = route.data['recurso'] as string | undefined;
  const operacao = (route.data['operacao'] as PermissionOperation | undefined) ?? 'READ';

  if (expression) {
    return authService.hasPermissionExpression(expression)
      ? true
      : router.createUrlTree(['/erro/403']);
  }

  if (recurso) {
    return authService.hasPermission(recurso, operacao)
      ? true
      : router.createUrlTree(['/erro/403']);
  }

  return true;
};
