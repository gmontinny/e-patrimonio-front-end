import { Pipe, PipeTransform } from '@angular/core';
import { formatCpf } from '../../core/auth/auth.model';

@Pipe({
  name: 'cpf',
  standalone: true,
})
export class CpfPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    if (!value) {
      return '—';
    }
    return formatCpf(value);
  }
}
