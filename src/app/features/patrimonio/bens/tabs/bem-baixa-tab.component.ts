import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ParsedProblemDetail, parseHttpError } from '../../../../core/http/problem-detail.model';
import { ConfirmDialogService } from '../../../../core/services/confirm-dialog.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ProblemAlertComponent } from '../../../../shared/components/problem-alert/problem-alert.component';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge.component';
import { HasPermissionDirective } from '../../../../shared/directives/has-permission.directive';
import { BrlCurrencyPipe } from '../../../../shared/pipes/brl-currency.pipe';
import { InteligenciaService } from '../../../inteligencia/inteligencia.service';
import {
  BaixaItem,
  BemItem,
  MODALIDADES_BAIXA,
  ModalidadeBaixa,
} from '../../patrimonio.model';
import { PatrimonioService } from '../../patrimonio.service';

@Component({
  selector: 'app-bem-baixa-tab',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    ProblemAlertComponent,
    StatusBadgeComponent,
    HasPermissionDirective,
    BrlCurrencyPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-problem-alert
      [problem]="problem()"
      (dismissed)="problem.set(null)"
      (reloadRequested)="load()"
    />

    @if (baixa(); as b) {
      <div class="card border-danger mb-0">
        <div class="card-header bg-danger text-white py-2 d-flex justify-content-between align-items-center">
          <span class="fw-semibold fs-13">
            <i class="ri-archive-line me-1" aria-hidden="true"></i> Registro Formal de Baixa Patrimonial (#{{ b.id }})
          </span>
          <app-status-badge status="BAIXADO" />
        </div>
        <div class="card-body">
          <div class="row g-3 fs-13">
            <div class="col-md-4">
              <div class="text-muted fs-12">Modalidade</div>
              <div class="fw-semibold">{{ modalidadeLabel(b.modalidade) }}</div>
            </div>
            <div class="col-md-4">
              <div class="text-muted fs-12">Processo Administrativo</div>
              <div class="fw-medium">{{ b.processoAdministrativo || '—' }}</div>
            </div>
            <div class="col-md-4">
              <div class="text-muted fs-12">Valor Contábil Baixado</div>
              <div class="fw-bold text-danger">{{ b.valorContabilBaixado | brlCurrency }}</div>
            </div>
            <div class="col-md-4">
              <div class="text-muted fs-12">Data / Hora</div>
              <div>{{ b.data || '—' }} {{ b.hora || '' }}</div>
            </div>
            <div class="col-md-8">
              <div class="text-muted fs-12">Laudo / Ata</div>
              <div>{{ b.laudoAta || '—' }}</div>
            </div>
          </div>
        </div>
      </div>
    } @else {
      <div class="alert alert-warning fs-13 mb-3">
        <i class="ri-alert-line me-1" aria-hidden="true"></i>
        <strong>Atenção:</strong> A baixa patrimonial é irreversível e substitui a exclusão física.
        Após efetivada, edições, transferências e novas depreciações deste bem serão bloqueadas.
      </div>

      <div *appHasPermission="'patrimonio:UPDATE'" class="card border mb-0">
        <div class="card-header bg-light py-2 fw-semibold fs-13">
          Registrar Baixa Patrimonial Formal
        </div>
        <form [formGroup]="form" (ngSubmit)="registrarBaixa()" novalidate>
          <div class="card-body">
            <div class="row g-3">
              <div class="col-md-5">
                <label class="form-label fw-medium">Modalidade da Baixa *</label>
                <select class="form-select" formControlName="modalidade">
                  @for (m of modalidades; track m.value) {
                    <option [value]="m.value">{{ m.label }}</option>
                  }
                </select>
              </div>

              <div class="col-md-4">
                <label class="form-label fw-medium">Processo Administrativo *</label>
                <input
                  type="text"
                  class="form-control"
                  placeholder="Ex.: PROAD-2026/001234"
                  formControlName="processoAdministrativo"
                  [class.is-invalid]="
                    form.controls.processoAdministrativo.invalid &&
                    form.controls.processoAdministrativo.touched
                  "
                />
                <div class="invalid-feedback">Informe o número do processo administrativo.</div>
              </div>

              <div class="col-md-3">
                <label class="form-label fw-medium">Valor Contábil Baixado (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  class="form-control"
                  formControlName="valorContabilBaixado"
                />
              </div>

              <div class="col-md-12">
                <div class="d-flex justify-content-between align-items-center mb-1 flex-wrap gap-2">
                  <label class="form-label fw-medium mb-0">Laudo Técnico / Ata da Comissão *</label>
                  <button
                    *appHasPermission="'inteligencia:CREATE'"
                    type="button"
                    class="btn btn-outline-primary btn-sm py-0 px-2 fs-12"
                    [disabled]="generatingParecer()"
                    (click)="gerarRascunhoParecerIa()"
                  >
                    @if (generatingParecer()) {
                      <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                      Redigindo...
                    } @else {
                      <i class="ri-sparkling-2-line me-1" aria-hidden="true"></i> Gerar Rascunho de Parecer (IA)
                    }
                  </button>
                </div>
                <textarea
                  rows="5"
                  class="form-control"
                  placeholder="Descreva o parecer da comissão de avaliação/baixa..."
                  formControlName="laudoAta"
                  [class.is-invalid]="form.controls.laudoAta.invalid && form.controls.laudoAta.touched"
                ></textarea>
                <div class="invalid-feedback">Informe o laudo ou ata que fundamenta a baixa.</div>
              </div>
            </div>

            <div class="mt-4 d-flex justify-content-end">
              <button type="submit" class="btn btn-danger" [disabled]="saving()">
                @if (saving()) {
                  <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                }
                <i class="ri-archive-line me-1" aria-hidden="true"></i> Efetivar Baixa Patrimonial
              </button>
            </div>
          </div>
        </form>
      </div>
    }
  `,
})
export class BemBaixaTabComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly patrimonioService = inject(PatrimonioService);
  private readonly inteligenciaService = inject(InteligenciaService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toastService = inject(ToastService);

  readonly bem = input.required<BemItem>();
  readonly bemChanged = output<void>();

  protected readonly modalidades = MODALIDADES_BAIXA;
  protected readonly baixa = signal<BaixaItem | null>(null);
  protected readonly saving = signal(false);
  protected readonly generatingParecer = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);

  protected readonly form = this.fb.group({
    modalidade: this.fb.control<ModalidadeBaixa>('INUTILIZACAO', [Validators.required]),
    processoAdministrativo: ['', [Validators.required]],
    laudoAta: ['', [Validators.required]],
    valorContabilBaixado: this.fb.control<number | null>(0),
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.patrimonioService
      .getBaixa(this.bem().id)
      .pipe(catchError(() => of(null)))
      .subscribe((result) => this.baixa.set(result));
  }

  protected async registrarBaixa(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const ok = await this.confirmDialog.confirm({
      title: 'Confirmar Baixa Patrimonial',
      text: `Você está prestes a registrar a baixa definitiva do bem "${this.bem().id}". Edições, transferências e depreciações serão permanentemente bloqueadas.`,
      confirmButtonText: 'Sim, efetivar baixa',
      danger: true,
    });
    if (!ok) {
      return;
    }

    this.saving.set(true);
    this.problem.set(null);
    const val = this.form.getRawValue();

    this.patrimonioService
      .registrarBaixa(this.bem().id, {
        modalidade: val.modalidade,
        processoAdministrativo: val.processoAdministrativo.trim(),
        laudoAta: val.laudoAta.trim(),
        valorContabilBaixado:
          val.valorContabilBaixado !== null ? Number(val.valorContabilBaixado) : null,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (created) => {
          this.baixa.set(created);
          this.toastService.success('Baixa patrimonial registrada com sucesso.');
          this.bemChanged.emit();
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected gerarRascunhoParecerIa(): void {
    this.generatingParecer.set(true);
    this.problem.set(null);
    const val = this.form.getRawValue();
    this.inteligenciaService
      .gerarMinuta({
        tipo: 'PARECER_BAIXA',
        referenciaId: this.bem().id,
        observacoes: `Modalidade: ${val.modalidade}; Processo: ${val.processoAdministrativo || 'a informar'}.`,
      })
      .pipe(finalize(() => this.generatingParecer.set(false)))
      .subscribe({
        next: (res) => {
          this.form.controls.laudoAta.setValue(res.conteudoMarkdown);
          this.toastService.info(
            'Rascunho de parecer gerado pela IA — revise e edite antes de efetivar a baixa.',
          );
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected modalidadeLabel(mod: ModalidadeBaixa): string {
    return this.modalidades.find((m) => m.value === mod)?.label ?? mod;
  }
}
