import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NgbActiveOffcanvas } from '@ng-bootstrap/ng-bootstrap';
import {
  HeaderStyle,
  LayoutStateService,
  MenuStyle,
  ThemeMode,
  WidthStyle,
} from '../../core/services/layout-state.service';

@Component({
  selector: 'app-switcher',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="offcanvas-header border-bottom d-block p-0">
      <div class="mt-accent-bar"></div>
      <div class="d-flex align-items-center justify-content-between px-3 py-3">
        <div>
          <h6 class="offcanvas-title fw-semibold mb-0">Aparência do Sistema</h6>
          <small class="text-muted">Padrão Institucional — Governo de MT</small>
        </div>
        <button
          type="button"
          class="btn-close"
          aria-label="Fechar painel de aparência"
          (click)="activeOffcanvas.dismiss()"
        ></button>
      </div>
    </div>

    <div class="offcanvas-body">
      <div class="mb-4">
        <p class="fw-semibold fs-13 mb-2 text-uppercase text-muted">Modo de Cor</p>
        <div class="row g-2">
          <div class="col-6">
            <button
              type="button"
              class="btn w-100 btn-sm"
              [class.btn-primary]="prefs().themeMode === 'light'"
              [class.btn-outline-secondary]="prefs().themeMode !== 'light'"
              (click)="setTheme('light')"
            >
              <i class="ri-sun-line me-1"></i> Claro
            </button>
          </div>
          <div class="col-6">
            <button
              type="button"
              class="btn w-100 btn-sm"
              [class.btn-primary]="prefs().themeMode === 'dark'"
              [class.btn-outline-secondary]="prefs().themeMode !== 'dark'"
              (click)="setTheme('dark')"
            >
              <i class="ri-moon-line me-1"></i> Escuro
            </button>
          </div>
        </div>
      </div>

      <div class="mb-4">
        <p class="fw-semibold fs-13 mb-2 text-uppercase text-muted">Barra Lateral (Menu)</p>
        <div class="row g-2">
          <div class="col-4">
            <button
              type="button"
              class="btn w-100 btn-sm"
              [class.btn-primary]="prefs().menuStyle === 'color'"
              [class.btn-outline-secondary]="prefs().menuStyle !== 'color'"
              (click)="setMenu('color')"
            >
              Azul MT
            </button>
          </div>
          <div class="col-4">
            <button
              type="button"
              class="btn w-100 btn-sm"
              [class.btn-primary]="prefs().menuStyle === 'light'"
              [class.btn-outline-secondary]="prefs().menuStyle !== 'light'"
              (click)="setMenu('light')"
            >
              Clara
            </button>
          </div>
          <div class="col-4">
            <button
              type="button"
              class="btn w-100 btn-sm"
              [class.btn-primary]="prefs().menuStyle === 'dark'"
              [class.btn-outline-secondary]="prefs().menuStyle !== 'dark'"
              (click)="setMenu('dark')"
            >
              Escura
            </button>
          </div>
        </div>
      </div>

      <div class="mb-4">
        <p class="fw-semibold fs-13 mb-2 text-uppercase text-muted">Cabeçalho</p>
        <div class="row g-2">
          <div class="col-4">
            <button
              type="button"
              class="btn w-100 btn-sm"
              [class.btn-primary]="prefs().headerStyle === 'light'"
              [class.btn-outline-secondary]="prefs().headerStyle !== 'light'"
              (click)="setHeader('light')"
            >
              Claro
            </button>
          </div>
          <div class="col-4">
            <button
              type="button"
              class="btn w-100 btn-sm"
              [class.btn-primary]="prefs().headerStyle === 'color'"
              [class.btn-outline-secondary]="prefs().headerStyle !== 'color'"
              (click)="setHeader('color')"
            >
              Azul MT
            </button>
          </div>
          <div class="col-4">
            <button
              type="button"
              class="btn w-100 btn-sm"
              [class.btn-primary]="prefs().headerStyle === 'dark'"
              [class.btn-outline-secondary]="prefs().headerStyle !== 'dark'"
              (click)="setHeader('dark')"
            >
              Escuro
            </button>
          </div>
        </div>
      </div>

      <div class="mb-4">
        <p class="fw-semibold fs-13 mb-2 text-uppercase text-muted">Largura do Conteúdo</p>
        <div class="row g-2">
          <div class="col-6">
            <button
              type="button"
              class="btn w-100 btn-sm"
              [class.btn-primary]="prefs().widthStyle === 'fullwidth'"
              [class.btn-outline-secondary]="prefs().widthStyle !== 'fullwidth'"
              (click)="setWidth('fullwidth')"
            >
              Tela Cheia
            </button>
          </div>
          <div class="col-6">
            <button
              type="button"
              class="btn w-100 btn-sm"
              [class.btn-primary]="prefs().widthStyle === 'boxed'"
              [class.btn-outline-secondary]="prefs().widthStyle !== 'boxed'"
              (click)="setWidth('boxed')"
            >
              Centralizado
            </button>
          </div>
        </div>
      </div>

      <div class="p-3 rounded border bg-light-subtle">
        <div class="fw-semibold fs-12 mb-2">Paleta Institucional Ativa (MT)</div>
        <div class="d-flex gap-2 align-items-center">
          <span class="rounded-circle d-inline-block" style="width: 22px; height: 22px; background: #1b3281" title="Azul Institucional MT (#1B3281)"></span>
          <span class="rounded-circle d-inline-block" style="width: 22px; height: 22px; background: #008b47" title="Verde Mato Grosso (#008B47)"></span>
          <span class="rounded-circle d-inline-block" style="width: 22px; height: 22px; background: #f2c200" title="Amarelo Dourado MT (#F2C200)"></span>
          <span class="rounded-circle d-inline-block border" style="width: 22px; height: 22px; background: #231f20" title="Grafite Institucional (#231F20)"></span>
        </div>
      </div>
    </div>

    <div class="offcanvas-footer border-top p-3 d-grid">
      <button type="button" class="btn btn-outline-danger btn-sm" (click)="resetDefaults()">
        <i class="ri-refresh-line me-1"></i> Restaurar Padrão Institucional
      </button>
    </div>
  `,
})
export class SwitcherComponent {
  protected readonly activeOffcanvas = inject(NgbActiveOffcanvas);
  private readonly layoutState = inject(LayoutStateService);

  protected readonly prefs = this.layoutState.preferences;

  protected setTheme(mode: ThemeMode): void {
    this.layoutState.setThemeMode(mode);
  }

  protected setMenu(style: MenuStyle): void {
    this.layoutState.setMenuStyle(style);
  }

  protected setHeader(style: HeaderStyle): void {
    this.layoutState.setHeaderStyle(style);
  }

  protected setWidth(style: WidthStyle): void {
    this.layoutState.setWidthStyle(style);
  }

  protected resetDefaults(): void {
    this.layoutState.reset();
  }
}
