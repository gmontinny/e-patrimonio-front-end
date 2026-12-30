import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { formatCpf } from '../../../core/auth/auth.model';
import { AuthService } from '../../../core/auth/auth.service';
import { parseHttpError } from '../../../core/http/problem-detail.model';
import { ToastService } from '../../../core/services/toast.service';
import { AuthenticatedMediaComponent } from '../../../shared/components/authenticated-media/authenticated-media.component';
import { ImageUploadComponent } from '../../../shared/components/image-upload/image-upload.component';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';

function passwordMatchValidator(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value as string | undefined;
  const confirm = group.get('confirmPassword')?.value as string | undefined;
  if (!password || !confirm) {
    return null;
  }
  return password === confirm ? null : { passwordMismatch: true };
}

@Component({
  selector: 'app-my-account',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    HasPermissionDirective,
    AuthenticatedMediaComponent,
    ImageUploadComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="d-flex align-items-center justify-content-between page-header-breadcrumb flex-wrap gap-2 mb-3">
      <div>
        <nav aria-label="breadcrumb">
          <ol class="breadcrumb mb-1">
            <li class="breadcrumb-item"><a routerLink="/dashboard">e-Patrimônio</a></li>
            <li class="breadcrumb-item active" aria-current="page">Meu Cadastro</li>
          </ol>
        </nav>
        <h1 class="page-title fw-semibold fs-18 mb-0">Meu Cadastro & Segurança</h1>
      </div>
      <div class="d-flex gap-2">
        <button type="button" class="btn btn-outline-primary btn-sm" (click)="reloadProfile()" [disabled]="reloading()">
          <i class="ri-refresh-line me-1"></i> Atualizar dados
        </button>
        <a routerLink="/dashboard" class="btn btn-light border btn-sm">
          <i class="ri-arrow-left-line me-1"></i> Voltar
        </a>
      </div>
    </div>

    <div class="row g-3">
      <div class="col-xl-4">
        <div class="card custom-card mb-0">
          <div class="card-body text-center py-4">
            <div class="mx-auto mb-3 rounded-circle overflow-hidden border shadow-sm" style="width: 88px; height: 88px">
              <app-authenticated-media
                class="w-100 h-100"
                [src]="avatarUrl()"
                [revision]="avatarRevision()"
                [alt]="'Foto de perfil de ' + displayName()"
                [fallbackText]="initials()"
                placeholderClass="bg-primary text-white fs-24"
              />
            </div>
            <h2 class="h5 fw-bold mb-1">{{ displayName() }}</h2>
            <p class="text-muted fs-13 mb-2">{{ currentUser()?.email || 'E-mail não carregado' }}</p>
            <div class="d-flex justify-content-center gap-2 flex-wrap mb-3">
              <span class="badge bg-primary">{{ roleLabel() || 'Usuário' }}</span>
              @if (currentUser()?.active !== false) {
                <span class="badge bg-success">Conta Ativa</span>
              }
            </div>
            <div class="text-start border-top pt-3 fs-13">
              <div class="d-flex justify-content-between mb-2">
                <span class="text-muted">CPF:</span>
                <span class="fw-medium">{{ formattedCpf() }}</span>
              </div>
              <div class="d-flex justify-content-between mb-2">
                <span class="text-muted">Cadastro:</span>
                <span class="fw-medium">{{ currentUser()?.dataCadastro || '—' }}</span>
              </div>
              <div class="d-flex justify-content-between">
                <span class="text-muted">Versão (Lock Otimista):</span>
                <span class="badge bg-light text-dark border">v{{ currentUser()?.version ?? 0 }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="col-xl-8">
        <div class="card custom-card mb-0">
          <div class="card-header pb-0 border-bottom-0">
            <ul class="nav nav-tabs card-header-tabs" role="tablist">
              <li class="nav-item" role="presentation">
                <button
                  type="button"
                  class="nav-link"
                  [class.active]="activeTab() === 'profile'"
                  (click)="activeTab.set('profile')"
                >
                  <i class="ri-user-line me-1"></i> Dados Cadastrais
                </button>
              </li>
              <li class="nav-item" role="presentation">
                <button
                  type="button"
                  class="nav-link"
                  [class.active]="activeTab() === 'password'"
                  (click)="activeTab.set('password')"
                >
                  <i class="ri-lock-password-line me-1"></i> Alterar Senha
                </button>
              </li>
              <li class="nav-item" role="presentation">
                <button
                  type="button"
                  class="nav-link"
                  [class.active]="activeTab() === 'permissions'"
                  (click)="activeTab.set('permissions')"
                >
                  <i class="ri-shield-check-line me-1"></i> Minhas Permissões ({{ permissions().length }})
                </button>
              </li>
            </ul>
          </div>

          <div class="card-body">
            @if (activeTab() === 'profile') {
              @if (!currentUser()) {
                <div class="alert alert-warning mb-0">
                  Não foi possível carregar os detalhes cadastrais completos (requer permissão
                  <code>accounts:consultar</code>).
                </div>
              } @else {
                @if (profileConflict()) {
                  <div class="alert alert-warning d-flex justify-content-between align-items-center gap-2">
                    <span>Os dados foram alterados em outra sessão (conflito de versão 409).</span>
                    <button type="button" class="btn btn-sm btn-warning" (click)="reloadProfile()">
                      Recarregar dados
                    </button>
                  </div>
                }

                <div class="mb-4 pb-3 border-bottom">
                  <app-image-upload
                    label="Foto de Perfil (Silo S3)"
                    [currentImageUrl]="avatarUrl()"
                    [revision]="avatarRevision()"
                    [hasImage]="!!currentUser()?.imagem"
                    [rounded]="true"
                    previewSize="76px"
                    [fallbackText]="initials()"
                    [uploading]="uploadingAvatar()"
                    (fileSelected)="onAvatarSelected($event)"
                  />
                </div>

                <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" novalidate>
                  <div class="row g-3">
                    <div class="col-md-12">
                      <label for="profile-nome" class="form-label fw-medium">Nome Completo *</label>
                      <input
                        id="profile-nome"
                        type="text"
                        class="form-control"
                        formControlName="nome"
                        [class.is-invalid]="profileForm.controls.nome.invalid && profileForm.controls.nome.touched"
                      />
                      <div class="invalid-feedback">Informe o nome completo (mínimo 5 caracteres).</div>
                    </div>

                    <div class="col-md-12">
                      <label for="profile-email" class="form-label fw-medium">E-mail Institucional *</label>
                      <input
                        id="profile-email"
                        type="email"
                        class="form-control"
                        formControlName="email"
                        [class.is-invalid]="profileForm.controls.email.invalid && profileForm.controls.email.touched"
                      />
                      <div class="invalid-feedback">Informe um e-mail válido.</div>
                    </div>
                  </div>

                  <div class="mt-4 d-flex justify-content-end gap-2">
                    <button
                      *appHasPermission="'accounts:UPDATE'"
                      type="submit"
                      class="btn btn-primary"
                      [disabled]="savingProfile()"
                    >
                      @if (savingProfile()) {
                        <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
                        Salvando...
                      } @else {
                        <i class="ri-save-line me-1"></i> Salvar Alterações
                      }
                    </button>
                  </div>
                </form>
              }
            } @else if (activeTab() === 'password') {
              <div class="alert alert-info fs-13 mb-3">
                <i class="ri-information-line me-1"></i>
                Ao alterar sua senha, a versão da conta é incrementada no Back-End e a sessão atual será
                encerrada para novo login seguro.
              </div>

              <form [formGroup]="passwordForm" (ngSubmit)="savePassword()" novalidate>
                <div class="row g-3">
                  <div class="col-md-6">
                    <label for="new-password" class="form-label fw-medium">Nova Senha *</label>
                    <input
                      id="new-password"
                      type="password"
                      class="form-control"
                      autocomplete="new-password"
                      formControlName="password"
                      [class.is-invalid]="passwordForm.controls.password.invalid && passwordForm.controls.password.touched"
                    />
                    <div class="invalid-feedback">A senha deve ter no mínimo 6 caracteres.</div>
                  </div>

                  <div class="col-md-6">
                    <label for="confirm-password" class="form-label fw-medium">Confirmar Nova Senha *</label>
                    <input
                      id="confirm-password"
                      type="password"
                      class="form-control"
                      autocomplete="new-password"
                      formControlName="confirmPassword"
                      [class.is-invalid]="
                        (passwordForm.controls.confirmPassword.invalid || passwordForm.errors?.['passwordMismatch']) &&
                        passwordForm.controls.confirmPassword.touched
                      "
                    />
                    <div class="invalid-feedback">As senhas informadas não coincidem.</div>
                  </div>
                </div>

                <div class="mt-4 d-flex justify-content-end">
                  <button
                    *appHasPermission="'accounts:UPDATE'"
                    type="submit"
                    class="btn btn-primary"
                    [disabled]="savingPassword() || !currentUser()"
                  >
                    @if (savingPassword()) {
                      <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
                      Alterando...
                    } @else {
                      <i class="ri-lock-password-line me-1"></i> Atualizar Senha
                    }
                  </button>
                </div>
              </form>
            } @else {
              @if (!permissionsLoaded()) {
                <div class="alert alert-warning mb-0">
                  A matriz detalhada de permissões não pôde ser consultada para esta conta.
                </div>
              } @else if (permissions().length === 0) {
                <div class="text-muted text-center py-4">Nenhuma permissão explícita cadastrada.</div>
              } @else {
                <div class="table-responsive">
                  <table class="table table-sm table-hover align-middle mb-0">
                    <thead class="table-light">
                      <tr>
                        <th>Recurso</th>
                        <th class="text-center">Consultar</th>
                        <th class="text-center">Inserir</th>
                        <th class="text-center">Alterar</th>
                        <th class="text-center">Excluir</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (perm of permissions(); track perm.recursoId) {
                        <tr>
                          <td class="fw-medium">
                            <code>{{ perm.recursoNome }}</code>
                          </td>
                          <td class="text-center">
                            <i [class]="perm.consultar ? 'ri-checkbox-circle-fill text-success' : 'ri-close-circle-line text-muted'"></i>
                          </td>
                          <td class="text-center">
                            <i [class]="perm.inserir ? 'ri-checkbox-circle-fill text-success' : 'ri-close-circle-line text-muted'"></i>
                          </td>
                          <td class="text-center">
                            <i [class]="perm.alterar ? 'ri-checkbox-circle-fill text-success' : 'ri-close-circle-line text-muted'"></i>
                          </td>
                          <td class="text-center">
                            <i [class]="perm.excluir ? 'ri-checkbox-circle-fill text-success' : 'ri-close-circle-line text-muted'"></i>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            }
          </div>
        </div>
      </div>
    </div>
  `,
})
export class MyAccountComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);

  readonly initialTab = input<'profile' | 'password' | 'permissions'>('profile');

  protected readonly activeTab = signal<'profile' | 'password' | 'permissions'>('profile');
  protected readonly reloading = signal(false);
  protected readonly savingProfile = signal(false);
  protected readonly uploadingAvatar = signal(false);
  protected readonly savingPassword = signal(false);
  protected readonly profileConflict = signal(false);

  protected readonly currentUser = this.authService.currentUser;
  protected readonly displayName = this.authService.displayName;
  protected readonly roleLabel = this.authService.roleLabel;
  protected readonly initials = this.authService.initials;
  protected readonly avatarUrl = this.authService.avatarUrl;
  protected readonly avatarRevision = this.authService.avatarRevision;
  protected readonly permissions = this.authService.permissions;
  protected readonly permissionsLoaded = this.authService.permissionsLoaded;

  protected readonly formattedCpf = computed(() => {
    const cpf = this.currentUser()?.cpf;
    return cpf ? formatCpf(cpf) : '—';
  });

  protected readonly profileForm = this.fb.group({
    nome: ['', [Validators.required, Validators.minLength(5)]],
    email: ['', [Validators.required, Validators.email]],
    imagem: [''],
  });

  protected readonly passwordForm = this.fb.group(
    {
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: [passwordMatchValidator] },
  );

  constructor() {
    effect(() => {
      this.activeTab.set(this.initialTab());
    });

    effect(() => {
      const user = this.currentUser();
      if (user) {
        this.profileForm.patchValue(
          {
            nome: user.nome ?? '',
            email: user.email ?? '',
            imagem: user.imagem ?? '',
          },
          { emitEvent: false },
        );
      }
    });
  }

  protected reloadProfile(): void {
    this.reloading.set(true);
    this.profileConflict.set(false);
    this.authService
      .loadUserSession()
      .pipe(finalize(() => this.reloading.set(false)))
      .subscribe(() => {
        this.toastService.info('Dados da conta atualizados.', 'Sessão');
      });
  }

  protected onAvatarSelected(file: File): void {
    this.uploadingAvatar.set(true);
    this.authService
      .uploadMyAvatar(file)
      .pipe(finalize(() => this.uploadingAvatar.set(false)))
      .subscribe({
        next: () => this.toastService.success('Foto de perfil atualizada com sucesso.'),
      });
  }

  protected saveProfile(): void {
    const user = this.currentUser();
    if (!user || this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    this.savingProfile.set(true);
    this.profileConflict.set(false);
    const { nome, email, imagem } = this.profileForm.getRawValue();

    this.authService
      .updateMyAccount({
        nome: nome.trim(),
        email: email.trim(),
        imagem: imagem.trim() || null,
        roleId: user.roleId ?? null,
        version: user.version,
      })
      .pipe(finalize(() => this.savingProfile.set(false)))
      .subscribe({
        next: () => {
          this.toastService.success('Dados cadastrais atualizados com sucesso.');
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse && parseHttpError(err).status === 409) {
            this.profileConflict.set(true);
          }
        },
      });
  }

  protected savePassword(): void {
    const user = this.currentUser();
    if (!user || this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    this.savingPassword.set(true);
    const { password } = this.passwordForm.getRawValue();

    this.authService
      .changeMyPassword({ password, version: user.version })
      .pipe(finalize(() => this.savingPassword.set(false)))
      .subscribe({
        next: () => {
          this.toastService.success(
            'Senha alterada com sucesso. Faça login novamente com a nova senha.',
            'Senha atualizada',
          );
          this.authService.logout(true).subscribe();
        },
      });
  }
}
