import { Injectable } from '@angular/core';
import Swal, { SweetAlertIcon } from 'sweetalert2';

export interface ConfirmDialogOptions {
  readonly title: string;
  readonly text: string;
  readonly confirmButtonText?: string;
  readonly cancelButtonText?: string;
  readonly icon?: SweetAlertIcon;
  readonly danger?: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class ConfirmDialogService {
  async confirm(options: ConfirmDialogOptions): Promise<boolean> {
    const result = await Swal.fire({
      title: options.title,
      text: options.text,
      icon: options.icon ?? (options.danger ? 'warning' : 'question'),
      showCancelButton: true,
      confirmButtonText: options.confirmButtonText ?? 'Confirmar',
      cancelButtonText: options.cancelButtonText ?? 'Cancelar',
      confirmButtonColor: options.danger ? '#c62828' : '#1b3281',
      cancelButtonColor: '#6c757d',
      reverseButtons: true,
      focusCancel: Boolean(options.danger),
    });

    return result.isConfirmed;
  }

  confirmDelete(entityLabel: string): Promise<boolean> {
    return this.confirm({
      title: 'Confirmar exclusão',
      text: `Deseja realmente remover ${entityLabel}? Esta operação não poderá ser desfeita.`,
      confirmButtonText: 'Sim, remover',
      danger: true,
    });
  }

  async promptReason(options: {
    readonly title: string;
    readonly text: string;
    readonly inputPlaceholder?: string;
    readonly confirmButtonText?: string;
    readonly danger?: boolean;
  }): Promise<string | null> {
    const result = await Swal.fire<string>({
      title: options.title,
      text: options.text,
      input: 'textarea',
      inputPlaceholder: options.inputPlaceholder ?? 'Informe a justificativa...',
      showCancelButton: true,
      confirmButtonText: options.confirmButtonText ?? 'Confirmar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: options.danger ? '#c62828' : '#1b3281',
      cancelButtonColor: '#6c757d',
      reverseButtons: true,
      inputValidator: (value) => {
        if (!value || !value.trim()) {
          return 'Informe uma justificativa para prosseguir.';
        }
        return null;
      },
    });

    return result.isConfirmed ? (result.value?.trim() ?? null) : null;
  }
}
