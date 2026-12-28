import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LayoutStateService } from '../../core/services/layout-state.service';
import { FooterComponent } from '../footer/footer.component';
import { HeaderComponent } from '../header/header.component';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { TapToTopComponent } from '../tap-to-top/tap-to-top.component';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [RouterOutlet, HeaderComponent, SidebarComponent, FooterComponent, TapToTopComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <app-header />
      <app-sidebar />

      <main class="main-content app-content">
        <div class="container-fluid py-3">
          <router-outlet />
        </div>
      </main>

      <app-footer />
    </div>

    <app-tap-to-top />

    <div
      id="responsive-overlay"
      [class.active]="mobileMenuOpen()"
      (click)="closeMobileMenu()"
    ></div>
  `,
})
export class MainLayoutComponent {
  private readonly layoutState = inject(LayoutStateService);

  protected readonly mobileMenuOpen = this.layoutState.mobileMenuOpen;

  protected closeMobileMenu(): void {
    this.layoutState.closeMobileMenu();
  }
}
