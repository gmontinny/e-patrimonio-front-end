import { Directive, HostListener, inject, input } from '@angular/core';
import { NgControl } from '@angular/forms';
import { formatCpf, stripNonDigits } from '../../core/auth/auth.model';
import { formatCnpj } from '../validators/br.validators';

export type DocumentMaskMode = 'cpf' | 'cnpj' | 'auto';

@Directive({
  selector: '[appCpfCnpjMask]',
  standalone: true,
})
export class CpfCnpjMaskDirective {
  private readonly ngControl = inject(NgControl, { optional: true, self: true });

  readonly appCpfCnpjMask = input<DocumentMaskMode>('auto');

  @HostListener('input', ['$event'])
  onInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const digits = stripNonDigits(inputEl.value);
    const mode = this.appCpfCnpjMask();

    const formatted =
      mode === 'cpf'
        ? formatCpf(digits)
        : mode === 'cnpj'
          ? formatCnpj(digits)
          : digits.length <= 11
            ? formatCpf(digits)
            : formatCnpj(digits);

    if (formatted !== inputEl.value) {
      inputEl.value = formatted;
    }
    this.ngControl?.control?.setValue(formatted, { emitEvent: false });
  }
}
