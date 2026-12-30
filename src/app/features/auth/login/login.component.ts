import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { formatCpf, stripNonDigits } from '../../../core/auth/auth.model';
import { AuthService } from '../../../core/auth/auth.service';
import { parseHttpError } from '../../../core/http/problem-detail.model';
import { ToastService } from '../../../core/services/toast.service';

function cpfLengthValidator(control: AbstractControl<string>): ValidationErrors | null {
  const digits = stripNonDigits(control.value);
  if (!digits) {
    return null;
  }
  return digits.length === 11 ? null : { cpfLength: true };
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card custom-card shadow-sm border-0" style="width: 100%; max-width: 430px">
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

        @if (errorMessage()) {
          <div class="alert alert-danger d-flex align-items-start gap-2 py-2 px-3 fs-13 mb-3" role="alert">
            <i class="ri-error-warning-line fs-16 mt-1 flex-shrink-0"></i>
            <div>
              <div>{{ errorMessage() }}</div>
              @if (retryCountdown() > 0) {
                <small class="fw-semibold d-block mt-1">
                  Tente novamente em {{ retryCountdown() }}s.
                </small>
              }
            </div>
          </div>
        }

        <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>
          <div class="mb-3">
            <label for="login-cpf" class="form-label fw-medium">CPF</label>
            <input
              id="login-cpf"
              type="text"
              inputmode="numeric"
              maxlength="14"
              class="form-control"
              placeholder="000.000.000-00"
              autocomplete="username"
              formControlName="cpf"
              [class.is-invalid]="cpfControl.invalid && (cpfControl.touched || submitted())"
              (input)="onCpfInput($event)"
            />
            @if (cpfControl.invalid && (cpfControl.touched || submitted())) {
              <div class="invalid-feedback">
                @if (cpfControl.errors?.['required']) {
                  Informe o CPF.
                } @else if (cpfControl.errors?.['cpfLength']) {
                  O CPF deve conter 11 dígitos numéricos.
                }
              </div>
            }
          </div>

          <div class="mb-4">
            <div class="d-flex justify-content-between align-items-center mb-1">
              <label for="login-password" class="form-label fw-medium mb-0">Senha</label>
              <a routerLink="/auth/esqueci-senha" class="fs-12 text-primary text-decoration-none">
                Esqueceu sua senha?
              </a>
            </div>
            <div class="input-group">
              <input
                id="login-password"
                [type]="showPassword() ? 'text' : 'password'"
                class="form-control"
                placeholder="Digite sua senha"
                autocomplete="current-password"
                formControlName="password"
                [class.is-invalid]="passwordControl.invalid && (passwordControl.touched || submitted())"
              />
              <button
                type="button"
                class="btn btn-light border"
                [attr.aria-label]="showPassword() ? 'Ocultar senha' : 'Mostrar senha'"
                (click)="showPassword.set(!showPassword())"
              >
                <i [class]="showPassword() ? 'ri-eye-off-line' : 'ri-eye-line'"></i>
              </button>
              @if (passwordControl.invalid && (passwordControl.touched || submitted())) {
                <div class="invalid-feedback">Informe sua senha de acesso.</div>
              }
            </div>
          </div>

          <div class="d-grid">
            <button
              type="submit"
              class="btn btn-primary"
              [disabled]="loading() || retryCountdown() > 0"
            >
              @if (loading()) {
                <span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                Autenticando...
              } @else if (retryCountdown() > 0) {
                <i class="ri-time-line me-1"></i> Aguarde {{ retryCountdown() }}s
              } @else {
                <i class="ri-login-circle-line me-1"></i> Entrar
              }
            </button>
          </div>
        </form>
      </div>
    </div>
  `,
})
export class LoginComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  private countdownTimer: ReturnType<typeof setInterval> | null = null;

  protected readonly showPassword = signal(false);
  protected readonly loading = signal(false);
  protected readonly submitted = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly retryCountdown = signal(0);

  protected readonly form = this.fb.group({
    cpf: ['', [Validators.required, cpfLengthValidator]],
    password: ['', [Validators.required]],
  });

  protected get cpfControl() {
    return this.form.controls.cpf;
  }

  protected get passwordControl() {
    return this.form.controls.password;
  }

  constructor() {
    this.destroyRef.onDestroy(() => this.clearCountdown());
  }

  protected onCpfInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const formatted = formatCpf(input.value);
    if (formatted !== input.value) {
      input.value = formatted;
    }
    this.cpfControl.setValue(formatted, { emitEvent: false });
  }

  protected onSubmit(): void {
    this.submitted.set(true);
    this.errorMessage.set(null);

    if (this.form.invalid || this.loading() || this.retryCountdown() > 0) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    const { cpf, password } = this.form.getRawValue();

    this.authService
      .login(cpf, password)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: () => {
          const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
          const safeTarget =
            returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('/auth')
              ? returnUrl
              : '/dashboard';
          this.toastService.success(
            `Bem-vindo(a), ${this.authService.displayName()}.`,
            'Autenticação realizada',
          );
          void this.router.navigateByUrl(safeTarget);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            const parsed = parseHttpError(err);
            if (parsed.status === 401) {
              this.errorMessage.set('CPF ou senha inválidos, ou conta inativa.');
            } else if (parsed.status === 429) {
              this.errorMessage.set(parsed.detail);
              this.startCountdown(parsed.retryAfterSeconds ?? 30);
            } else if (parsed.status === 422 && parsed.fields.length > 0) {
              this.errorMessage.set(
                parsed.fields.map((f) => (f.field ? `${f.field}: ${f.message}` : f.message)).join(' • '),
              );
            } else {
              this.errorMessage.set(parsed.detail);
            }
          } else {
            this.errorMessage.set('Não foi possível autenticar. Verifique a conexão com a API.');
          }
        },
      });
  }

  private startCountdown(seconds: number): void {
    this.clearCountdown();
    this.retryCountdown.set(Math.max(1, seconds));
    this.countdownTimer = setInterval(() => {
      const next = this.retryCountdown() - 1;
      if (next <= 0) {
        this.retryCountdown.set(0);
        this.clearCountdown();
      } else {
        this.retryCountdown.set(next);
      }
    }, 1000);
  }

  private clearCountdown(): void {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
  }
}
