import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { LookupFieldComponent } from './lookup-field.component';
import { LookupOption } from './lookup.model';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, LookupFieldComponent],
  template: `
    <app-lookup-field
      [options]="options"
      [formControl]="control"
      modalTitle="Secretarias"
    />
  `,
})
class HostLookupComponent {
  readonly options: readonly LookupOption[] = [
    { id: 10, code: 'SEPLAG', label: 'Secretaria de Planejamento e Gestão' },
    { id: 20, code: 'SEFAZ', label: 'Secretaria de Fazenda' },
  ];
  readonly control = new FormControl<number | null>(10);
}

describe('LookupFieldComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostLookupComponent],
    }).compileComponents();
  });

  it('deve exibir código e descrição sincronizados com Reactive Forms e permitir limpar', () => {
    const fixture = TestBed.createComponent(HostLookupComponent);
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    expect(input.value).toBe('Secretaria de Planejamento e Gestão');
    expect(fixture.nativeElement.textContent).toContain('SEPLAG');

    const clearBtn = fixture.nativeElement.querySelector('button[aria-label="Limpar seleção"]') as HTMLButtonElement;
    clearBtn.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.control.value).toBeNull();
    expect(input.value).toBe('');
  });
});
