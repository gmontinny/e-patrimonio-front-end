import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { formatCpf, stripNonDigits } from '../../../core/auth/auth.model';
import { AuthService } from '../../../core/auth/auth.service';
import { ParsedProblemDetail, parseHttpError } from '../../../core/http/problem-detail.model';
import { ToastService } from '../../../core/services/toast.service';
import { ProblemAlertComponent } from '../../../shared/components/problem-alert/problem-alert.component';

function cpfDigitsValidator(control: AbstractControl<string>): ValidationErrors | null {
  const digits = stripNonDigits(control.value);
  if (!digits) return null;
  return digits.length === 11 ? null : { cpfLength: true };
}

function passwordsMatchValidator(group: AbstractControl): ValidationErrors | null {
  const pwd = group.get('newPassword')?.value as string | undefined;
  const confirm = group.get('confirmPassword')?.value as string | undefined;
  if (!pwd || !confirm) return null;
  return pwd === confirm ? null : { passwordMismatch: true };
}

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, ProblemAlertComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card custom-card shadow-sm border-0" style="width: 100%; max-width: 450px">
      <div class="card-body p-4 p-sm-5">
        <div class="text-center mb-4">
          <div class="d-inline-flex align-items-center justify-content-center mb-3">
            <img
              src="assets/images/brand-logos/brasao-mt.png"
              alt="Brasão do Governo do Estado de Mato Grosso"
              class="rounded-3 shadow-sm border border-warning border-opacity-75"
              style="width: 64px; height: 64px; object-fit: contain"
            />
          </div>
          <h1 class="h5 fw-bold text-primary mb-1">
            {{ mode() === 'request' ? 'Recuperação de Senha' : 'Redefinir Senha de Acesso' }}
          </h1>
          <p class="text-muted fs-13 mb-0">
            @if (mode() === 'request') {
              Informe seu CPF para solicitar o token seguro de redefinição
            } @else {
              Informe o token recebido e cadastre sua nova senha institucional
            }
          </p>
        </div>

        <app-problem-alert [problem]="problem()" (dismissed)="problem.set(null)" />

        @if (requestSuccess()) {
          <div class="alert alert-success fs-13 mb-3">
            <i class="ri-mail-check-line me-1" aria-hidden="true"></i>
            Se o CPF informado estiver ativo na base, as instruções e o token temporário foram enviados
            para o e-mail institucional cadastrado.
          </div>
        }

        @if (mode() === 'request') {
          <form [formGroup]="requestForm" (ngSubmit)="submitRequest()" novalidate>
            <div class="mb-3">
              <label for="forgot-cpf" class="form-label fw-medium">CPF *</label>
              <input
                id="forgot-cpf"
                type="text"
                inputmode="numeric"
                maxlength="14"
                class="form-control"
                placeholder="000.000.000-00"
                formControlName="cpf"
                [class.is-invalid]="
                  requestForm.controls.cpf.invalid && requestForm.controls.cpf.touched
                "
                (input)="onCpfInput($event)"
              />
              <div class="invalid-feedback">Informe um CPF válido com 11 dígitos.</div>
            </div>

            <div class="d-grid gap-2">
              <button type="submit" class="btn btn-primary" [disabled]="loading()">
                @if (loading()) {
                  <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
                  Enviando solicitação...
                } @else {
                  <i class="ri-mail-send-line me-1" aria-hidden="true"></i> Solicitar Redefinição
                }
              </button>

              <button
                type="button"
                class="btn btn-outline-primary btn-sm"
                (click)="mode.set('reset')"
              >
                Já possuo o token de redefinição
              </button>
            </div>
          </form>
        } @else {
          <form [formGroup]="resetForm" (ngSubmit)="submitReset()" novalidate>
            <div class="mb-3">
              <label for="reset-token" class="form-label fw-medium">Token de Redefinição *</label>
              <input
                id="reset-token"
                type="text"
                class="form-control font-monospace"
                placeholder="Cole o token recebido por e-mail"
                formControlName="token"
                [class.is-invalid]="
                  resetForm.controls.token.invalid && resetForm.controls.token.touched
                "
              />
              <div class="invalid-feedback">Informe o token de redefinição.</div>
            </div>

            <div class="mb-3">
              <label for="reset-password" class="form-label fw-medium">Nova Senha *</label>
              <input
                id="reset-password"
                type="password"
                class="form-control"
                autocomplete="new-password"
                formControlName="newPassword"
                [class.is-invalid]="
                  resetForm.controls.newPassword.invalid && resetForm.controls.newPassword.touched
                "
              />
              <div class="invalid-feedback">A nova senha deve ter no mínimo 6 caracteres.</div>
            </div>

            <div class="mb-4">
              <label for="reset-confirm" class="form-label fw-medium">Confirmar Nova Senha *</label>
              <input
                id="reset-confirm"
                type="password"
                class="form-control"
                autocomplete="new-password"
                formControlName="confirmPassword"
                [class.is-invalid]="
                  (resetForm.controls.confirmPassword.invalid ||
                    resetForm.errors?.['passwordMismatch']) &&
                  resetForm.controls.confirmPassword.touched
                "
              />
              <div class="invalid-feedback">As senhas informadas não coincidem.</div>
            </div>

            <div class="d-grid gap-2">
              <button type="submit" class="btn btn-success" [disabled]="loading()">
                @if (loading()) {
                  <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
                  Redefinindo...
                } @else {
                  <i class="ri-lock-unlock-line me-1" aria-hidden="true"></i> Salvar Nova Senha
                }
              </button>

              <button
                type="button"
                class="btn btn-light border btn-sm"
                (click)="mode.set('request')"
              >
                Solicitar um novo token
              </button>
            </div>
          </form>
        }

        <div class="text-center mt-4 pt-3 border-top">
          <a routerLink="/auth/login" class="fs-13 text-primary text-decoration-none fw-medium">
            <i class="ri-arrow-left-line me-1" aria-hidden="true"></i> Voltar para o Login
          </a>
        </div>
      </div>
    </div>
  `,
})
export class ForgotPasswordComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toastService = inject(ToastService);

  readonly initialMode = input<'request' | 'reset'>('request');

  protected readonly mode = signal<'request' | 'reset'>('request');
  protected readonly loading = signal(false);
  protected readonly requestSuccess = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);

  protected readonly requestForm = this.fb.group({
    cpf: ['', [Validators.required, cpfDigitsValidator]],
  });

  protected readonly resetForm = this.fb.group(
    {
      token: ['', [Validators.required]],
      newPassword: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: [passwordsMatchValidator] },
  );

  ngOnInit(): void {
    const queryToken = this.route.snapshot.queryParamMap.get('token');
    if (queryToken) {
      this.resetForm.controls.token.setValue(queryToken);
      this.mode.set('reset');
    } else {
      this.mode.set(this.initialMode());
    }
  }

  protected onCpfInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const formatted = formatCpf(inputEl.value);
    if (formatted !== inputEl.value) {
      inputEl.value = formatted;
    }
    this.requestForm.controls.cpf.setValue(formatted, { emitEvent: false });
  }

  protected submitRequest(): void {
    this.problem.set(null);
    if (this.requestForm.invalid) {
      this.requestForm.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.authService
      .forgotPassword(this.requestForm.controls.cpf.value)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: () => {
          this.requestSuccess.set(true);
          this.toastService.success('Solicitação de recuperação enviada.');
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected submitReset(): void {
    this.problem.set(null);
    if (this.resetForm.invalid) {
      this.resetForm.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    const { token, newPassword } = this.resetForm.getRawValue();
    this.authService
      .resetPassword(token, newPassword)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: () => {
          this.toastService.success(
            'Senha redefinida com sucesso! Acesse o sistema com sua nova senha.',
          );
          void this.router.navigate(['/auth/login']);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }
}
