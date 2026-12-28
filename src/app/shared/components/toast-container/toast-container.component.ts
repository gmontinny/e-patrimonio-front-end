import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastMessage, ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .toast-stack {
        position: fixed;
        top: 1rem;
        right: 1rem;
        z-index: 1090;
        width: min(390px, calc(100vw - 2rem));
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
      }
    `,
  ],
  template: `
    <div class="toast-stack no-print" aria-live="polite" aria-atomic="true">
      @for (toast of toasts(); track toast.id) {
        <div
          class="toast show shadow border-0 w-100"
          role="alert"
          [class.border-start]="true"
          [class.border-4]="true"
          [class.border-success]="toast.variant === 'success'"
          [class.border-danger]="toast.variant === 'danger'"
          [class.border-warning]="toast.variant === 'warning'"
          [class.border-info]="toast.variant === 'info'"
        >
          <div class="toast-header bg-white">
            <i class="me-2 fs-16" [class]="iconClass(toast.variant)"></i>
            <strong class="me-auto fs-13">{{ toast.title }}</strong>
            <button
              type="button"
              class="btn-close"
              aria-label="Fechar notificação"
              (click)="dismiss(toast.id)"
            ></button>
          </div>
          <div class="toast-body bg-white fs-13">
            <div>{{ toast.message }}</div>
            @if (toast.actionLabel && toast.onAction) {
              <div class="mt-2">
                <button
                  type="button"
                  class="btn btn-sm btn-outline-primary"
                  (click)="triggerAction(toast)"
                >
                  {{ toast.actionLabel }}
                </button>
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class ToastContainerComponent {
  private readonly toastService = inject(ToastService);

  protected readonly toasts = this.toastService.toasts;

  protected dismiss(id: number): void {
    this.toastService.dismiss(id);
  }

  protected triggerAction(toast: ToastMessage): void {
    toast.onAction?.();
    this.toastService.dismiss(toast.id);
  }

  protected iconClass(variant: ToastMessage['variant']): string {
    switch (variant) {
      case 'success':
        return 'ri-checkbox-circle-fill text-success';
      case 'danger':
        return 'ri-error-warning-fill text-danger';
      case 'warning':
        return 'ri-alert-fill text-warning';
      case 'info':
        return 'ri-information-fill text-info';
    }
  }
}
