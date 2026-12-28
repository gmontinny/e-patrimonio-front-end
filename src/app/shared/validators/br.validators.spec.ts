import { FormControl, FormGroup } from '@angular/forms';
import { BrlCurrencyPipe } from '../pipes/brl-currency.pipe';
import { CnpjPipe } from '../pipes/cnpj.pipe';
import { CpfPipe } from '../pipes/cpf.pipe';
import { YearMonthPipe } from '../pipes/year-month.pipe';
import {
  cnpjValidator,
  coordenadaValidator,
  cpfValidator,
  valorResidualValidator,
  yearMonthValidator,
} from './br.validators';

describe('Validadores e Pipes BR', () => {
  it('deve validar CPF com dígitos verificadores reais', () => {
    expect(cpfValidator(new FormControl('52998224725'))).toBeNull();
    expect(cpfValidator(new FormControl('529.982.247-25'))).toBeNull();
    expect(cpfValidator(new FormControl('111.111.111-11'))).toEqual({ cpfInvalido: true });
    expect(cpfValidator(new FormControl('529.982.247-00'))).toEqual({ cpfInvalido: true });
  });

  it('deve validar CNPJ com dígitos verificadores reais', () => {
    expect(cnpjValidator(new FormControl('03507415000144'))).toBeNull();
    expect(cnpjValidator(new FormControl('03.507.415/0001-44'))).toBeNull();
    expect(cnpjValidator(new FormControl('00.000.000/0000-00'))).toEqual({ cnpjInvalido: true });
    expect(cnpjValidator(new FormControl('03.507.415/0001-99'))).toEqual({ cnpjInvalido: true });
  });

  it('deve validar par de coordenadas SRID 4326', () => {
    const group = new FormGroup(
      {
        latitude: new FormControl<number | null>(-15.6014),
        longitude: new FormControl<number | null>(-56.0979),
      },
      { validators: [coordenadaValidator()] },
    );
    expect(group.valid).toBe(true);

    group.patchValue({ latitude: -95 });
    expect(group.errors).toEqual({ latitudeInvalida: true });

    group.patchValue({ latitude: -15.6, longitude: null });
    expect(group.errors).toEqual({ coordenadaIncompleta: true });
  });

  it('deve exigir valorResidual estritamente menor que valorAquisicao', () => {
    const group = new FormGroup(
      {
        valorAquisicao: new FormControl(5000),
        valorResidual: new FormControl(500),
      },
      { validators: [valorResidualValidator()] },
    );
    expect(group.valid).toBe(true);

    group.patchValue({ valorResidual: 5000 });
    expect(group.errors).toEqual({ valorResidualMaiorOuIgualAquisicao: true });

    group.patchValue({ valorResidual: -10 });
    expect(group.errors).toEqual({ valorResidualNegativo: true });
  });

  it('deve validar competência YYYY-MM', () => {
    expect(yearMonthValidator(new FormControl('2026-04'))).toBeNull();
    expect(yearMonthValidator(new FormControl('2026-13'))).toEqual({ yearMonthInvalido: true });
    expect(yearMonthValidator(new FormControl('04/2026'))).toEqual({ yearMonthInvalido: true });
  });

  it('deve formatar CPF, CNPJ, moeda BRL e YearMonth pelos pipes', () => {
    expect(new CpfPipe().transform('52998224725')).toBe('529.982.247-25');
    expect(new CnpjPipe().transform('03507415000144')).toBe('03.507.415/0001-44');
    expect(new BrlCurrencyPipe().transform(1250.5)).toContain('1.250,50');
    expect(new YearMonthPipe().transform('2026-04')).toBe('Abr/2026');
    expect(new YearMonthPipe().transform('2026-04', 'numeric')).toBe('04/2026');
  });
});
