import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';

export interface BreadcrumbItem {
  readonly label: string;
  readonly path?: string;
}

@Component({
  selector: 'app-page-header',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="d-flex align-items-center justify-content-between page-header-breadcrumb flex-wrap gap-2 mb-3 no-print">
      <div>
        <nav aria-label="breadcrumb">
          <ol class="breadcrumb mb-1">
            <li class="breadcrumb-item"><a routerLink="/dashboard">e-Patrimônio</a></li>
            @for (crumb of breadcrumbs(); track crumb.label) {
              @if (crumb.path) {
                <li class="breadcrumb-item">
                  <a [routerLink]="crumb.path">{{ crumb.label }}</a>
                </li>
              } @else {
                <li class="breadcrumb-item active" aria-current="page">{{ crumb.label }}</li>
              }
            }
          </ol>
        </nav>
        <h1 class="page-title fw-semibold fs-18 mb-0">{{ title() }}</h1>
        @if (subtitle()) {
          <p class="text-muted fs-12 mb-0 mt-1">{{ subtitle() }}</p>
        }
      </div>

      <div class="d-flex align-items-center flex-wrap gap-2">
        @if (showListButton()) {
          <button type="button" class="btn btn-light border btn-sm" (click)="listClick.emit()">
            <i class="ri-list-check-2 me-1" aria-hidden="true"></i> {{ listLabel() }}
          </button>
        }

        @if (showNewButton() && canShow(newPermission())) {
          <button type="button" class="btn btn-primary btn-sm" (click)="newClick.emit()">
            <i class="ri-add-line me-1" aria-hidden="true"></i> {{ newLabel() }}
          </button>
        }

        @if (showSaveButton() && canShow(savePermission())) {
          <button
            type="button"
            class="btn btn-success btn-sm"
            [disabled]="saving()"
            (click)="saveClick.emit()"
          >
            @if (saving()) {
              <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
            } @else {
              <i class="ri-save-line me-1" aria-hidden="true"></i>
            }
            {{ saveLabel() }}
          </button>
        }

        @if (showClearButton()) {
          <button type="button" class="btn btn-outline-secondary btn-sm" (click)="clearClick.emit()">
            <i class="ri-eraser-line me-1" aria-hidden="true"></i> Limpar
          </button>
        }

        @if (showPrintButton()) {
          <button type="button" class="btn btn-outline-primary btn-sm" (click)="printClick.emit()">
            <i class="ri-printer-line me-1" aria-hidden="true"></i> Imprimir
          </button>
        }

        <ng-content />
      </div>
    </div>
  `,
})
export class PageHeaderComponent {
  private readonly authService = inject(AuthService);

  readonly title = input.required<string>();
  readonly subtitle = input<string | null>(null);
  readonly breadcrumbs = input<readonly BreadcrumbItem[]>([]);

  readonly showListButton = input(false);
  readonly listLabel = input('Listagem');

  readonly showNewButton = input(false);
  readonly newLabel = input('Novo');
  readonly newPermission = input<string | null>(null);

  readonly showSaveButton = input(false);
  readonly saveLabel = input('Salvar');
  readonly savePermission = input<string | null>(null);
  readonly saving = input(false);

  readonly showClearButton = input(false);
  readonly showPrintButton = input(false);

  readonly listClick = output<void>();
  readonly newClick = output<void>();
  readonly saveClick = output<void>();
  readonly clearClick = output<void>();
  readonly printClick = output<void>();

  protected canShow(permission: string | null): boolean {
    if (!permission) {
      return true;
    }
    return this.authService.hasPermissionExpression(permission);
  }
}
