import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { AuthenticatedMediaComponent } from '../authenticated-media/authenticated-media.component';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const DEFAULT_MAX_BYTES = 2 * 1024 * 1024; // 2 MB

@Component({
  selector: 'app-image-upload',
  standalone: true,
  imports: [AuthenticatedMediaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .dropzone-box {
        border: 2px dashed rgba(27, 50, 129, 0.28);
        border-radius: 0.5rem;
        transition: border-color 0.15s ease, background-color 0.15s ease;
        cursor: pointer;
      }

      .dropzone-box.drag-active {
        border-color: var(--primary-color, #1b3281);
        background-color: rgba(27, 50, 129, 0.06);
      }

      .dropzone-box.is-disabled {
        cursor: not-allowed;
        opacity: 0.65;
      }
    `,
  ],
  template: `
    <div class="d-flex flex-column gap-2">
      <div
        class="dropzone-box p-3 d-flex align-items-center gap-3 flex-wrap"
        [class.drag-active]="dragging()"
        [class.is-disabled]="disabled() || uploading()"
        (dragover)="onDragOver($event)"
        (dragleave)="dragging.set(false)"
        (drop)="onDrop($event)"
        (click)="!disabled() && !uploading() && fileInput.click()"
      >
        <div
          class="border bg-light overflow-hidden flex-shrink-0"
          [class.rounded-circle]="rounded()"
          [class.rounded]="!rounded()"
          [style.width]="previewSize()"
          [style.height]="previewSize()"
        >
          @if (localPreviewUrl(); as preview) {
            <img [src]="preview" [alt]="label()" class="w-100 h-100 object-fit-cover d-block" />
          } @else {
            <app-authenticated-media
              class="w-100 h-100"
              [src]="currentImageUrl()"
              [revision]="revision()"
              [alt]="label()"
              [fallbackText]="fallbackText()"
              [fallbackIcon]="fallbackIcon()"
              [placeholderClass]="rounded() ? 'bg-primary text-white fs-20' : 'bg-light text-muted'"
            />
          }
        </div>

        <div class="flex-grow-1 min-w-0">
          <div class="fw-semibold fs-13 text-default">{{ label() }}</div>
          <div class="fs-11 text-muted mb-2">
            Arraste uma imagem ou clique para selecionar ({{ allowedLabel() }} • máx. {{ maxSizeMb() }} MB).
          </div>

          <div class="d-flex flex-wrap gap-2" (click)="$event.stopPropagation()">
            <button
              type="button"
              class="btn btn-outline-primary btn-sm"
              [disabled]="disabled() || uploading()"
              (click)="fileInput.click()"
            >
              @if (uploading()) {
                <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                Enviando...
              } @else {
                <i class="ri-upload-cloud-2-line me-1" aria-hidden="true"></i> Selecionar Imagem
              }
            </button>

            @if (allowRemove() && hasImage() && !disabled()) {
              <button
                type="button"
                class="btn btn-outline-danger btn-sm"
                [disabled]="uploading()"
                (click)="removeRequested.emit()"
              >
                <i class="ri-delete-bin-line me-1" aria-hidden="true"></i> Remover
              </button>
            }
          </div>
        </div>

        <input
          #fileInput
          type="file"
          class="d-none"
          accept="image/jpeg,image/png,image/webp"
          [disabled]="disabled() || uploading()"
          (change)="onFileInputChange($event)"
        />
      </div>

      @if (validationError(); as err) {
        <div class="text-danger fs-12">
          <i class="ri-error-warning-line me-1" aria-hidden="true"></i>{{ err }}
        </div>
      }
    </div>
  `,
})
export class ImageUploadComponent {
  private readonly destroyRef = inject(DestroyRef);

  readonly label = input('Foto do Registro');
  readonly currentImageUrl = input<string | null | undefined>(null);
  readonly revision = input<number>(0);
  readonly hasImage = input(false);
  readonly allowRemove = input(false);
  readonly disabled = input(false);
  readonly uploading = input(false);
  readonly rounded = input(false);
  readonly previewSize = input('88px');
  readonly fallbackText = input<string | null>(null);
  readonly fallbackIcon = input('ri-image-add-line fs-28 text-muted');
  readonly maxBytes = input(DEFAULT_MAX_BYTES);

  readonly fileSelected = output<File>();
  readonly removeRequested = output<void>();

  protected readonly dragging = signal(false);
  protected readonly validationError = signal<string | null>(null);
  protected readonly localPreviewUrl = signal<string | null>(null);

  private previewObjectUrl: string | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.clearLocalPreview());
  }

  protected maxSizeMb(): string {
    return (this.maxBytes() / (1024 * 1024)).toFixed(0);
  }

  protected allowedLabel(): string {
    return 'JPEG, PNG ou WEBP';
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    if (!this.disabled() && !this.uploading()) {
      this.dragging.set(true);
    }
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    if (this.disabled() || this.uploading()) {
      return;
    }
    const file = event.dataTransfer?.files?.item(0);
    if (file) {
      this.handleFile(file);
    }
  }

  protected onFileInputChange(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.item(0);
    inputEl.value = '';
    if (file) {
      this.handleFile(file);
    }
  }

  clearLocalPreview(): void {
    if (this.previewObjectUrl) {
      URL.revokeObjectURL(this.previewObjectUrl);
      this.previewObjectUrl = null;
    }
    this.localPreviewUrl.set(null);
  }

  private handleFile(file: File): void {
    this.validationError.set(null);

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      this.validationError.set('Formato não suportado. Envie apenas imagens JPEG, PNG ou WEBP.');
      return;
    }

    if (file.size > this.maxBytes()) {
      this.validationError.set(
        `A imagem excede o limite máximo permitido de ${this.maxSizeMb()} MB.`,
      );
      return;
    }

    this.clearLocalPreview();
    this.previewObjectUrl = URL.createObjectURL(file);
    this.localPreviewUrl.set(this.previewObjectUrl);
    this.fileSelected.emit(file);
  }
}
