import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { LayoutStateService } from './layout-state.service';

describe('LayoutStateService', () => {
  let service: LayoutStateService;
  let doc: Document;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(LayoutStateService);
    doc = TestBed.inject(DOCUMENT);
    TestBed.flushEffects();
  });

  it('deve iniciar com o padrão institucional MT (modo claro e barra lateral azul MT)', () => {
    expect(service.preferences()).toEqual({
      themeMode: 'light',
      menuStyle: 'color',
      headerStyle: 'light',
      widthStyle: 'fullwidth',
    });
    expect(doc.documentElement.getAttribute('data-theme-mode')).toBe('light');
    expect(doc.documentElement.getAttribute('data-menu-styles')).toBe('color');
  });

  it('deve alternar para modo escuro e atualizar os atributos no DOM', () => {
    service.toggleTheme();
    TestBed.flushEffects();

    expect(service.preferences().themeMode).toBe('dark');
    expect(doc.documentElement.getAttribute('data-theme-mode')).toBe('dark');
    expect(doc.documentElement.getAttribute('data-header-styles')).toBe('dark');
  });

  it('deve restaurar as preferências padrão ao chamar reset()', () => {
    service.setWidthStyle('boxed');
    service.toggleTheme();
    TestBed.flushEffects();

    service.reset();
    TestBed.flushEffects();

    expect(service.preferences().themeMode).toBe('light');
    expect(service.preferences().menuStyle).toBe('color');
    expect(service.preferences().widthStyle).toBe('fullwidth');
  });
});
