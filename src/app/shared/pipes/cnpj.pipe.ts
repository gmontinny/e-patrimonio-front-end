import { Pipe, PipeTransform } from '@angular/core';
import { formatCnpj } from '../validators/br.validators';

@Pipe({
  name: 'cnpj',
  standalone: true,
})
export class CnpjPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    if (!value) {
      return '—';
    }
    return formatCnpj(value);
  }
}
