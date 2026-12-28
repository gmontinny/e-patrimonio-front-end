import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  inject,
  signal,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';

@Component({
  selector: 'app-pdf-preview-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="modal-header bg-primary text-white py-2">
      <div class="d-flex align-items-center gap-2 overflow-hidden">
        <i class="ri-file-pdf-2-line fs-18 flex-shrink-0" aria-hidden="true"></i>
        <div class="text-truncate">
          <h5 class="modal-title fs-14 mb-0 text-truncate">{{ title() }}</h5>
          <div class="fs-11 opacity-75 text-truncate">{{ filename() }}</div>
        </div>
      </div>
      <button
        type="button"
        class="btn-close btn-close-white"
        aria-label="Fechar visualização"
        (click)="activeModal.dismiss()"
      ></button>
    </div>

    <div class="modal-body p-0 bg-dark bg-opacity-10">
      @if (safeUrl(); as url) {
        <iframe
          [src]="url"
          [title]="title()"
          class="w-100 border-0 d-block"
          style="height: 75vh; min-height: 460px;"
        ></iframe>
      } @else {
        <div class="text-center py-5 text-muted">
          Não foi possível preparar a visualização do documento PDF.
        </div>
      }
    </div>

    <div class="modal-footer py-2 d-flex justify-content-between flex-wrap gap-2">
      <small class="text-muted">
        Documento gerado pelo servidor (JasperReports 7.x • Governo de MT)
      </small>
      <div class="d-flex gap-2">
        <button type="button" class="btn btn-outline-primary btn-sm" (click)="openInNewTab()">
          <i class="ri-external-link-line me-1" aria-hidden="true"></i> Abrir em Nova Aba
        </button>
        <button type="button" class="btn btn-primary btn-sm" (click)="download()">
          <i class="ri-download-2-line me-1" aria-hidden="true"></i> Baixar PDF
        </button>
        <button type="button" class="btn btn-light border btn-sm" (click)="activeModal.close()">
          Fechar
        </button>
      </div>
    </div>
  `,
})
export class PdfPreviewModalComponent implements OnDestroy {
  protected readonly activeModal = inject(NgbActiveModal);
  private readonly sanitizer = inject(DomSanitizer);

  readonly title = signal('Visualização de Relatório (PDF)');
  readonly filename = signal('relatorio.pdf');
  protected readonly safeUrl = signal<SafeResourceUrl | null>(null);

  private objectUrl: string | null = null;
  private blob: Blob | null = null;

  initialize(blob: Blob, filename: string, title: string): void {
    this.revokeObjectUrl();
    this.blob = blob;
    this.filename.set(filename);
    this.title.set(title);
    this.objectUrl = URL.createObjectURL(blob);
    this.safeUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(this.objectUrl));
  }

  protected openInNewTab(): void {
    if (!this.blob) {
      return;
    }
    const tabUrl = URL.createObjectURL(this.blob);
    globalThis.window?.open(tabUrl, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(tabUrl), 60_000);
  }

  protected download(): void {
    if (!this.blob) {
      return;
    }
    const url = URL.createObjectURL(this.blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = this.filename();
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  ngOnDestroy(): void {
    this.revokeObjectUrl();
  }

  private revokeObjectUrl(): void {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
  }
}
