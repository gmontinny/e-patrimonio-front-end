import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ParsedProblemDetail, parseHttpError } from '../../../core/http/problem-detail.model';
import { ConfirmDialogService } from '../../../core/services/confirm-dialog.service';
import { ToastService } from '../../../core/services/toast.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { ProblemAlertComponent } from '../../../shared/components/problem-alert/problem-alert.component';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { BrlCurrencyPipe } from '../../../shared/pipes/brl-currency.pipe';
import { yearMonthValidator } from '../../../shared/validators/br.validators';
import {
  EnteItem,
  SecretariaItem,
  UnidadeGestoraItem,
} from '../../organizacao/organizacao.model';
import { OrganizacaoService } from '../../organizacao/organizacao.service';
import {
  ResumoDepreciacaoLoteItem,
  TabelaDepreciacaoPadraoItem,
} from '../patrimonio.model';
import { PatrimonioService } from '../patrimonio.service';

@Component({
  selector: 'app-depreciacao-lote',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    ProblemAlertComponent,
    HasPermissionDirective,
    BrlCurrencyPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      title="Fechamento Mensal de Depreciação em Lote"
      subtitle="Apuração mensal massiva por Unidade Gestora / Secretaria e Tabela Padrão de Vida Útil por Conta PCASP (NBC TSP 07)"
      [breadcrumbs]="[
        { label: 'Gestão Patrimonial' },
        { label: 'Ciclo de Vida' },
        { label: 'Depreciação em Lote' }
      ]"
    >
      <button type="button" class="btn btn-light border btn-sm" (click)="loadCatalogs()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar
      </button>
    </app-page-header>

    <app-problem-alert [problem]="problem()" (dismissed)="problem.set(null)" />

    <!-- Bloco 1: Execução do Fechamento Mensal em Lote -->
    <div class="card custom-card mb-3">
      <div class="card-header bg-primary text-white py-2">
        <span class="fw-semibold fs-13">
          <i class="ri-calculator-line me-1" aria-hidden="true"></i>
          Apurar Depreciação Mensal em Lote
        </span>
      </div>
      <form [formGroup]="loteForm" (ngSubmit)="executarLote()" novalidate>
        <div class="card-body">
          <div class="row g-3 align-items-end">
            <div class="col-md-3">
              <label class="form-label fs-13 fw-medium">Ente (para filtrar UGs)</label>
              <select class="form-select" formControlName="enteId" (change)="onLoteEnteChange()">
                <option [ngValue]="null">Selecione o ente...</option>
                @for (e of entes(); track e.id) {
                  <option [ngValue]="e.id">{{ e.nome }} ({{ e.uf }})</option>
                }
              </select>
            </div>

            <div class="col-md-3">
              <label class="form-label fs-13 fw-medium">Unidade Gestora *</label>
              <select
                class="form-select"
                formControlName="unidadeGestoraId"
                (change)="onLoteUgChange()"
                [class.is-invalid]="
                  loteForm.controls.unidadeGestoraId.invalid &&
                  loteForm.controls.unidadeGestoraId.touched
                "
              >
                <option [ngValue]="null">Selecione a UG...</option>
                @for (ug of unidades(); track ug.id) {
                  <option [ngValue]="ug.id">{{ ug.codigo }} — {{ ug.nome }}</option>
                }
              </select>
            </div>

            <div class="col-md-3">
              <label class="form-label fs-13 fw-medium">Secretaria (opcional)</label>
              <select class="form-select" formControlName="secretariaId">
                <option [ngValue]="null">Todas as secretarias da UG</option>
                @for (s of secretarias(); track s.id) {
                  <option [ngValue]="s.id">{{ s.sigla ? s.sigla + ' — ' + s.descricao : s.descricao }}</option>
                }
              </select>
            </div>

            <div class="col-md-3">
              <label class="form-label fs-13 fw-medium">Competência (YYYY-MM) *</label>
              <input
                type="month"
                class="form-control"
                formControlName="competencia"
                [class.is-invalid]="
                  loteForm.controls.competencia.invalid && loteForm.controls.competencia.touched
                "
              />
            </div>
          </div>

          <div class="mt-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
            <small class="text-muted">
              A operação é idempotente: bens já apurados na competência, bens baixados e bens não depreciáveis são contabilizados separadamente no resumo.
            </small>
            <button
              *appHasPermission="'patrimonio:UPDATE'"
              type="submit"
              class="btn btn-success btn-sm"
              [disabled]="runningLote()"
            >
              @if (runningLote()) {
                <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                Processando Fechamento...
              } @else {
                <i class="ri-play-circle-line me-1" aria-hidden="true"></i> Executar Fechamento Mensal
              }
            </button>
          </div>
        </div>
      </form>
    </div>

    <!-- Resultado do Lote -->
    @if (resumo(); as r) {
      <div class="card custom-card border-success mb-3">
        <div class="card-header bg-success text-white py-2 d-flex justify-content-between align-items-center flex-wrap gap-2">
          <span class="fw-semibold fs-13">
            <i class="ri-checkbox-circle-line me-1" aria-hidden="true"></i>
            Resumo do Fechamento — Competência {{ r.competencia }} (UG #{{ r.unidadeGestoraId }})
          </span>
          <span class="badge bg-white text-success fs-13">
            Total Depreciado: {{ r.valorTotalDepreciado | brlCurrency }}
          </span>
        </div>
        <div class="card-body">
          <div class="row g-3 text-center">
            <div class="col-6 col-md-2">
              <div class="p-2 rounded border bg-light-subtle">
                <div class="fs-20 fw-bold text-primary">{{ r.totalElegiveis }}</div>
                <div class="fs-11 text-muted">Elegíveis</div>
              </div>
            </div>
            <div class="col-6 col-md-2">
              <div class="p-2 rounded border bg-success-transparent">
                <div class="fs-20 fw-bold text-success">{{ r.apurados }}</div>
                <div class="fs-11 text-muted">Apurados Agora</div>
              </div>
            </div>
            <div class="col-6 col-md-2">
              <div class="p-2 rounded border bg-light-subtle">
                <div class="fs-20 fw-bold">{{ r.jaApurados }}</div>
                <div class="fs-11 text-muted">Já Apurados</div>
              </div>
            </div>
            <div class="col-6 col-md-2">
              <div class="p-2 rounded border bg-light-subtle">
                <div class="fs-20 fw-bold text-muted">{{ r.ignoradosNaoDepreciaveis }}</div>
                <div class="fs-11 text-muted">Não Depreciáveis</div>
              </div>
            </div>
            <div class="col-6 col-md-2">
              <div class="p-2 rounded border bg-light-subtle">
                <div class="fs-20 fw-bold text-danger">{{ r.ignoradosBaixados }}</div>
                <div class="fs-11 text-muted">Baixados</div>
              </div>
            </div>
            <div class="col-6 col-md-2">
              <div class="p-2 rounded border bg-warning-transparent">
                <div class="fs-20 fw-bold text-dark">{{ r.semParametro }}</div>
                <div class="fs-11 text-muted">Sem Parâmetro</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- Bloco 2: Tabela Padrão de Vida Útil por Conta PCASP -->
    <div class="card custom-card mb-0">
      <div class="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
        <span class="fw-semibold fs-14">
          <i class="ri-table-line text-primary me-1" aria-hidden="true"></i>
          Tabela Padrão de Vida Útil por Conta PCASP ({{ tabelasPadrao().length }})
        </span>
        <div class="d-flex align-items-center gap-2">
          <select
            class="form-select form-select-sm"
            style="min-width: 220px"
            [value]="filterTabelaEnteId() ?? ''"
            (change)="onTabelaEnteFilter($event)"
          >
            <option value="">Todos os Entes</option>
            @for (e of entes(); track e.id) {
              <option [value]="e.id">{{ e.nome }} ({{ e.uf }})</option>
            }
          </select>
          <button
            *appHasPermission="'patrimonio:UPDATE'"
            type="button"
            class="btn btn-outline-primary btn-sm text-nowrap"
            (click)="showTabelaForm.set(!showTabelaForm())"
          >
            <i class="ri-add-line me-1" aria-hidden="true"></i>
            {{ showTabelaForm() ? 'Ocultar' : 'Cadastrar / Atualizar Regra' }}
          </button>
        </div>
      </div>

      @if (showTabelaForm()) {
        <form [formGroup]="tabelaForm" (ngSubmit)="salvarTabelaPadrao()" novalidate class="p-3 border-bottom bg-light-subtle">
          <div class="row g-3 align-items-end">
            <div class="col-md-3">
              <label class="form-label fs-12 fw-medium">Ente *</label>
              <select class="form-select form-select-sm" formControlName="enteId">
                <option [ngValue]="null">Selecione...</option>
                @for (e of entes(); track e.id) {
                  <option [ngValue]="e.id">{{ e.nome }} ({{ e.uf }})</option>
                }
              </select>
            </div>
            <div class="col-md-3">
              <label class="form-label fs-12 fw-medium">Conta Contábil PCASP *</label>
              <input
                type="text"
                class="form-control form-control-sm"
                placeholder="Ex.: 1.2.3.1.1.01.02"
                formControlName="contaPcasp"
              />
            </div>
            <div class="col-md-2">
              <label class="form-label fs-12 fw-medium">Vida Útil (meses) *</label>
              <input type="number" min="1" class="form-control form-control-sm" formControlName="vidaUtilMeses" />
            </div>
            <div class="col-md-2">
              <label class="form-label fs-12 fw-medium">% Residual *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="99"
                class="form-control form-control-sm"
                formControlName="percentualResidual"
              />
            </div>
            <div class="col-md-2">
              <div class="form-check mb-2">
                <input
                  id="chk-depreciavel"
                  type="checkbox"
                  class="form-check-input"
                  formControlName="depreciavel"
                />
                <label for="chk-depreciavel" class="form-check-label fs-12 fw-medium">Depreciável</label>
              </div>
              <button type="submit" class="btn btn-primary btn-sm w-100" [disabled]="savingTabela()">
                @if (savingTabela()) {
                  <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                }
                Salvar Regra
              </button>
            </div>
          </div>
        </form>
      }

      <div class="table-responsive">
        <table class="table table-sm table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th>Ente</th>
              <th>Conta Contábil PCASP</th>
              <th class="text-end">Vida Útil (meses)</th>
              <th class="text-end">% Residual</th>
              <th class="text-center">Depreciável</th>
              <th class="text-end">Versão</th>
            </tr>
          </thead>
          <tbody>
            @for (row of tabelasPadrao(); track row.id) {
              <tr>
                <td>{{ enteName(row.enteId) }}</td>
                <td class="font-monospace fw-medium">{{ row.contaPcasp }}</td>
                <td class="text-end">{{ row.vidaUtilMeses }}</td>
                <td class="text-end">{{ row.percentualResidual }}%</td>
                <td class="text-center">
                  <span
                    class="badge"
                    [class.bg-success]="row.depreciavel"
                    [class.bg-secondary]="!row.depreciavel"
                  >
                    {{ row.depreciavel ? 'Sim' : 'Não' }}
                  </span>
                </td>
                <td class="text-end text-muted fs-12">v{{ row.version }}</td>
              </tr>
            } @empty {
              <tr>
                <td colspan="6" class="text-center py-4 text-muted">
                  Nenhuma tabela padrão de depreciação configurada para o filtro atual.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class DepreciacaoLoteComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly patrimonioService = inject(PatrimonioService);
  private readonly organizacaoService = inject(OrganizacaoService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toastService = inject(ToastService);

  protected readonly entes = signal<readonly EnteItem[]>([]);
  protected readonly unidades = signal<readonly UnidadeGestoraItem[]>([]);
  protected readonly secretarias = signal<readonly SecretariaItem[]>([]);
  protected readonly tabelasPadrao = signal<readonly TabelaDepreciacaoPadraoItem[]>([]);
  protected readonly resumo = signal<ResumoDepreciacaoLoteItem | null>(null);
  protected readonly filterTabelaEnteId = signal<number | null>(null);

  protected readonly loading = signal(false);
  protected readonly runningLote = signal(false);
  protected readonly savingTabela = signal(false);
  protected readonly showTabelaForm = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);

  protected readonly loteForm = this.fb.group({
    enteId: this.fb.control<number | null>(null),
    unidadeGestoraId: this.fb.control<number | null>(null, [Validators.required]),
    secretariaId: this.fb.control<number | null>(null),
    competencia: [
      new Date().toISOString().slice(0, 7),
      [Validators.required, yearMonthValidator],
    ],
  });

  protected readonly tabelaForm = this.fb.group({
    enteId: this.fb.control<number | null>(null, [Validators.required]),
    contaPcasp: ['', [Validators.required]],
    vidaUtilMeses: [60, [Validators.required, Validators.min(1)]],
    percentualResidual: [10, [Validators.required, Validators.min(0), Validators.max(99)]],
    depreciavel: [true],
  });

  ngOnInit(): void {
    this.loadCatalogs();
  }

  protected loadCatalogs(): void {
    this.loading.set(true);
    this.problem.set(null);

    forkJoin({
      entes: this.organizacaoService
        .listEntes()
        .pipe(catchError(() => of([] as readonly EnteItem[]))),
      secretarias: this.organizacaoService
        .listSecretarias()
        .pipe(catchError(() => of([] as readonly SecretariaItem[]))),
      tabelas: this.patrimonioService
        .listTabelasDepreciacaoPadrao(this.filterTabelaEnteId())
        .pipe(catchError(() => of([] as readonly TabelaDepreciacaoPadraoItem[]))),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe((res) => {
        this.entes.set(res.entes);
        this.secretarias.set(res.secretarias);
        this.tabelasPadrao.set(res.tabelas);

        if (res.entes.length > 0 && !this.loteForm.controls.enteId.value) {
          const firstEnteId = res.entes[0].id;
          this.loteForm.controls.enteId.setValue(firstEnteId);
          this.tabelaForm.controls.enteId.setValue(firstEnteId);
          this.loadUnidades(firstEnteId);
        }
      });
  }

  protected onLoteEnteChange(): void {
    const enteId = this.loteForm.controls.enteId.value;
    this.loteForm.controls.unidadeGestoraId.setValue(null);
    this.loteForm.controls.secretariaId.setValue(null);
    if (enteId) {
      this.loadUnidades(enteId);
    } else {
      this.unidades.set([]);
    }
    this.loadSecretariasByUg(null);
  }

  protected onLoteUgChange(): void {
    const ugId = this.loteForm.controls.unidadeGestoraId.value;
    this.loteForm.controls.secretariaId.setValue(null);
    this.loadSecretariasByUg(ugId);
  }

  private loadSecretariasByUg(ugId: number | null): void {
    this.organizacaoService
      .listSecretarias(ugId)
      .pipe(catchError(() => of([] as readonly SecretariaItem[])))
      .subscribe((list) => this.secretarias.set(list));
  }

  protected onTabelaEnteFilter(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.filterTabelaEnteId.set(val ? Number(val) : null);
    this.patrimonioService
      .listTabelasDepreciacaoPadrao(this.filterTabelaEnteId())
      .pipe(catchError(() => of([] as readonly TabelaDepreciacaoPadraoItem[])))
      .subscribe((list) => this.tabelasPadrao.set(list));
  }

  protected async executarLote(): Promise<void> {
    if (this.loteForm.invalid) {
      this.loteForm.markAllAsTouched();
      return;
    }

    const val = this.loteForm.getRawValue();
    const ok = await this.confirmDialog.confirm({
      title: 'Executar Fechamento Mensal em Lote',
      text: `Confirmar a apuração da competência ${val.competencia} para a Unidade Gestora #${val.unidadeGestoraId}?`,
      confirmButtonText: 'Sim, apurar lote',
    });
    if (!ok) {
      return;
    }

    this.runningLote.set(true);
    this.problem.set(null);

    this.patrimonioService
      .apurarDepreciacaoLote({
        unidadeGestoraId: val.unidadeGestoraId as number,
        competencia: val.competencia,
        secretariaId: val.secretariaId,
      })
      .pipe(finalize(() => this.runningLote.set(false)))
      .subscribe({
        next: (summary) => {
          this.resumo.set(summary);
          this.toastService.success(
            `Fechamento ${summary.competencia} concluído: ${summary.apurados} bem(ns) apurado(s).`,
          );
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected salvarTabelaPadrao(): void {
    if (this.tabelaForm.invalid) {
      this.tabelaForm.markAllAsTouched();
      return;
    }

    this.savingTabela.set(true);
    this.problem.set(null);
    const val = this.tabelaForm.getRawValue();

    this.patrimonioService
      .salvarTabelaDepreciacaoPadrao({
        enteId: val.enteId as number,
        contaPcasp: val.contaPcasp.trim(),
        vidaUtilMeses: Number(val.vidaUtilMeses),
        percentualResidual: Number(val.percentualResidual),
        depreciavel: val.depreciavel,
      })
      .pipe(finalize(() => this.savingTabela.set(false)))
      .subscribe({
        next: () => {
          this.toastService.success('Tabela padrão de depreciação salva com sucesso.');
          this.showTabelaForm.set(false);
          this.loadCatalogs();
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected enteName(enteId: number): string {
    const e = this.entes().find((item) => item.id === enteId);
    return e ? `${e.nome} (${e.uf})` : `Ente #${enteId}`;
  }

  private loadUnidades(enteId: number): void {
    this.organizacaoService
      .listUnidadesGestoras(enteId)
      .pipe(catchError(() => of([] as readonly UnidadeGestoraItem[])))
      .subscribe((list) => this.unidades.set(list));
  }
}
