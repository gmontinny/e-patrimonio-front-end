import { Injectable, signal } from '@angular/core';

export type ToastVariant = 'success' | 'danger' | 'warning' | 'info';

export interface ToastMessage {
  readonly id: number;
  readonly variant: ToastVariant;
  readonly title: string;
  readonly message: string;
  readonly delayMs: number;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
}

@Injectable({
  providedIn: 'root',
})
export class ToastService {
  private nextId = 1;
  readonly toasts = signal<readonly ToastMessage[]>([]);

  show(
    variant: ToastVariant,
    title: string,
    message: string,
    options?: { delayMs?: number; actionLabel?: string; onAction?: () => void },
  ): number {
    const id = this.nextId++;
    const delayMs = options?.delayMs ?? (variant === 'danger' ? 7000 : 4500);
    const toast: ToastMessage = {
      id,
      variant,
      title,
      message,
      delayMs,
      actionLabel: options?.actionLabel,
      onAction: options?.onAction,
    };

    this.toasts.update((list) => [...list.slice(-4), toast]);

    if (delayMs > 0) {
      setTimeout(() => this.dismiss(id), delayMs);
    }

    return id;
  }

  success(message: string, title = 'Operação concluída'): number {
    return this.show('success', title, message);
  }

  error(
    message: string,
    title = 'Erro',
    options?: { delayMs?: number; actionLabel?: string; onAction?: () => void },
  ): number {
    return this.show('danger', title, message, options);
  }

  warning(
    message: string,
    title = 'Atenção',
    options?: { delayMs?: number; actionLabel?: string; onAction?: () => void },
  ): number {
    return this.show('warning', title, message, options);
  }

  info(message: string, title = 'Informação'): number {
    return this.show('info', title, message);
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((item) => item.id !== id));
  }

  clear(): void {
    this.toasts.set([]);
  }
}
