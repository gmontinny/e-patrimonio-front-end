import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { AccountProfile, formatCpf } from '../../../../core/auth/auth.model';
import { ParsedProblemDetail, parseBlobHttpError, parseHttpError } from '../../../../core/http/problem-detail.model';
import { ConfirmDialogService } from '../../../../core/services/confirm-dialog.service';
import { ToastService } from '../../../../core/services/toast.service';
import { LookupFieldComponent } from '../../../../shared/components/lookup/lookup-field.component';
import { LookupOption } from '../../../../shared/components/lookup/lookup.model';
import { ProblemAlertComponent } from '../../../../shared/components/problem-alert/problem-alert.component';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge.component';
import { HasPermissionDirective } from '../../../../shared/directives/has-permission.directive';
import { RelatorioService } from '../../../relatorios/relatorio.service';
import { BemItem, TermoItem } from '../../patrimonio.model';
import { PatrimonioService } from '../../patrimonio.service';

@Component({
  selector: 'app-bem-termos-tab',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    LookupFieldComponent,
    ProblemAlertComponent,
    StatusBadgeComponent,
    HasPermissionDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-problem-alert
      [problem]="problem()"
      (dismissed)="problem.set(null)"
      (reloadRequested)="load()"
    />

    <!-- Termo Vigente em Destaque + Versão Imprimível -->
    @if (termoVigente(); as vigente) {
      <div class="card border-success mb-3">
        <div class="card-header bg-success text-white py-2 d-flex justify-content-between align-items-center flex-wrap gap-2 no-print">
          <span class="fw-semibold fs-13">
            <i class="ri-file-check-line me-1" aria-hidden="true"></i> Termo de Responsabilidade Vigente (#{{ vigente.id }})
          </span>
          <div class="d-flex gap-2">
            <button
              *appHasPermission="'relatorios:READ'"
              type="button"
              class="btn btn-sm btn-light text-dark"
              [disabled]="emittingPdf()"
              (click)="emitirTermoPdf(false)"
            >
              @if (emittingPdf()) {
                <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
              } @else {
                <i class="ri-file-pdf-2-line me-1" aria-hidden="true"></i>
              }
              Emitir Termo (PDF)
            </button>
            <button
              *appHasPermission="'relatorios:READ'"
              type="button"
              class="btn btn-sm btn-outline-light"
              [disabled]="emittingPdf()"
              (click)="emitirTermoPdf(true)"
              title="Baixar PDF do Termo de Responsabilidade"
            >
              <i class="ri-download-2-line" aria-hidden="true"></i>
            </button>
            <button
              *appHasPermission="'patrimonio:UPDATE'"
              type="button"
              class="btn btn-sm btn-warning text-dark"
              [disabled]="saving()"
              (click)="encerrarVigente(vigente)"
            >
              <i class="ri-lock-line me-1" aria-hidden="true"></i> Encerrar Termo
            </button>
          </div>
        </div>

        <div class="card-body">
          <!-- Cabeçalho Oficial MT visível na impressão -->
          <div class="d-none d-print-flex align-items-center gap-3 border-bottom pb-3 mb-3">
            <img
              src="assets/images/brand-logos/brasao-mt.png"
              alt="Brasão Governo de Mato Grosso"
              style="width: 56px; height: 56px"
            />
            <div>
              <div class="fw-bold fs-16">GOVERNO DO ESTADO DE MATO GROSSO</div>
              <div class="fs-13">Sistema e-Patrimônio — Termo de Guarda e Responsabilidade</div>
            </div>
          </div>

          <div class="row g-3 fs-13">
            <div class="col-md-4">
              <div class="text-muted fs-12">Nº Patrimônio (Tombamento)</div>
              <div class="fw-bold">{{ bem().id }}</div>
            </div>
            <div class="col-md-4">
              <div class="text-muted fs-12">Guardião Responsável</div>
              <div class="fw-semibold">{{ userName(vigente.guardiaoUserId) }}</div>
            </div>
            <div class="col-md-4">
              <div class="text-muted fs-12">Data de Emissão</div>
              <div class="fw-medium">{{ vigente.dataEmissao || '—' }}</div>
            </div>
            <div class="col-md-6">
              <div class="text-muted fs-12">Material / Descrição</div>
              <div>{{ materialLabel() }}</div>
            </div>
            <div class="col-md-6">
              <div class="text-muted fs-12">Local de Alocação</div>
              <div>{{ localLabel() }}</div>
            </div>
          </div>

          <div class="d-none d-print-block mt-5 pt-4">
            <p class="fs-12 mb-5">
              Declaro que recebi o bem patrimonial acima especificado em perfeitas condições de uso,
              assumindo a responsabilidade pela sua guarda, conservação e comunicação de qualquer
              ocorrência ou movimentação.
            </p>
            <div class="row text-center mt-5">
              <div class="col-6">
                <div class="border-top pt-2 mx-4 fs-12">{{ userName(vigente.guardiaoUserId) }}<br />Guardião Responsável</div>
              </div>
              <div class="col-6">
                <div class="border-top pt-2 mx-4 fs-12">Responsável pelo Patrimônio</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    } @else if (!bem().statusBaixa) {
      <div *appHasPermission="'patrimonio:UPDATE'" class="card border mb-3 no-print">
        <div class="card-header bg-light py-2 fw-semibold fs-13">
          <i class="ri-file-add-line text-primary me-1" aria-hidden="true"></i>
          Emitir Novo Termo de Responsabilidade
        </div>
        <form [formGroup]="form" (ngSubmit)="emitir()" novalidate>
          <div class="card-body">
            <div class="row g-3 align-items-end">
              <div class="col-md-7">
                <label class="form-label fw-medium fs-13">Guardião (Usuário Responsável) *</label>
                <app-lookup-field
                  [options]="userOptions()"
                  modalTitle="Selecionar Guardião"
                  placeholder="Pesquisar usuário por nome ou CPF..."
                  formControlName="guardiaoUserId"
                  [invalid]="form.controls.guardiaoUserId.invalid && form.controls.guardiaoUserId.touched"
                />
              </div>

              <div class="col-md-3">
                <label class="form-label fw-medium fs-13">Data de Emissão</label>
                <input type="date" class="form-control" formControlName="dataEmissao" />
              </div>

              <div class="col-md-2 d-grid">
                <button type="submit" class="btn btn-primary" [disabled]="saving()">
                  Emitir Termo
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    }

    <div class="card border mb-0 no-print">
      <div class="card-header bg-light py-2 d-flex justify-content-between align-items-center">
        <span class="fw-semibold fs-13">Histórico de Guardiões e Termos ({{ termos().length }})</span>
        <button type="button" class="btn btn-light border btn-sm py-0 px-2" (click)="load()" [disabled]="loading()">
          <i class="ri-refresh-line" aria-hidden="true"></i>
        </button>
      </div>
      <div class="table-responsive">
        <table class="table table-sm table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th>Termo</th>
              <th>Guardião</th>
              <th>Emissão</th>
              <th>Encerramento</th>
              <th class="text-center">Situação</th>
            </tr>
          </thead>
          <tbody>
            @for (termo of termos(); track termo.id) {
              <tr>
                <td class="fw-medium">#{{ termo.id }}</td>
                <td>{{ userName(termo.guardiaoUserId) }}</td>
                <td>{{ termo.dataEmissao || '—' }}</td>
                <td>{{ termo.dataEncerramento || '—' }}</td>
                <td class="text-center">
                  <app-status-badge [status]="termo.situacao" />
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5" class="text-center py-4 text-muted">
                  Nenhum termo de responsabilidade emitido para este bem.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class BemTermosTabComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly patrimonioService = inject(PatrimonioService);
  private readonly relatorioService = inject(RelatorioService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toastService = inject(ToastService);

  readonly bem = input.required<BemItem>();
  readonly users = input<readonly AccountProfile[]>([]);
  readonly materialLabel = input('—');
  readonly localLabel = input('—');

  protected readonly termos = signal<readonly TermoItem[]>([]);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly emittingPdf = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);

  protected readonly userMap = computed(() => new Map(this.users().map((u) => [u.id, u])));

  protected readonly userOptions = computed<readonly LookupOption<AccountProfile>[]>(() =>
    this.users().map((u) => ({
      id: u.id,
      code: formatCpf(u.cpf),
      label: u.nome,
      subtitle: u.email,
      raw: u,
    })),
  );

  protected readonly termoVigente = computed(
    () => this.termos().find((t) => t.situacao === 'VIGENTE') ?? null,
  );

  protected readonly form = this.fb.group({
    guardiaoUserId: this.fb.control<string | null>(null, [Validators.required]),
    dataEmissao: [new Date().toISOString().slice(0, 10)],
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.problem.set(null);
    this.patrimonioService
      .listTermos(this.bem().id)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (list) => this.termos.set(list),
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected emitir(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const { guardiaoUserId, dataEmissao } = this.form.getRawValue();
    this.patrimonioService
      .emitirTermo(this.bem().id, {
        guardiaoUserId: guardiaoUserId as string,
        dataEmissao: dataEmissao || null,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.toastService.success('Termo de responsabilidade emitido.');
          this.form.reset({
            guardiaoUserId: null,
            dataEmissao: new Date().toISOString().slice(0, 10),
          });
          this.load();
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected async encerrarVigente(termo: TermoItem): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Encerrar Termo de Responsabilidade',
      text: `Deseja encerrar o termo vigente #${termo.id} sob guarda de ${this.userName(termo.guardiaoUserId)}?`,
      confirmButtonText: 'Sim, encerrar termo',
      danger: true,
    });
    if (!ok) {
      return;
    }

    this.saving.set(true);
    this.patrimonioService
      .encerrarTermoVigente(this.bem().id, {
        dataEncerramento: new Date().toISOString().slice(0, 10),
        version: termo.version,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.toastService.success('Termo encerrado com sucesso.');
          this.load();
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected emitirTermoPdf(directDownload: boolean): void {
    const bemId = this.bem().id;
    this.emittingPdf.set(true);
    this.problem.set(null);
    this.relatorioService
      .emitirTermoResponsabilidade(bemId, 'PDF', directDownload)
      .pipe(finalize(() => this.emittingPdf.set(false)))
      .subscribe({
        next: (file) =>
          this.relatorioService.presentFile(
            file,
            `Termo de Responsabilidade — Bem ${bemId}`,
            !directDownload,
          ),
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            void parseBlobHttpError(err).then((parsed) => this.problem.set(parsed));
          }
        },
      });
  }

  protected userName(userId: string): string {
    const u = this.userMap().get(userId);
    return u ? `${u.nome} (${formatCpf(u.cpf)})` : userId;
  }
}
