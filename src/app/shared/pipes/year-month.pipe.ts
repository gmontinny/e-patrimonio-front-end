import { Pipe, PipeTransform } from '@angular/core';

const MONTHS_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
] as const;

@Pipe({
  name: 'yearMonth',
  standalone: true,
})
export class YearMonthPipe implements PipeTransform {
  transform(value: string | null | undefined, format: 'short' | 'numeric' = 'short'): string {
    if (!value) {
      return '—';
    }
    const match = /^(\d{4})-(\d{2})$/.exec(value.trim());
    if (!match) {
      return value;
    }
    const [, year, monthStr] = match;
    const monthIndex = Number.parseInt(monthStr, 10) - 1;
    if (monthIndex < 0 || monthIndex > 11) {
      return value;
    }
    return format === 'numeric' ? `${monthStr}/${year}` : `${MONTHS_PT[monthIndex]}/${year}`;
  }
}
