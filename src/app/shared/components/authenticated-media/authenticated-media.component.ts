import { HttpClient, HttpContext } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { SKIP_ERROR_TOAST } from '../../../core/http/problem-detail.model';

/**
 * Renderiza imagens protegidas por JWT carregando-as como Blob autenticado
 * (`URL.createObjectURL`) e revogando a URL automaticamente via `DestroyRef`.
 */
@Component({
  selector: 'app-authenticated-media',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
      }

      .auth-media-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }

      .auth-media-placeholder {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        user-select: none;
      }
    `,
  ],
  template: `
    @if (objectUrl(); as url) {
      <img [src]="url" [alt]="alt()" class="auth-media-img" [class]="imgClass()" />
    } @else if (loading()) {
      <div class="auth-media-placeholder bg-light text-muted">
        <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
      </div>
    } @else {
      <div
        class="auth-media-placeholder"
        [class]="placeholderClass()"
        [attr.aria-label]="alt()"
      >
        @if (fallbackText()) {
          <span class="fw-bold">{{ fallbackText() }}</span>
        } @else {
          <i [class]="fallbackIcon()" aria-hidden="true"></i>
        }
      </div>
    }
  `,
})
export class AuthenticatedMediaComponent {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);

  /** URL protegida por JWT (ex.: /api/v1/patrimonio/bens/PAT-01/imagem). */
  readonly src = input<string | null | undefined>(null);
  /** Alterar este contador força o recarregamento da mídia após upload/substituição. */
  readonly revision = input<number>(0);
  readonly alt = input('Imagem');
  readonly fallbackText = input<string | null>(null);
  readonly fallbackIcon = input('ri-image-line fs-24 text-muted');
  readonly imgClass = input('');
  readonly placeholderClass = input('bg-light text-muted');

  protected readonly objectUrl = signal<string | null>(null);
  protected readonly loading = signal(false);

  private activeSub: Subscription | null = null;
  private currentBlobUrl: string | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.activeSub?.unsubscribe();
      this.revokeCurrentUrl();
    });

    effect(() => {
      const url = this.src();
      this.revision(); // Track revision changes to refetch updated image
      this.loadImage(url);
    });
  }

  private loadImage(url: string | null | undefined): void {
    this.activeSub?.unsubscribe();
    this.activeSub = null;
    this.revokeCurrentUrl();

    if (!url || !url.trim()) {
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    const context = new HttpContext().set(SKIP_ERROR_TOAST, true);

    this.activeSub = this.http
      .get(url, { responseType: 'blob', context })
      .subscribe({
        next: (blob) => {
          this.loading.set(false);
          if (blob && blob.size > 0) {
            this.currentBlobUrl = URL.createObjectURL(blob);
            this.objectUrl.set(this.currentBlobUrl);
          }
        },
        error: () => {
          this.loading.set(false);
          this.revokeCurrentUrl();
        },
      });
  }

  private revokeCurrentUrl(): void {
    if (this.currentBlobUrl) {
      URL.revokeObjectURL(this.currentBlobUrl);
      this.currentBlobUrl = null;
    }
    this.objectUrl.set(null);
  }
}
