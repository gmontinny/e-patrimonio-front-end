import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { NgbTooltip } from '@ng-bootstrap/ng-bootstrap';
import { LayoutStateService } from '../../core/services/layout-state.service';
import { NavItem, NavigationService } from '../../core/services/navigation.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, NgbTooltip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside class="app-sidebar sticky" id="sidebar" aria-label="Menu principal">
      <div class="main-sidebar-header">
        <a routerLink="/dashboard" class="header-logo brand-lockup text-decoration-none" (click)="onNavigate()">
          <img
            src="assets/images/brand-logos/brasao-mt.png"
            alt="Brasão do Governo do Estado de Mato Grosso"
            class="brand-crest rounded-2"
          />
          <span class="brand-text">
            <span class="brand-title">e-Patrimônio</span>
            <span class="brand-subtitle">GOVERNO DE MATO GROSSO</span>
          </span>
        </a>
      </div>

      <div class="main-sidebar" id="sidebar-scroll">
        <nav class="main-menu-container nav nav-pills flex-column sub-open">
          <ul class="main-menu" style="display: block">
            @for (item of menuItems(); track item.id) {
              @if (item.type === 'category') {
                <li class="slide__category">
                  <span class="category-name">{{ item.title }}</span>
                </li>
              } @else if (item.type === 'link' && item.path) {
                <li
                  class="slide"
                  [ngbTooltip]="isCollapsed() ? item.title : null"
                  placement="end"
                >
                  <a
                    class="side-menu__item"
                    [routerLink]="item.path"
                    routerLinkActive="active"
                    (click)="onNavigate()"
                  >
                    @if (item.icon) {
                      <i class="side-menu__icon" [class]="item.icon"></i>
                    }
                    <span class="side-menu__label">{{ item.title }}</span>
                  </a>
                </li>
              } @else if (item.type === 'sub' && item.children?.length) {
                <li
                  class="slide has-sub"
                  [class.open]="isGroupOpen(item)"
                  [class.active]="isGroupActive(item)"
                >
                  <a
                    href="javascript:void(0);"
                    class="side-menu__item"
                    [class.active]="isGroupActive(item)"
                    [attr.aria-expanded]="isGroupOpen(item)"
                    (click)="toggleGroup(item.id)"
                  >
                    @if (item.icon) {
                      <i class="side-menu__icon" [class]="item.icon"></i>
                    }
                    <span class="side-menu__label">{{ item.title }}</span>
                    <i class="ri-arrow-down-s-line side-menu__angle"></i>
                  </a>

                  <ul
                    class="slide-menu child1"
                    [class.active]="isGroupOpen(item)"
                    [style.display]="isGroupOpen(item) ? 'block' : 'none'"
                  >
                    <li class="slide side-menu__label1">
                      <a href="javascript:void(0);">{{ item.title }}</a>
                    </li>
                    @for (child of item.children; track child.id) {
                      @if (child.path) {
                        <li class="slide">
                          <a
                            class="side-menu__item"
                            [routerLink]="child.path"
                            routerLinkActive="active"
                            (click)="onNavigate()"
                          >
                            {{ child.title }}
                          </a>
                        </li>
                      }
                    }
                  </ul>
                </li>
              }
            }
          </ul>
        </nav>
      </div>
    </aside>
  `,
})
export class SidebarComponent {
  private readonly router = inject(Router);
  private readonly navigationService = inject(NavigationService);
  private readonly layoutState = inject(LayoutStateService);

  protected readonly menuItems = this.navigationService.menuItems;
  protected readonly isCollapsed = this.layoutState.sidebarCollapsed;
  private readonly currentUrl = signal(this.router.url);
  private readonly expandedGroups = signal<ReadonlySet<string>>(new Set());

  private readonly activeGroupIds = computed(() => {
    const url = this.currentUrl();
    const active = new Set<string>();
    for (const item of this.menuItems()) {
      if (item.children?.some((child) => child.path && url.startsWith(child.path))) {
        active.add(item.id);
      }
    }
    return active;
  });

  constructor() {
    this.syncActiveGroupWithRoute(this.router.url);
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((event) => {
        this.currentUrl.set(event.urlAfterRedirects);
        this.syncActiveGroupWithRoute(event.urlAfterRedirects);
      });
  }

  protected toggleGroup(groupId: string): void {
    this.expandedGroups.update((current) => {
      const next = new Set(current);
      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }
      return next;
    });
  }

  protected isGroupOpen(item: NavItem): boolean {
    return this.expandedGroups().has(item.id);
  }

  protected isGroupActive(item: NavItem): boolean {
    return this.activeGroupIds().has(item.id);
  }

  protected onNavigate(): void {
    this.layoutState.closeMobileMenu();
  }

  private syncActiveGroupWithRoute(url: string): void {
    for (const item of this.menuItems()) {
      if (item.children?.some((child) => child.path && url.startsWith(child.path))) {
        this.expandedGroups.update((current) => new Set(current).add(item.id));
      }
    }
  }
}
