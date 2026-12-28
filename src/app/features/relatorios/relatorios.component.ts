import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { FornecedorItem, MaterialItem, ModeloItem } from '../catalogo/catalogo.model';
import { CatalogoService } from '../catalogo/catalogo.service';
import { LocalItem } from '../organizacao/organizacao.model';
import { OrganizacaoService } from '../organizacao/organizacao.service';
import { BemItem } from '../patrimonio/patrimonio.model';
import { PatrimonioService } from '../patrimonio/patrimonio.service';
import { downloadCsvFile } from './csv-export.util';

export type RelatorioKind =
  | 'analitico'
  | 'sintetico-local'
  | 'simplificado'
  | 'baixados'
  | 'locais-geo';

interface SinteticoLocalRow {
  readonly local: string;
  readonly ativos: number;
  readonly inativos: number;
  readonly baixados: number;
  readonly total: number;
}

@Component({
  selector: 'app-relatorios',
  standalone: true,
  imports: [PageHeaderComponent, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      title="Central de Relatórios"
      subtitle="Espelhos imprimíveis com timbrado oficial do Governo de MT e exportação CSV (Excel)"
      [breadcrumbs]="[{ label: 'Controle & Relatórios' }, { label: 'Central de Relatórios' }]"
      [showPrintButton]="true"
      (printClick)="printReport()"
    >
      <button type="button" class="btn btn-success btn-sm" (click)="exportCsv()" [disabled]="loading()">
        <i class="ri-file-excel-2-line me-1" aria-hidden="true"></i> Exportar CSV
      </button>
      <button type="button" class="btn btn-light border btn-sm" (click)="loadAll()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar
      </button>
    </app-page-header>

    <!-- Seleção de Relatório e Filtros -->
    <div class="card custom-card mb-3 no-print">
      <div class="card-body py-3">
        <div class="row g-3 align-items-end">
          <div class="col-md-5">
            <label class="form-label fs-12 fw-semibold text-muted mb-1">Tipo de Relatório</label>
            <select
              class="form-select form-select-sm"
              [value]="selectedReport()"
              (change)="selectedReport.set($any($event.target).value)"
            >
              <option value="analitico">Patrimônio Analítico (Completo)</option>
              <option value="sintetico-local">Patrimônio Sintético por Local</option>
              <option value="simplificado">Patrimônio Simplificado / Conferência</option>
              <option value="baixados">Relação de Bens Baixados</option>
              <option value="locais-geo">Locais Georreferenciados (PostGIS SRID 4326)</option>
            </select>
          </div>

          @if (selectedReport() !== 'locais-geo') {
            <div class="col-md-4">
              <label class="form-label fs-12 fw-semibold text-muted mb-1">Filtrar por Local</label>
              <select
                class="form-select form-select-sm"
                [value]="filterLocalId() ?? ''"
                (change)="onLocalFilter($event)"
              >
                <option value="">Todos os locais</option>
                @for (loc of locais(); track loc.id) {
                  <option [value]="loc.id">{{ loc.descricao }}</option>
                }
              </select>
            </div>

            <div class="col-md-3">
              <label class="form-label fs-12 fw-semibold text-muted mb-1">Situação</label>
              <select
                class="form-select form-select-sm"
                [value]="filterStatus()"
                (change)="filterStatus.set($any($event.target).value)"
              >
                <option value="TODOS">Todas</option>
                <option value="ATIVO">Ativos</option>
                <option value="INATIVO">Inativos</option>
                <option value="BAIXADO">Baixados</option>
              </select>
            </div>
          }
        </div>
      </div>
    </div>

    <!-- Área Imprimível do Relatório -->
    <div class="card custom-card mb-0">
      <div class="card-body">
        <div class="d-flex align-items-center justify-content-between border-bottom pb-3 mb-3 flex-wrap gap-2">
          <div class="d-flex align-items-center gap-3">
            <img
              src="assets/images/brand-logos/brasao-mt.png"
              alt="Brasão do Governo de Mato Grosso"
              style="width: 48px; height: 48px"
            />
            <div>
              <div class="fw-bold fs-15 text-primary">GOVERNO DO ESTADO DE MATO GROSSO</div>
              <div class="fw-semibold fs-13">{{ reportTitle() }}</div>
            </div>
          </div>
          <div class="text-end fs-12 text-muted">
            <div>Sistema e-Patrimônio • NBC TSP 07 / MCASP</div>
            <div>Emitido em: {{ generatedAt }}</div>
          </div>
        </div>

        @if (loading()) {
          <div class="text-center py-5 text-muted">
            <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
            Carregando dados do relatório...
          </div>
        } @else if (selectedReport() === 'sintetico-local') {
          <div class="table-responsive">
            <table class="table table-sm table-bordered align-middle mb-0">
              <thead class="table-light">
                <tr>
                  <th>Local de Alocação</th>
                  <th class="text-end">Ativos</th>
                  <th class="text-end">Inativos</th>
                  <th class="text-end">Baixados</th>
                  <th class="text-end">Total</th>
                </tr>
              </thead>
              <tbody>
                @for (row of sinteticoPorLocal(); track row.local) {
                  <tr>
                    <td class="fw-medium">{{ row.local }}</td>
                    <td class="text-end text-success fw-medium">{{ row.ativos }}</td>
                    <td class="text-end">{{ row.inativos }}</td>
                    <td class="text-end text-danger">{{ row.baixados }}</td>
                    <td class="text-end fw-bold">{{ row.total }}</td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="5" class="text-center py-4 text-muted">Sem registros para exibir.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else if (selectedReport() === 'locais-geo') {
          <div class="table-responsive">
            <table class="table table-sm table-bordered align-middle mb-0">
              <thead class="table-light">
                <tr>
                  <th>Código</th>
                  <th>Descrição do Local</th>
                  <th>Latitude</th>
                  <th>Longitude</th>
                  <th class="text-center">Georreferenciado</th>
                </tr>
              </thead>
              <tbody>
                @for (loc of locais(); track loc.id) {
                  <tr>
                    <td>{{ loc.id }}</td>
                    <td class="fw-medium">{{ loc.descricao }}</td>
                    <td>{{ loc.latitude ?? '—' }}</td>
                    <td>{{ loc.longitude ?? '—' }}</td>
                    <td class="text-center">
                      <app-status-badge
                        [status]="loc.latitude !== null && loc.latitude !== undefined ? 'ATIVO' : 'INATIVO'"
                        [customLabel]="loc.latitude !== null && loc.latitude !== undefined ? 'Sim' : 'Pendente'"
                      />
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="5" class="text-center py-4 text-muted">Nenhum local cadastrado.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <div class="table-responsive">
            <table class="table table-sm table-bordered align-middle mb-0">
              <thead class="table-light">
                <tr>
                  <th>Tombamento</th>
                  <th>Material</th>
                  @if (selectedReport() === 'analitico') {
                    <th>Modelo</th>
                    <th>Fornecedor</th>
                  }
                  <th>Serial</th>
                  <th>Local</th>
                  <th class="text-center">Situação</th>
                </tr>
              </thead>
              <tbody>
                @for (b of filteredBens(); track b.id) {
                  <tr>
                    <td class="fw-semibold">{{ b.id }}</td>
                    <td>{{ materialName(b.materialId) }}</td>
                    @if (selectedReport() === 'analitico') {
                      <td>{{ modeloName(b.modeloId) }}</td>
                      <td>{{ fornecedorName(b.fornecedorId) }}</td>
                    }
                    <td>{{ b.serial || '—' }}</td>
                    <td>{{ localName(b.localId) }}</td>
                    <td class="text-center">
                      <app-status-badge [status]="b.statusBaixa ? 'BAIXADO' : b.situacao" />
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td [attr.colspan]="selectedReport() === 'analitico' ? 7 : 5" class="text-center py-4 text-muted">
                      Nenhum bem patrimonial encontrado para os filtros aplicados.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>
    </div>
  `,
})
export class RelatoriosComponent implements OnInit {
  private readonly patrimonioService = inject(PatrimonioService);
  private readonly catalogoService = inject(CatalogoService);
  private readonly organizacaoService = inject(OrganizacaoService);

  protected readonly generatedAt = new Date().toLocaleString('pt-BR');
  protected readonly selectedReport = signal<RelatorioKind>('analitico');
  protected readonly filterLocalId = signal<number | null>(null);
  protected readonly filterStatus = signal<'TODOS' | 'ATIVO' | 'INATIVO' | 'BAIXADO'>('TODOS');
  protected readonly loading = signal(false);

  protected readonly bens = signal<readonly BemItem[]>([]);
  protected readonly materiais = signal<readonly MaterialItem[]>([]);
  protected readonly modelos = signal<readonly ModeloItem[]>([]);
  protected readonly fornecedores = signal<readonly FornecedorItem[]>([]);
  protected readonly locais = signal<readonly LocalItem[]>([]);

  protected readonly materialMap = computed(() => new Map(this.materiais().map((m) => [m.id, m.descricao])));
  protected readonly modeloMap = computed(() => new Map(this.modelos().map((m) => [m.id, m.descricao])));
  protected readonly fornecedorMap = computed(() => new Map(this.fornecedores().map((f) => [f.id, f.nomeFantasia])));
  protected readonly localMap = computed(() => new Map(this.locais().map((l) => [l.id, l.descricao])));

  protected readonly reportTitle = computed(() => {
    switch (this.selectedReport()) {
      case 'analitico':
        return 'Relatório Analítico de Bens Patrimoniais';
      case 'sintetico-local':
        return 'Relatório Sintético de Patrimônio por Local';
      case 'simplificado':
        return 'Relatório Simplificado de Conferência Patrimonial';
      case 'baixados':
        return 'Relação de Bens Patrimoniais Baixados';
      case 'locais-geo':
        return 'Relação de Locais Georreferenciados (SRID 4326)';
    }
  });

  protected readonly filteredBens = computed(() => {
    let list = this.bens();
    if (this.selectedReport() === 'baixados') {
      list = list.filter((b) => b.statusBaixa);
    } else if (this.filterStatus() === 'BAIXADO') {
      list = list.filter((b) => b.statusBaixa);
    } else if (this.filterStatus() !== 'TODOS') {
      list = list.filter((b) => !b.statusBaixa && b.situacao === this.filterStatus());
    }

    const locId = this.filterLocalId();
    if (locId) {
      list = list.filter((b) => b.localId === locId);
    }
    return list;
  });

  protected readonly sinteticoPorLocal = computed<readonly SinteticoLocalRow[]>(() => {
    const groups = new Map<string, { ativos: number; inativos: number; baixados: number }>();

    for (const b of this.filteredBens()) {
      const key = this.localName(b.localId);
      const entry = groups.get(key) ?? { ativos: 0, inativos: 0, baixados: 0 };
      if (b.statusBaixa) entry.baixados++;
      else if (b.situacao === 'ATIVO') entry.ativos++;
      else entry.inativos++;
      groups.set(key, entry);
    }

    return Array.from(groups.entries())
      .map(([local, c]) => ({
        local,
        ativos: c.ativos,
        inativos: c.inativos,
        baixados: c.baixados,
        total: c.ativos + c.inativos + c.baixados,
      }))
      .sort((a, b) => b.total - a.total);
  });

  ngOnInit(): void {
    this.loadAll();
  }

  protected loadAll(): void {
    this.loading.set(true);
    forkJoin({
      bens: this.patrimonioService.listBens().pipe(catchError(() => of([] as readonly BemItem[]))),
      materiais: this.catalogoService.listMateriais().pipe(catchError(() => of([] as readonly MaterialItem[]))),
      modelos: this.catalogoService.listModelos().pipe(catchError(() => of([] as readonly ModeloItem[]))),
      fornecedores: this.catalogoService.listFornecedores().pipe(catchError(() => of([] as readonly FornecedorItem[]))),
      locais: this.organizacaoService.listLocais().pipe(catchError(() => of([] as readonly LocalItem[]))),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe((res) => {
        this.bens.set(res.bens);
        this.materiais.set(res.materiais);
        this.modelos.set(res.modelos);
        this.fornecedores.set(res.fornecedores);
        this.locais.set(res.locais);
      });
  }

  protected onLocalFilter(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.filterLocalId.set(val ? Number(val) : null);
  }

  protected printReport(): void {
    globalThis.window?.print();
  }

  protected exportCsv(): void {
    const kind = this.selectedReport();
    const dateStamp = new Date().toISOString().slice(0, 10);

    if (kind === 'sintetico-local') {
      downloadCsvFile(
        `epatrimonio-sintetico-local-${dateStamp}.csv`,
        ['Local', 'Ativos', 'Inativos', 'Baixados', 'Total'],
        this.sinteticoPorLocal().map((r) => [r.local, r.ativos, r.inativos, r.baixados, r.total]),
      );
      return;
    }

    if (kind === 'locais-geo') {
      downloadCsvFile(
        `epatrimonio-locais-geo-${dateStamp}.csv`,
        ['ID', 'Local', 'Latitude', 'Longitude'],
        this.locais().map((l) => [l.id, l.descricao, l.latitude ?? '', l.longitude ?? '']),
      );
      return;
    }

    downloadCsvFile(
      `epatrimonio-${kind}-${dateStamp}.csv`,
      ['Tombamento', 'Material', 'Modelo', 'Fornecedor', 'Serial', 'Local', 'Situacao'],
      this.filteredBens().map((b) => [
        b.id,
        this.materialName(b.materialId),
        this.modeloName(b.modeloId),
        this.fornecedorName(b.fornecedorId),
        b.serial ?? '',
        this.localName(b.localId),
        b.statusBaixa ? 'BAIXADO' : b.situacao,
      ]),
    );
  }

  protected materialName(id: number): string {
    return this.materialMap().get(id) ?? `#${id}`;
  }

  protected modeloName(id: number): string {
    return this.modeloMap().get(id) ?? `#${id}`;
  }

  protected fornecedorName(id: number): string {
    return this.fornecedorMap().get(id) ?? `#${id}`;
  }

  protected localName(id: number): string {
    return this.localMap().get(id) ?? `#${id}`;
  }
}
