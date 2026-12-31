import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgbDropdown, NgbDropdownItem, NgbDropdownMenu, NgbDropdownToggle, NgbOffcanvas } from '@ng-bootstrap/ng-bootstrap';
import { AuthService } from '../../core/auth/auth.service';
import { LayoutStateService } from '../../core/services/layout-state.service';
import { NavigationService } from '../../core/services/navigation.service';
import { ToastService } from '../../core/services/toast.service';
import { IaCopilotDrawerComponent } from '../../features/inteligencia/copilot/ia-copilot-drawer.component';
import { AuthenticatedMediaComponent } from '../../shared/components/authenticated-media/authenticated-media.component';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { SwitcherComponent } from '../switcher/switcher.component';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [
    RouterLink,
    NgbDropdown,
    NgbDropdownToggle,
    NgbDropdownMenu,
    NgbDropdownItem,
    AuthenticatedMediaComponent,
    HasPermissionDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .quick-search-dropdown {
        position: absolute;
        top: calc(100% + 4px);
        left: 0;
        right: 0;
        z-index: 1050;
        max-height: 280px;
        overflow-y: auto;
      }

      .header-search-bar {
        padding-inline-start: 2.25rem !important;
        padding-inline-end: 0.75rem !important;
        min-width: 240px;
      }
    `,
  ],
  template: `
    <header class="app-header sticky" id="header">
      <div class="main-header-container container-fluid">
        <div class="header-content-left">
          <div class="header-element">
            <div class="horizontal-logo">
              <a routerLink="/dashboard" class="header-logo brand-lockup text-decoration-none">
                <img
                  src="assets/images/brand-logos/brasao-mt.png"
                  alt="Brasão do Governo de Mato Grosso"
                  class="brand-crest brand-crest--sm rounded-2"
                />
                <span class="brand-text d-none d-sm-flex">
                  <span class="brand-title">e-Patrimônio</span>
                </span>
              </a>
            </div>
          </div>

          <div class="header-element mx-lg-0 mx-2">
            <a
              href="javascript:void(0);"
              aria-label="Alternar barra lateral"
              class="sidemenu-toggle header-link animated-arrow hor-toggle horizontal-navtoggle"
              (click)="toggleSidebar()"
            >
              <span></span>
            </a>
          </div>

          <div class="header-element header-search d-md-block d-none my-auto position-relative">
            <input
              type="search"
              class="header-search-bar form-control"
              id="header-search"
              placeholder="Buscar módulo ou tela..."
              autocomplete="off"
              [value]="searchTerm()"
              (input)="onSearchInput($event)"
              (focus)="searchOpen.set(true)"
              (blur)="closeSearchDelayed()"
            />
            <span class="header-search-icon border-0">
              <i class="ri-search-line"></i>
            </span>

            @if (searchOpen() && searchTerm().trim().length > 0) {
              <div class="quick-search-dropdown list-group shadow-sm">
                @for (item of filteredNavItems(); track item.path) {
                  <button
                    type="button"
                    class="list-group-item list-group-item-action d-flex align-items-center justify-content-between py-2"
                    (mousedown)="navigateTo(item.path)"
                  >
                    <span class="d-flex align-items-center gap-2">
                      <i [class]="item.icon + ' text-primary'"></i>
                      <span>{{ item.title }}</span>
                    </span>
                    <small class="text-muted">{{ item.group }}</small>
                  </button>
                } @empty {
                  <div class="list-group-item text-muted fs-12 py-2">
                    Nenhum módulo encontrado para "{{ searchTerm() }}"
                  </div>
                }
              </div>
            }
          </div>
        </div>

        <ul class="header-content-right">
          <li class="header-element d-none d-xl-flex align-items-center me-2">
            <span class="badge bg-primary-transparent text-primary border border-primary border-opacity-25 px-2 py-1">
              <i class="ri-government-line me-1"></i> Governo de MT
            </span>
          </li>

          <li *appHasPermission="'inteligencia:READ'" class="header-element d-flex align-items-center me-1">
            <button
              type="button"
              class="btn btn-outline-primary btn-sm py-1 px-2 fs-12 d-flex align-items-center gap-1"
              title="Abrir Assistente Patrimonial IA (Somente Leitura)"
              (click)="openCopilot()"
            >
              <i class="ri-sparkling-2-line fs-15" aria-hidden="true"></i>
              <span class="d-none d-md-inline">Copiloto IA</span>
            </button>
          </li>

          <li class="header-element header-theme-mode">
            <a
              href="javascript:void(0);"
              class="header-link layout-setting"
              [attr.aria-label]="isDarkMode() ? 'Ativar modo claro' : 'Ativar modo escuro'"
              (click)="toggleTheme()"
            >
              @if (isDarkMode()) {
                <i class="ri-sun-line header-link-icon fs-18"></i>
              } @else {
                <i class="ri-moon-line header-link-icon fs-18"></i>
              }
            </a>
          </li>

          <li class="header-element header-fullscreen d-none d-sm-block">
            <a
              href="javascript:void(0);"
              class="header-link"
              aria-label="Alternar tela cheia"
              (click)="toggleFullscreen()"
            >
              @if (isFullscreen()) {
                <i class="ri-fullscreen-exit-line header-link-icon fs-18"></i>
              } @else {
                <i class="ri-fullscreen-line header-link-icon fs-18"></i>
              }
            </a>
          </li>

          <li class="header-element dropdown" ngbDropdown placement="bottom-end">
            <a
              href="javascript:void(0);"
              class="header-link dropdown-toggle"
              id="mainHeaderProfile"
              ngbDropdownToggle
            >
              <div class="d-flex align-items-center gap-2">
                <span class="avatar avatar-sm avatar-rounded overflow-hidden bg-primary text-white fw-semibold p-0">
                  <app-authenticated-media
                    class="w-100 h-100"
                    [src]="userAvatarUrl()"
                    [revision]="userAvatarRevision()"
                    [alt]="userDisplayName()"
                    [fallbackText]="userInitials()"
                    placeholderClass="bg-primary text-white fs-12"
                  />
                </span>
                <div class="d-none d-lg-block text-start lh-sm">
                  <span class="d-block fw-semibold fs-13 text-default">{{ userDisplayName() }}</span>
                  <span class="d-block fs-11 text-muted">{{ userRoleLabel() }}</span>
                </div>
              </div>
            </a>

            <ul
              class="main-header-dropdown dropdown-menu pt-0 overflow-hidden header-profile-dropdown dropdown-menu-end"
              ngbDropdownMenu
              aria-labelledby="mainHeaderProfile"
            >
              <li class="px-3 py-2 border-bottom bg-light-subtle">
                <div class="fw-semibold fs-13 text-truncate">{{ userDisplayName() }}</div>
                @if (userEmail()) {
                  <div class="fs-11 text-muted text-truncate">{{ userEmail() }}</div>
                }
              </li>
              <li>
                <a class="dropdown-item d-flex align-items-center" ngbDropdownItem routerLink="/minha-conta">
                  <i class="ri-user-settings-line me-2 fs-16 text-primary"></i> Meu Cadastro
                </a>
              </li>
              <li>
                <a class="dropdown-item d-flex align-items-center" ngbDropdownItem routerLink="/minha-conta/senha">
                  <i class="ri-lock-password-line me-2 fs-16 text-primary"></i> Alterar Senha
                </a>
              </li>
              <li><hr class="dropdown-divider" /></li>
              <li>
                <button
                  type="button"
                  class="dropdown-item d-flex align-items-center text-danger"
                  ngbDropdownItem
                  (click)="onLogout()"
                >
                  <i class="ri-logout-box-r-line me-2 fs-16"></i> Sair
                </button>
              </li>
            </ul>
          </li>

          <li class="header-element">
            <a
              href="javascript:void(0);"
              class="header-link switcher-icon"
              aria-label="Personalizar aparência"
              (click)="openSwitcher()"
            >
              <i class="ri-settings-3-line header-link-icon fs-18"></i>
            </a>
          </li>
        </ul>
      </div>
    </header>
  `,
})
export class HeaderComponent {
  private readonly doc = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly offcanvas = inject(NgbOffcanvas);
  private readonly authService = inject(AuthService);
  private readonly layoutState = inject(LayoutStateService);
  private readonly navigationService = inject(NavigationService);
  private readonly toastService = inject(ToastService);

  protected readonly searchTerm = signal('');
  protected readonly searchOpen = signal(false);
  protected readonly isFullscreen = signal(false);
  protected readonly isDarkMode = computed(() => this.layoutState.preferences().themeMode === 'dark');
  protected readonly userDisplayName = this.authService.displayName;
  protected readonly userRoleLabel = this.authService.roleLabel;
  protected readonly userInitials = this.authService.initials;
  protected readonly userAvatarUrl = this.authService.avatarUrl;
  protected readonly userAvatarRevision = this.authService.avatarRevision;
  protected readonly userEmail = computed(() => this.authService.currentUser()?.email ?? '');

  protected readonly filteredNavItems = computed(() => {
    const query = this.searchTerm().trim().toLowerCase();
    if (!query) {
      return [];
    }
    return this.navigationService
      .searchableItems()
      .filter(
        (item) =>
          item.title.toLowerCase().includes(query) || item.group.toLowerCase().includes(query),
      )
      .slice(0, 6);
  });

  protected toggleSidebar(): void {
    this.layoutState.toggleSidebar();
  }

  protected toggleTheme(): void {
    this.layoutState.toggleTheme();
  }

  protected onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchTerm.set(input.value);
    this.searchOpen.set(true);
  }

  protected navigateTo(path: string): void {
    this.searchTerm.set('');
    this.searchOpen.set(false);
    void this.router.navigateByUrl(path);
  }

  protected closeSearchDelayed(): void {
    setTimeout(() => this.searchOpen.set(false), 150);
  }

  protected openSwitcher(): void {
    this.offcanvas.open(SwitcherComponent, { position: 'end' });
  }

  protected openCopilot(): void {
    this.offcanvas.open(IaCopilotDrawerComponent, { position: 'end' });
  }

  protected toggleFullscreen(): void {
    if (!this.doc.fullscreenElement) {
      this.doc.documentElement.requestFullscreen?.().then(() => this.isFullscreen.set(true)).catch(() => {});
    } else {
      this.doc.exitFullscreen?.().then(() => this.isFullscreen.set(false)).catch(() => {});
    }
  }

  protected onLogout(): void {
    this.authService.logout(true).subscribe(() => {
      this.toastService.info('Sessão encerrada com segurança.', 'Logout');
    });
  }
}
