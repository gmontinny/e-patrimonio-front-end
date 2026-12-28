import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import ApexCharts from 'apexcharts';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ParsedProblemDetail, parseHttpError } from '../../../../core/http/problem-detail.model';
import { ToastService } from '../../../../core/services/toast.service';
import { ProblemAlertComponent } from '../../../../shared/components/problem-alert/problem-alert.component';
import { HasPermissionDirective } from '../../../../shared/directives/has-permission.directive';
import { BrlCurrencyPipe } from '../../../../shared/pipes/brl-currency.pipe';
import { YearMonthPipe } from '../../../../shared/pipes/year-month.pipe';
import { valorResidualValidator, yearMonthValidator } from '../../../../shared/validators/br.validators';
import {
  BemItem,
  LancamentoDepreciacaoItem,
  ParametroDepreciacaoItem,
} from '../../patrimonio.model';
import { PatrimonioService } from '../../patrimonio.service';

@Component({
  selector: 'app-bem-depreciacao-tab',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    ProblemAlertComponent,
    HasPermissionDirective,
    BrlCurrencyPipe,
    YearMonthPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-problem-alert
      [problem]="problem()"
      (dismissed)="problem.set(null)"
      (reloadRequested)="loadAll()"
    />

    <!-- KPIs Contábeis NBC TSP 07 -->
    <div class="row g-3 mb-3">
      <div class="col-md-3">
        <div class="p-3 rounded border bg-light-subtle h-100">
          <div class="text-muted fs-12">Valor de Aquisição</div>
          <div class="fs-18 fw-bold text-primary mt-1">{{ parametros()?.valorAquisicao | brlCurrency }}</div>
        </div>
      </div>
      <div class="col-md-3">
        <div class="p-3 rounded border bg-light-subtle h-100">
          <div class="text-muted fs-12">Valor Residual</div>
          <div class="fs-18 fw-bold mt-1">{{ parametros()?.valorResidual | brlCurrency }}</div>
        </div>
      </div>
      <div class="col-md-3">
        <div class="p-3 rounded border bg-light-subtle h-100">
          <div class="text-muted fs-12">Depreciação Acumulada</div>
          <div class="fs-18 fw-bold text-warning mt-1">{{ depreciacaoAcumulada() | brlCurrency }}</div>
        </div>
      </div>
      <div class="col-md-3">
        <div class="p-3 rounded border bg-light-subtle h-100">
          <div class="text-muted fs-12">Valor Contábil Líquido</div>
          <div class="fs-18 fw-bold text-success mt-1">{{ valorContabilLiquido() | brlCurrency }}</div>
        </div>
      </div>
    </div>

    <div class="row g-3 mb-3">
      <!-- Configuração de Parâmetros -->
      <div class="col-xl-7">
        <div class="card border h-100 mb-0">
          <div class="card-header bg-light py-2 fw-semibold fs-13">
            <i class="ri-settings-4-line text-primary me-1" aria-hidden="true"></i>
            Parâmetros de Depreciação (NBC TSP 07 / Linear)
          </div>
          <form [formGroup]="paramForm" (ngSubmit)="saveParametros()" novalidate>
            <div class="card-body">
              <div class="row g-3">
                <div class="col-md-6">
                  <label class="form-label fs-13 fw-medium">Valor de Aquisição (R$) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    class="form-control"
                    formControlName="valorAquisicao"
                    [class.is-invalid]="paramForm.controls.valorAquisicao.invalid && paramForm.controls.valorAquisicao.touched"
                  />
                </div>
                <div class="col-md-6">
                  <label class="form-label fs-13 fw-medium">Valor Residual (R$) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    class="form-control"
                    formControlName="valorResidual"
                    [class.is-invalid]="
                      (paramForm.controls.valorResidual.invalid || paramForm.errors?.['valorResidualMaiorOuIgualAquisicao']) &&
                      paramForm.controls.valorResidual.touched
                    "
                  />
                  @if (paramForm.errors?.['valorResidualMaiorOuIgualAquisicao']) {
                    <small class="text-danger">Valor residual deve ser menor que o valor de aquisição.</small>
                  }
                </div>
                <div class="col-md-6">
                  <label class="form-label fs-13 fw-medium">Vida Útil (meses) *</label>
                  <input
                    type="number"
                    min="1"
                    class="form-control"
                    formControlName="vidaUtilMeses"
                  />
                </div>
                <div class="col-md-6">
                  <label class="form-label fs-13 fw-medium">Início da Depreciação *</label>
                  <input type="date" class="form-control" formControlName="inicioDepreciacao" />
                </div>
              </div>

              @if (!bem().statusBaixa) {
                <div class="mt-3 d-flex justify-content-end">
                  <button
                    *appHasPermission="'patrimonio:UPDATE'"
                    type="submit"
                    class="btn btn-primary btn-sm"
                    [disabled]="savingParams()"
                  >
                    <i class="ri-save-line me-1" aria-hidden="true"></i> Salvar Parâmetros
                  </button>
                </div>
              }
            </div>
          </form>
        </div>
      </div>

      <!-- Apurar Competência -->
      <div class="col-xl-5">
        <div class="card border h-100 mb-0">
          <div class="card-header bg-light py-2 fw-semibold fs-13">
            <i class="ri-calculator-line text-success me-1" aria-hidden="true"></i>
            Apuração Mensal de Competência
          </div>
          <form [formGroup]="apurarForm" (ngSubmit)="apurar()" novalidate>
            <div class="card-body">
              <p class="text-muted fs-12 mb-3">
                Informe a competência no formato <code>YYYY-MM</code> para contabilizar a quota mensal
                de depreciação deste bem.
              </p>
              <div class="mb-3">
                <label class="form-label fs-13 fw-medium">Competência (YYYY-MM) *</label>
                <input
                  type="text"
                  class="form-control"
                  placeholder="2026-12"
                  maxlength="7"
                  formControlName="competencia"
                  [class.is-invalid]="apurarForm.controls.competencia.invalid && apurarForm.controls.competencia.touched"
                />
                <div class="invalid-feedback">Informe uma competência válida no formato YYYY-MM.</div>
              </div>

              @if (!bem().statusBaixa) {
                <button
                  *appHasPermission="'patrimonio:UPDATE'"
                  type="submit"
                  class="btn btn-success btn-sm w-100"
                  [disabled]="apurando() || !parametros()"
                >
                  @if (apurando()) {
                    <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                  }
                  <i class="ri-play-circle-line me-1" aria-hidden="true"></i> Apurar Competência
                </button>
              } @else {
                <div class="alert alert-warning fs-12 mb-0 py-2">
                  Depreciação bloqueada para bem baixado.
                </div>
              }
            </div>
          </form>
        </div>
      </div>
    </div>

    <!-- Gráfico ApexCharts: Curva Simulada x Apurada -->
    @if (simulacao().length > 0 || historico().length > 0) {
      <div class="card border mb-3">
        <div class="card-header bg-light py-2 fw-semibold fs-13">
          <i class="ri-line-chart-line text-primary me-1" aria-hidden="true"></i>
          Curva de Valor Contábil Líquido (Simulado × Apurado)
        </div>
        <div class="card-body">
          <div #chartHost style="min-height: 280px"></div>
        </div>
      </div>
    }

    <!-- Tabela de Lançamentos Apurados -->
    <div class="card border mb-0">
      <div class="card-header bg-light py-2 fw-semibold fs-13">
        Histórico de Lançamentos Apurados ({{ historico().length }})
      </div>
      <div class="table-responsive">
        <table class="table table-sm table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th>Competência</th>
              <th class="text-end">Depreciação no Período</th>
              <th class="text-end">Depreciação Acumulada</th>
              <th class="text-end">Valor Contábil Líquido</th>
            </tr>
          </thead>
          <tbody>
            @for (item of historico(); track item.competencia) {
              <tr>
                <td class="fw-medium">{{ item.competencia | yearMonth }}</td>
                <td class="text-end">{{ item.valorDepreciadoPeriodo | brlCurrency }}</td>
                <td class="text-end">{{ item.depreciacaoAcumulada | brlCurrency }}</td>
                <td class="text-end fw-semibold text-success">{{ item.valorContabilLiquido | brlCurrency }}</td>
              </tr>
            } @empty {
              <tr>
                <td colspan="4" class="text-center py-4 text-muted">
                  Nenhuma competência apurada até o momento.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class BemDepreciacaoTabComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly patrimonioService = inject(PatrimonioService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly chartHost = viewChild<ElementRef<HTMLDivElement>>('chartHost');
  private chartInstance: ApexCharts | null = null;

  readonly bem = input.required<BemItem>();

  protected readonly parametros = signal<ParametroDepreciacaoItem | null>(null);
  protected readonly historico = signal<readonly LancamentoDepreciacaoItem[]>([]);
  protected readonly simulacao = signal<readonly LancamentoDepreciacaoItem[]>([]);
  protected readonly savingParams = signal(false);
  protected readonly apurando = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);

  protected readonly depreciacaoAcumulada = computed(() => {
    const list = this.historico();
    return list.length > 0 ? list[list.length - 1].depreciacaoAcumulada : 0;
  });

  protected readonly valorContabilLiquido = computed(() => {
    const list = this.historico();
    if (list.length > 0) {
      return list[list.length - 1].valorContabilLiquido;
    }
    return this.parametros()?.valorAquisicao ?? null;
  });

  protected readonly paramForm = this.fb.group(
    {
      valorAquisicao: [1000, [Validators.required, Validators.min(0.01)]],
      valorResidual: [100, [Validators.required, Validators.min(0)]],
      vidaUtilMeses: [60, [Validators.required, Validators.min(1)]],
      inicioDepreciacao: [new Date().toISOString().slice(0, 10), [Validators.required]],
    },
    { validators: [valorResidualValidator()] },
  );

  protected readonly apurarForm = this.fb.group({
    competencia: [
      new Date().toISOString().slice(0, 7),
      [Validators.required, yearMonthValidator],
    ],
  });

  constructor() {
    effect(() => {
      const host = this.chartHost()?.nativeElement;
      const sim = this.simulacao();
      const hist = this.historico();
      if (host && (sim.length > 0 || hist.length > 0)) {
        this.renderChart(host, sim, hist);
      }
    });

    this.destroyRef.onDestroy(() => {
      this.chartInstance?.destroy();
      this.chartInstance = null;
    });
  }

  ngOnInit(): void {
    this.loadAll();
  }

  protected loadAll(): void {
    this.problem.set(null);
    const bemId = this.bem().id;

    forkJoin({
      parametros: this.patrimonioService.getParametrosDepreciacao(bemId).pipe(catchError(() => of(null))),
      historico: this.patrimonioService.listHistoricoDepreciacao(bemId).pipe(catchError(() => of([] as readonly LancamentoDepreciacaoItem[]))),
      simulacao: this.patrimonioService.listSimulacaoDepreciacao(bemId).pipe(catchError(() => of([] as readonly LancamentoDepreciacaoItem[]))),
    }).subscribe(({ parametros, historico, simulacao }) => {
      this.parametros.set(parametros);
      this.historico.set(historico);
      this.simulacao.set(simulacao);

      if (parametros) {
        this.paramForm.patchValue({
          valorAquisicao: parametros.valorAquisicao,
          valorResidual: parametros.valorResidual,
          vidaUtilMeses: parametros.vidaUtilMeses,
          inicioDepreciacao: parametros.inicioDepreciacao,
        });
      }
    });
  }

  protected saveParametros(): void {
    if (this.paramForm.invalid) {
      this.paramForm.markAllAsTouched();
      return;
    }

    this.savingParams.set(true);
    const val = this.paramForm.getRawValue();
    this.patrimonioService
      .salvarParametrosDepreciacao(this.bem().id, {
        valorAquisicao: Number(val.valorAquisicao),
        valorResidual: Number(val.valorResidual),
        vidaUtilMeses: Number(val.vidaUtilMeses),
        inicioDepreciacao: val.inicioDepreciacao,
      })
      .pipe(finalize(() => this.savingParams.set(false)))
      .subscribe({
        next: () => {
          this.toastService.success('Parâmetros de depreciação salvos com sucesso.');
          this.loadAll();
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected apurar(): void {
    if (this.apurarForm.invalid) {
      this.apurarForm.markAllAsTouched();
      return;
    }

    this.apurando.set(true);
    const competencia = this.apurarForm.controls.competencia.value.trim();
    this.patrimonioService
      .apurarDepreciacao(this.bem().id, competencia)
      .pipe(finalize(() => this.apurando.set(false)))
      .subscribe({
        next: () => {
          this.toastService.success(`Competência ${competencia} apurada com sucesso.`);
          this.loadAll();
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  private renderChart(
    host: HTMLDivElement,
    simulacao: readonly LancamentoDepreciacaoItem[],
    historico: readonly LancamentoDepreciacaoItem[],
  ): void {
    const sampleSim = simulacao.slice(0, 24);
    const categories = Array.from(
      new Set([...sampleSim.map((s) => s.competencia), ...historico.map((h) => h.competencia)]),
    ).sort();

    const simMap = new Map(sampleSim.map((s) => [s.competencia, Number(s.valorContabilLiquido)]));
    const histMap = new Map(historico.map((h) => [h.competencia, Number(h.valorContabilLiquido)]));

    const options: ApexCharts.ApexOptions = {
      chart: {
        type: 'line',
        height: 280,
        toolbar: { show: false },
        fontFamily: 'Poppins, sans-serif',
      },
      colors: ['#1b3281', '#008b47'],
      stroke: { width: [2.5, 3], dashArray: [4, 0], curve: 'smooth' },
      series: [
        {
          name: 'Valor Contábil Simulado',
          data: categories.map((c) => simMap.get(c) ?? null),
        },
        {
          name: 'Valor Contábil Apurado',
          data: categories.map((c) => histMap.get(c) ?? null),
        },
      ],
      xaxis: { categories },
      yaxis: {
        labels: {
          formatter: (val) => `R$ ${Number(val).toFixed(0)}`,
        },
      },
      legend: { position: 'top' },
    };

    this.chartInstance?.destroy();
    this.chartInstance = new ApexCharts(host, options);
    void this.chartInstance.render();
  }
}
