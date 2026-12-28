import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { stripNonDigits } from '../../core/auth/auth.model';

export function isValidCpf(value: string | null | undefined): boolean {
  const digits = stripNonDigits(value);
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) {
    return false;
  }

  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(digits[i]) * (10 - i);
  }
  let remainder = (sum * 10) % 11;
  if (remainder === 10) {
    remainder = 0;
  }
  if (remainder !== Number(digits[9])) {
    return false;
  }

  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += Number(digits[i]) * (11 - i);
  }
  remainder = (sum * 10) % 11;
  if (remainder === 10) {
    remainder = 0;
  }
  return remainder === Number(digits[10]);
}

export function isValidCnpj(value: string | null | undefined): boolean {
  const digits = stripNonDigits(value);
  if (digits.length !== 14 || /^(\d)\1{13}$/.test(digits)) {
    return false;
  }

  const calcDigit = (base: string, weights: readonly number[]): number => {
    const sum = weights.reduce((acc, weight, idx) => acc + Number(base[idx]) * weight, 0);
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };

  const d1 = calcDigit(digits, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  if (d1 !== Number(digits[12])) {
    return false;
  }

  const d2 = calcDigit(digits, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return d2 === Number(digits[13]);
}

export function formatCnpj(value: string | null | undefined): string {
  const digits = stripNonDigits(value).slice(0, 14);
  if (digits.length <= 2) {
    return digits;
  }
  if (digits.length <= 5) {
    return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  }
  if (digits.length <= 8) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  }
  if (digits.length <= 12) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  }
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

export const cpfValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const raw = control.value as string | null | undefined;
  if (!raw || !stripNonDigits(raw)) {
    return null;
  }
  return isValidCpf(raw) ? null : { cpfInvalido: true };
};

export const cnpjValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const raw = control.value as string | null | undefined;
  if (!raw || !stripNonDigits(raw)) {
    return null;
  }
  return isValidCnpj(raw) ? null : { cnpjInvalido: true };
};

export const latitudeValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const val = control.value;
  if (val === null || val === undefined || val === '') {
    return null;
  }
  const num = Number(val);
  return Number.isFinite(num) && num >= -90 && num <= 90 ? null : { latitudeInvalida: true };
};

export const longitudeValidator: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const val = control.value;
  if (val === null || val === undefined || val === '') {
    return null;
  }
  const num = Number(val);
  return Number.isFinite(num) && num >= -180 && num <= 180 ? null : { longitudeInvalida: true };
};

export function coordenadaValidator(
  latField = 'latitude',
  lngField = 'longitude',
): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const latRaw = group.get(latField)?.value;
    const lngRaw = group.get(lngField)?.value;
    const hasLat = latRaw !== null && latRaw !== undefined && latRaw !== '';
    const hasLng = lngRaw !== null && lngRaw !== undefined && lngRaw !== '';

    if (!hasLat && !hasLng) {
      return null;
    }
    if (hasLat !== hasLng) {
      return { coordenadaIncompleta: true };
    }

    const lat = Number(latRaw);
    const lng = Number(lngRaw);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      return { latitudeInvalida: true };
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      return { longitudeInvalida: true };
    }
    return null;
  };
}

export function valorResidualValidator(
  valorAquisicaoField = 'valorAquisicao',
  valorResidualField = 'valorResidual',
): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const aquisicaoRaw = group.get(valorAquisicaoField)?.value;
    const residualRaw = group.get(valorResidualField)?.value;
    if (
      aquisicaoRaw === null ||
      aquisicaoRaw === undefined ||
      aquisicaoRaw === '' ||
      residualRaw === null ||
      residualRaw === undefined ||
      residualRaw === ''
    ) {
      return null;
    }

    const aquisicao = Number(aquisicaoRaw);
    const residual = Number(residualRaw);
    if (!Number.isFinite(aquisicao) || !Number.isFinite(residual)) {
      return null;
    }
    if (residual < 0) {
      return { valorResidualNegativo: true };
    }
    return residual < aquisicao ? null : { valorResidualMaiorOuIgualAquisicao: true };
  };
}

export const yearMonthValidator: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const raw = control.value as string | null | undefined;
  if (!raw) {
    return null;
  }
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(raw.trim()) ? null : { yearMonthInvalido: true };
};
