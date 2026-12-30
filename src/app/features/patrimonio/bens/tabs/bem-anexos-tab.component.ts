import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  input,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { finalize } from 'rxjs';
import {
  ParsedProblemDetail,
  parseBlobHttpError,
  parseHttpError,
} from '../../../../core/http/problem-detail.model';
import { ConfirmDialogService } from '../../../../core/services/confirm-dialog.service';
import { ToastService } from '../../../../core/services/toast.service';
import { PdfPreviewModalComponent } from '../../../../shared/components/pdf-preview-modal/pdf-preview-modal.component';
import { ProblemAlertComponent } from '../../../../shared/components/problem-alert/problem-alert.component';
import { HasPermissionDirective } from '../../../../shared/directives/has-permission.directive';
import {
  AnexoItem,
  BemItem,
  TIPOS_ANEXO,
  TIPOS_ANEXO_PROBATORIOS,
  TipoAnexo,
} from '../../patrimonio.model';
import { PatrimonioService } from '../../patrimonio.service';

const ALLOWED_ANEXO_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const MAX_ANEXO_BYTES = 10 * 1024 * 1024; // 10 MB

@Component({
  selector: 'app-bem-anexos-tab',
  standalone: true,
  imports: [ReactiveFormsModule, ProblemAlertComponent, HasPermissionDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-problem-alert
      [problem]="problem()"
      (dismissed)="problem.set(null)"
      (reloadRequested)="load()"
    />

    <!-- Upload de Novo Anexo (Silo S3) -->
    @if (!bem().statusBaixa) {
      <div *appHasPermission="'patrimonio:UPDATE'" class="card border mb-3">
        <div class="card-header bg-light py-2 d-flex justify-content-between align-items-center flex-wrap gap-2">
          <span class="fw-semibold fs-13">
            <i class="ri-attachment-2 text-primary me-1" aria-hidden="true"></i>
            Enviar Documento ou Foto Adicional (Silo S3)
          </span>
          <small class="text-muted">PDF, JPEG, PNG ou WEBP • máx. 10 MB</small>
        </div>

        <form [formGroup]="form" (ngSubmit)="submitUpload()" novalidate>
          <div class="card-body">
            <div class="row g-3 align-items-end">
              <div class="col-md-4">
                <label class="form-label fw-medium fs-13">Classificação do Anexo *</label>
                <select class="form-select form-select-sm" formControlName="tipoAnexo">
                  @for (t of tiposAnexo; track t.value) {
                    <option [value]="t.value">{{ t.label }}</option>
                  }
                </select>
              </div>

              <div class="col-md-4">
                <label class="form-label fw-medium fs-13">Descrição Complementar</label>
                <input
                  type="text"
                  class="form-control form-control-sm"
                  placeholder="Ex.: NF-e 45920 emitida em 10/01/2026"
                  formControlName="descricao"
                />
              </div>

              <div class="col-md-4">
                <label class="form-label fw-medium fs-13">Arquivo *</label>
                <input
                  #fileInput
                  type="file"
                  class="form-control form-control-sm"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  (change)="onFileSelected($event)"
                />
              </div>
            </div>

            @if (fileValidationError(); as err) {
              <div class="text-danger fs-12 mt-2">
                <i class="ri-error-warning-line me-1" aria-hidden="true"></i>{{ err }}
              </div>
            }

            <div class="mt-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
              <div class="fs-11 text-muted">
                <i class="ri-shield-keyhole-line me-1 text-primary" aria-hidden="true"></i>
                Anexos probatórios (Laudo de Baixa, B.O., Termo Assinado) são imutáveis após o envio.
              </div>
              <button
                type="submit"
                class="btn btn-primary btn-sm"
                [disabled]="uploading() || !selectedFile()"
              >
                @if (uploading()) {
                  <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                  Enviando...
                } @else {
                  <i class="ri-upload-2-line me-1" aria-hidden="true"></i> Anexar Documento
                }
              </button>
            </div>
          </div>
        </form>
      </div>
    } @else {
      <div class="alert alert-warning fs-13 mb-3">
        <i class="ri-lock-line me-1" aria-hidden="true"></i>
        Bem baixado: novos uploads e exclusões de anexos estão bloqueados para preservação probatória.
      </div>
    }

    <!-- Listagem de Anexos & Dossiê PDF Unificado -->
    <div class="card border mb-0">
      <div class="card-header bg-light py-2 d-flex justify-content-between align-items-center flex-wrap gap-2">
        <span class="fw-semibold fs-13">
          Documentos Anexados ({{ anexos().length }})
        </span>
        <div class="d-flex gap-2">
          <button
            type="button"
            class="btn btn-outline-primary btn-sm"
            [disabled]="generatingDossie() || anexos().length === 0"
            (click)="gerarDossiePdf(false)"
          >
            @if (generatingDossie()) {
              <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
              Montando Dossiê...
            } @else {
              <i class="ri-file-pdf-2-line me-1" aria-hidden="true"></i> Gerar Dossiê PDF Unificado
            }
          </button>
          <button
            type="button"
            class="btn btn-light border btn-sm"
            (click)="load()"
            [disabled]="loading()"
            title="Recarregar anexos"
          >
            <i class="ri-refresh-line" aria-hidden="true"></i>
          </button>
        </div>
      </div>

      <div class="table-responsive">
        <table class="table table-sm table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th>Tipo</th>
              <th>Arquivo / Descrição</th>
              <th>Tamanho</th>
              <th>Integridade (SHA-256)</th>
              <th>Enviado em</th>
              <th class="text-end">Ações</th>
            </tr>
          </thead>
          <tbody>
            @if (loading()) {
              <tr>
                <td colspan="6" class="text-center py-4 text-muted">
                  Carregando documentos anexados...
                </td>
              </tr>
            } @else {
              @for (item of anexos(); track item.id) {
                <tr>
                  <td>
                    <span
                      class="badge"
                      [class.bg-warning]="isProbatorio(item.tipoAnexo)"
                      [class.text-dark]="isProbatorio(item.tipoAnexo)"
                      [class.bg-primary-transparent]="!isProbatorio(item.tipoAnexo)"
                      [class.text-primary]="!isProbatorio(item.tipoAnexo)"
                    >
                      {{ tipoLabel(item.tipoAnexo) }}
                    </span>
                  </td>
                  <td>
                    <div class="fw-medium fs-13">{{ item.nomeOriginal }}</div>
                    @if (item.descricao) {
                      <div class="fs-11 text-muted">{{ item.descricao }}</div>
                    }
                  </td>
                  <td class="text-nowrap fs-12">{{ formatBytes(item.tamanhoBytes) }}</td>
                  <td>
                    @if (item.sha256) {
                      <button
                        type="button"
                        class="btn btn-link btn-sm p-0 text-decoration-none font-monospace fs-11"
                        title="Copiar SHA-256 completo"
                        (click)="copyHash(item.sha256)"
                      >
                        {{ item.sha256.slice(0, 12) }}…
                        <i class="ri-file-copy-line ms-1" aria-hidden="true"></i>
                      </button>
                    } @else {
                      <span class="text-muted fs-12">—</span>
                    }
                  </td>
                  <td class="text-nowrap fs-12">{{ formatDate(item.uploadedAt) }}</td>
                  <td class="text-end text-nowrap">
                    <button
                      type="button"
                      class="btn btn-sm btn-outline-primary me-1 py-0 px-2"
                      [disabled]="actingId() === item.id"
                      title="Visualizar documento"
                      (click)="visualizarAnexo(item)"
                    >
                      <i class="ri-eye-line" aria-hidden="true"></i>
                    </button>
                    <button
                      type="button"
                      class="btn btn-sm btn-light border me-1 py-0 px-2"
                      [disabled]="actingId() === item.id"
                      title="Baixar arquivo original"
                      (click)="baixarAnexo(item)"
                    >
                      <i class="ri-download-2-line" aria-hidden="true"></i>
                    </button>
                    @if (canDelete(item)) {
                      <button
                        *appHasPermission="'patrimonio:DELETE'"
                        type="button"
                        class="btn btn-sm btn-outline-danger py-0 px-2"
                        [disabled]="actingId() === item.id"
                        title="Remover anexo"
                        (click)="removerAnexo(item)"
                      >
                        <i class="ri-delete-bin-line" aria-hidden="true"></i>
                      </button>
                    } @else {
                      <span
                        class="badge bg-light text-muted border fs-10"
                        title="Anexos probatórios ou de bens baixados não podem ser excluídos"
                      >
                        <i class="ri-lock-line" aria-hidden="true"></i> Protegido
                      </span>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="text-center py-4 text-muted">
                    Nenhum documento ou foto adicional anexado a este bem patrimonial.
                  </td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class BemAnexosTabComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly patrimonioService = inject(PatrimonioService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);

  readonly bem = input.required<BemItem>();

  protected readonly tiposAnexo = TIPOS_ANEXO;
  protected readonly anexos = signal<readonly AnexoItem[]>([]);
  protected readonly selectedFile = signal<File | null>(null);
  protected readonly fileValidationError = signal<string | null>(null);
  protected readonly loading = signal(false);
  protected readonly uploading = signal(false);
  protected readonly generatingDossie = signal(false);
  protected readonly actingId = signal<number | null>(null);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);

  protected readonly form = this.fb.group({
    tipoAnexo: this.fb.control<TipoAnexo>('NOTA_FISCAL', [Validators.required]),
    descricao: [''],
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.problem.set(null);
    this.patrimonioService
      .listAnexos(this.bem().id)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (list) => this.anexos.set(list),
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected onFileSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.item(0) ?? null;
    this.fileValidationError.set(null);
    this.selectedFile.set(null);

    if (!file) {
      return;
    }

    if (!ALLOWED_ANEXO_TYPES.has(file.type)) {
      this.fileValidationError.set(
        'Formato inválido. Envie apenas documentos PDF ou imagens JPEG, PNG ou WEBP.',
      );
      inputEl.value = '';
      return;
    }

    if (file.size > MAX_ANEXO_BYTES) {
      this.fileValidationError.set('O arquivo excede o limite máximo de 10 MB.');
      inputEl.value = '';
      return;
    }

    this.selectedFile.set(file);
  }

  protected submitUpload(): void {
    const file = this.selectedFile();
    if (!file || this.form.invalid || this.bem().statusBaixa) {
      return;
    }

    this.uploading.set(true);
    this.problem.set(null);
    const { tipoAnexo, descricao } = this.form.getRawValue();

    this.patrimonioService
      .uploadAnexo(this.bem().id, tipoAnexo, file, descricao)
      .pipe(finalize(() => this.uploading.set(false)))
      .subscribe({
        next: () => {
          this.toastService.success('Documento anexado com sucesso no Silo S3.');
          this.selectedFile.set(null);
          this.form.patchValue({ descricao: '' });
          this.load();
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected visualizarAnexo(item: AnexoItem): void {
    this.actingId.set(item.id);
    this.problem.set(null);
    this.patrimonioService
      .downloadAnexo(this.bem().id, item.id, false, item.nomeOriginal)
      .pipe(finalize(() => this.actingId.set(null)))
      .subscribe({
        next: (file) => {
          if (file.contentType.includes('pdf') || item.nomeOriginal.toLowerCase().endsWith('.pdf')) {
            const modalRef = this.modalService.open(PdfPreviewModalComponent, {
              size: 'xl',
              centered: true,
            });
            const instance = modalRef.componentInstance as PdfPreviewModalComponent;
            instance.initialize(file.blob, file.filename, `${this.tipoLabel(item.tipoAnexo)} — ${item.nomeOriginal}`);
          } else {
            const url = URL.createObjectURL(file.blob);
            globalThis.window?.open(url, '_blank', 'noopener');
            setTimeout(() => URL.revokeObjectURL(url), 60_000);
          }
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            void parseBlobHttpError(err).then((parsed) => this.problem.set(parsed));
          }
        },
      });
  }

  protected baixarAnexo(item: AnexoItem): void {
    this.actingId.set(item.id);
    this.problem.set(null);
    this.patrimonioService
      .downloadAnexo(this.bem().id, item.id, true, item.nomeOriginal)
      .pipe(finalize(() => this.actingId.set(null)))
      .subscribe({
        next: (file) => {
          const url = URL.createObjectURL(file.blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = file.filename;
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            void parseBlobHttpError(err).then((parsed) => this.problem.set(parsed));
          }
        },
      });
  }

  protected gerarDossiePdf(directDownload: boolean): void {
    const bemId = this.bem().id;
    this.generatingDossie.set(true);
    this.problem.set(null);

    this.patrimonioService
      .downloadDossiePdf(bemId, directDownload)
      .pipe(finalize(() => this.generatingDossie.set(false)))
      .subscribe({
        next: (file) => {
          if (directDownload) {
            const url = URL.createObjectURL(file.blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = file.filename;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          } else {
            const modalRef = this.modalService.open(PdfPreviewModalComponent, {
              size: 'xl',
              centered: true,
            });
            const instance = modalRef.componentInstance as PdfPreviewModalComponent;
            instance.initialize(file.blob, file.filename, `Dossiê PDF Unificado — Bem ${bemId}`);
          }
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            void parseBlobHttpError(err).then((parsed) => this.problem.set(parsed));
          }
        },
      });
  }

  protected async removerAnexo(item: AnexoItem): Promise<void> {
    if (!this.canDelete(item)) {
      return;
    }

    const ok = await this.confirmDialog.confirm({
      title: 'Remover Anexo',
      text: `Deseja remover o documento "${item.nomeOriginal}"?`,
      confirmButtonText: 'Sim, remover',
      danger: true,
    });
    if (!ok) {
      return;
    }

    this.actingId.set(item.id);
    this.patrimonioService
      .removeAnexo(this.bem().id, item.id, item.version)
      .pipe(finalize(() => this.actingId.set(null)))
      .subscribe({
        next: () => {
          this.toastService.success('Anexo removido.');
          this.load();
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected isProbatorio(tipo: string): boolean {
    return TIPOS_ANEXO_PROBATORIOS.has(tipo);
  }

  protected canDelete(item: AnexoItem): boolean {
    return !this.bem().statusBaixa && !this.isProbatorio(item.tipoAnexo);
  }

  protected tipoLabel(tipo: string): string {
    return TIPOS_ANEXO.find((t) => t.value === tipo)?.label.replace(' (Probatório)', '') ?? tipo;
  }

  protected formatBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  protected formatDate(iso?: string | null): string {
    if (!iso) return '—';
    const dt = new Date(iso);
    return Number.isNaN(dt.getTime()) ? iso : dt.toLocaleString('pt-BR');
  }

  protected copyHash(hash: string): void {
    void navigator.clipboard?.writeText(hash).then(() => {
      this.toastService.info('SHA-256 copiado para a área de transferência.');
    });
  }
}
