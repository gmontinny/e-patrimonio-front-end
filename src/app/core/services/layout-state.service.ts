import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark';
export type MenuStyle = 'color' | 'light' | 'dark';
export type HeaderStyle = 'light' | 'dark' | 'color';
export type WidthStyle = 'fullwidth' | 'boxed';

export interface LayoutPreferences {
  themeMode: ThemeMode;
  menuStyle: MenuStyle;
  headerStyle: HeaderStyle;
  widthStyle: WidthStyle;
}

const STORAGE_KEY = 'epatrimonio-layout-state';

const DEFAULT_PREFERENCES: LayoutPreferences = {
  themeMode: 'light',
  menuStyle: 'color',
  headerStyle: 'light',
  widthStyle: 'fullwidth',
};

@Injectable({
  providedIn: 'root',
})
export class LayoutStateService {
  private readonly doc = inject(DOCUMENT);

  readonly preferences = signal<LayoutPreferences>(this.loadPreferences());
  readonly sidebarCollapsed = signal(false);
  readonly mobileMenuOpen = signal(false);

  constructor() {
    effect(() => {
      const prefs = this.preferences();
      const collapsed = this.sidebarCollapsed();
      const mobileOpen = this.mobileMenuOpen();
      this.applyToDom(prefs, collapsed, mobileOpen);
      this.savePreferences(prefs);
    });
  }

  toggleTheme(): void {
    this.preferences.update((current) => {
      const nextMode: ThemeMode = current.themeMode === 'light' ? 'dark' : 'light';
      return {
        ...current,
        themeMode: nextMode,
        headerStyle: nextMode === 'dark' ? 'dark' : 'light',
        menuStyle: nextMode === 'dark' ? 'dark' : 'color',
      };
    });
  }

  setThemeMode(themeMode: ThemeMode): void {
    this.preferences.update((current) => ({
      ...current,
      themeMode,
      headerStyle: themeMode === 'dark' ? 'dark' : 'light',
      menuStyle: themeMode === 'dark' ? 'dark' : current.menuStyle === 'dark' ? 'color' : current.menuStyle,
    }));
  }

  setMenuStyle(menuStyle: MenuStyle): void {
    this.preferences.update((current) => ({ ...current, menuStyle }));
  }

  setHeaderStyle(headerStyle: HeaderStyle): void {
    this.preferences.update((current) => ({ ...current, headerStyle }));
  }

  setWidthStyle(widthStyle: WidthStyle): void {
    this.preferences.update((current) => ({ ...current, widthStyle }));
  }

  toggleSidebar(): void {
    const win = this.doc.defaultView;
    const isMobile = win ? win.innerWidth < 992 : false;
    if (isMobile) {
      this.mobileMenuOpen.update((open) => !open);
    } else {
      this.sidebarCollapsed.update((collapsed) => !collapsed);
    }
  }

  closeMobileMenu(): void {
    if (this.mobileMenuOpen()) {
      this.mobileMenuOpen.set(false);
    }
  }

  reset(): void {
    this.preferences.set({ ...DEFAULT_PREFERENCES });
    this.sidebarCollapsed.set(false);
    this.mobileMenuOpen.set(false);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  private applyToDom(
    prefs: LayoutPreferences,
    collapsed: boolean,
    mobileOpen: boolean,
  ): void {
    const html = this.doc.documentElement;
    if (!html) {
      return;
    }

    html.setAttribute('data-nav-layout', 'vertical');
    html.setAttribute('data-vertical-style', 'overlay');
    html.setAttribute('data-theme-mode', prefs.themeMode);
    html.setAttribute('data-menu-styles', prefs.menuStyle);
    html.setAttribute('data-header-styles', prefs.headerStyle);
    html.setAttribute('data-width', prefs.widthStyle);

    const win = this.doc.defaultView;
    const isMobile = win ? win.innerWidth < 992 : false;

    if (isMobile) {
      html.setAttribute('data-toggled', mobileOpen ? 'open' : 'close');
    } else if (collapsed) {
      html.setAttribute('data-toggled', 'icon-overlay-close');
    } else {
      html.removeAttribute('data-toggled');
    }
  }

  private loadPreferences(): LayoutPreferences {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return { ...DEFAULT_PREFERENCES };
      }
      const parsed = JSON.parse(raw) as Partial<LayoutPreferences>;
      return {
        themeMode: parsed.themeMode === 'dark' ? 'dark' : 'light',
        menuStyle:
          parsed.menuStyle === 'light' || parsed.menuStyle === 'dark' || parsed.menuStyle === 'color'
            ? parsed.menuStyle
            : DEFAULT_PREFERENCES.menuStyle,
        headerStyle:
          parsed.headerStyle === 'light' || parsed.headerStyle === 'dark' || parsed.headerStyle === 'color'
            ? parsed.headerStyle
            : DEFAULT_PREFERENCES.headerStyle,
        widthStyle: parsed.widthStyle === 'boxed' ? 'boxed' : 'fullwidth',
      };
    } catch {
      return { ...DEFAULT_PREFERENCES };
    }
  }

  private savePreferences(prefs: LayoutPreferences): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage errors in restricted environments
    }
  }
}
