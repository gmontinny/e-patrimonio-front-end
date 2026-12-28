import { Directive, HostListener, inject } from '@angular/core';
import { NgControl } from '@angular/forms';

@Directive({
  selector: '[appUppercase]',
  standalone: true,
})
export class UppercaseDirective {
  private readonly ngControl = inject(NgControl, { optional: true, self: true });

  @HostListener('input', ['$event'])
  onInput(event: Event): void {
    const input = event.target as HTMLInputElement | HTMLTextAreaElement;
    const upper = input.value.toUpperCase();
    if (upper !== input.value) {
      const start = input.selectionStart;
      const end = input.selectionEnd;
      input.value = upper;
      input.setSelectionRange?.(start, end);
    }
    this.ngControl?.control?.setValue(upper, { emitEvent: false });
  }
}
