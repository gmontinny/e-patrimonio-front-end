import { TestBed } from '@angular/core/testing';
import { ProblemAlertComponent } from './problem-alert.component';

describe('ProblemAlertComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProblemAlertComponent],
    }).compileComponents();
  });

  it('deve renderizar erros de campos RFC 9457 e botão de recarregar em conflito 409', () => {
    const fixture = TestBed.createComponent(ProblemAlertComponent);
    let reloaded = false;
    fixture.componentInstance.reloadRequested.subscribe(() => {
      reloaded = true;
    });

    fixture.componentRef.setInput('problem', {
      status: 409,
      slug: 'conflito-versao',
      title: 'Conflito de versão',
      detail: 'Registro alterado por outro usuário.',
      fields: [{ field: 'version', message: 'versão desatualizada' }],
      criticas: [],
      retryAfterSeconds: null,
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Conflito de versão');
    expect(fixture.nativeElement.textContent).toContain('versão desatualizada');

    const reloadBtn = fixture.nativeElement.querySelector('button.btn-warning') as HTMLButtonElement;
    reloadBtn.click();
    expect(reloaded).toBe(true);
  });
});
