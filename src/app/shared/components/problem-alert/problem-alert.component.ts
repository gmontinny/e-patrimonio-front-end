import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ParsedProblemDetail } from '../../../core/http/problem-detail.model';

@Component({
  selector: 'app-problem-alert',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (problem(); as err) {
      <div
        class="alert d-flex flex-column gap-2 mb-3"
        [class.alert-warning]="err.status === 409 || err.status === 429"
        [class.alert-danger]="err.status !== 409 && err.status !== 429"
        role="alert"
      >
        <div class="d-flex align-items-start justify-content-between gap-2">
          <div class="d-flex align-items-start gap-2">
            <i
              class="fs-18 mt-1 flex-shrink-0"
              [class]="err.status === 409 ? 'ri-alert-line' : 'ri-error-warning-line'"
              aria-hidden="true"
            ></i>
            <div>
              <strong class="d-block">{{ err.title }}</strong>
              <span class="fs-13">{{ err.detail }}</span>
            </div>
          </div>

          <div class="d-flex align-items-center gap-2 flex-shrink-0">
            @if (err.status === 409 && showReloadAction()) {
              <button
                type="button"
                class="btn btn-sm btn-warning"
                (click)="reloadRequested.emit()"
              >
                <i class="ri-refresh-line me-1"></i> Recarregar dados
              </button>
            }
            @if (dismissible()) {
              <button
                type="button"
                class="btn-close"
                aria-label="Fechar alerta"
                (click)="dismissed.emit()"
              ></button>
            }
          </div>
        </div>

        @if (err.fields.length > 0) {
          <ul class="mb-0 ps-4 fs-13">
            @for (item of err.fields; track $index) {
              <li>
                @if (item.field) {
                  <strong>{{ item.field }}:</strong> {{ item.message }}
                } @else {
                  {{ item.message }}
                }
              </li>
            }
          </ul>
        }

        @if (err.criticas.length > 0) {
          <ul class="mb-0 ps-4 fs-13">
            @for (critica of err.criticas; track $index) {
              <li>{{ critica }}</li>
            }
          </ul>
        }

        @if (err.correlationId) {
          <div class="fs-11 opacity-75">
            Código de rastreamento (<code>X-Correlation-Id</code>):
            <code class="user-select-all">{{ err.correlationId }}</code>
          </div>
        }
      </div>
    }
  `,
})
export class ProblemAlertComponent {
  readonly problem = input<ParsedProblemDetail | null>(null);
  readonly dismissible = input(true);
  readonly showReloadAction = input(true);

  readonly dismissed = output<void>();
  readonly reloadRequested = output<void>();
}
