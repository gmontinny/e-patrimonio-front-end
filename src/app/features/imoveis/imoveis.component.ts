import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  TemplateRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NgbModal, NgbPagination } from '@ng-bootstrap/ng-bootstrap';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  ParsedProblemDetail,
  parseBlobHttpError,
  parseHttpError,
} from '../../core/http/problem-detail.model';
import { ToastService } from '../../core/services/toast.service';
import { LookupFieldComponent } from '../../shared/components/lookup/lookup-field.component';
import { LookupOption } from '../../shared/components/lookup/lookup.model';
import { PolygonMapEditorComponent } from '../../shared/components/map/polygon-map-editor.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { ProblemAlertComponent } from '../../shared/components/problem-alert/problem-alert.component';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { BemItem } from '../patrimonio/patrimonio.model';
import { PatrimonioService } from '../patrimonio/patrimonio.service';
import { FormatoRelatorio } from '../relatorios/relatorio.model';
import { RelatorioService } from '../relatorios/relatorio.service';
import {
  GeoJsonFeatureCollection,
  GeoJsonPolygonGeometry,
  ImovelItem,
  SITUACOES_FUNDIARIAS,
  SituacaoFundiaria,
  SobreposicaoImovelItem,
  TIPOS_IMOVEL,
  TipoImovel,
  extractPolygonGeometry,
} from './imovel.model';
import { ImovelService } from './imovel.service';

@Component({
  selector: 'app-imoveis',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    NgbPagination,
    PageHeaderComponent,
    ProblemAlertComponent,
    LookupFieldComponent,
    PolygonMapEditorComponent,
    HasPermissionDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      title="Patrimônio Imobiliário & Polígonos PostGIS"
      subtitle="Cadastro fundiário (Matrícula, CAR, SIGEF), editor vetorial GeoJSON (MultiPolygon) e detecção automática de sobreposições espaciais"
      [breadcrumbs]="[{ label: 'Gestão Patrimonial' }, { label: 'Bens Imóveis' }]"
      [showNewButton]="true"
      newLabel="Novo Imóvel"
      newPermission="patrimonio:CREATE"
      (newClick)="openCreateModal()"
    >
      <button
        *appHasPermission="'relatorios:READ'"
        type="button"
        class="btn btn-outline-primary btn-sm"
        [disabled]="emittingReport()"
        (click)="emitirRelatorio('PDF', true)"
      >
        <i class="ri-file-pdf-2-line me-1" aria-hidden="true"></i> Relatório (PDF)
      </button>
      <button
        *appHasPermission="'relatorios:READ'"
        type="button"
        class="btn btn-success btn-sm"
        [disabled]="emittingReport()"
        (click)="emitirRelatorio('XLSX', false)"
      >
        <i class="ri-file-excel-2-line me-1" aria-hidden="true"></i> Excel (XLSX)
      </button>
      <button type="button" class="btn btn-light border btn-sm" (click)="loadAll()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar
      </button>
    </app-page-header>

    <app-problem-alert
      [problem]="problem()"
      (dismissed)="problem.set(null)"
      (reloadRequested)="loadAll()"
    />

    <!-- Mapa Vetorial de Polígonos e Alerta de Sobreposição -->
    <div class="card custom-card mb-3">
      <div class="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
        <div>
          <span class="fw-semibold fs-14">
            <i class="ri-map-pin-range-line text-primary me-1" aria-hidden="true"></i>
            @if (selectedImovel(); as sel) {
              Polígono Georreferenciado — Imóvel {{ sel.bemId }}
            } @else {
              Mapa Vetorial dos Bens Imóveis (MT / PostGIS SRID 4326)
            }
          </span>
          @if (selectedImovel(); as sel) {
            <div class="fs-12 text-muted">
              {{ sel.enderecoCompleto }}
              @if (sel.areaGeodesicaM2 !== null && sel.areaGeodesicaM2 !== undefined) {
                • Área Geodésica PostGIS:
                <strong class="text-primary">{{ formatArea(sel.areaGeodesicaM2) }} m²</strong>
              }
            </div>
          }
        </div>

        @if (selectedImovel(); as sel) {
          <div class="d-flex flex-wrap gap-2">
            <button
              type="button"
              class="btn btn-outline-danger btn-sm"
              [disabled]="checkingOverlaps()"
              (click)="verificarSobreposicoes(sel.bemId)"
            >
              @if (checkingOverlaps()) {
                <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
              } @else {
                <i class="ri-alarm-warning-line me-1" aria-hidden="true"></i>
              }
              Verificar Sobreposições
            </button>

            @if (pendingGeometry()) {
              <button
                *appHasPermission="'patrimonio:UPDATE'"
                type="button"
                class="btn btn-primary btn-sm"
                [disabled]="savingGeometry()"
                (click)="salvarGeometriaSelecionada()"
              >
                @if (savingGeometry()) {
                  <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                } @else {
                  <i class="ri-save-line me-1" aria-hidden="true"></i>
                }
                Salvar Polígono no PostGIS
              </button>
            }
          </div>
        }
      </div>

      <div class="card-body">
        <app-polygon-map-editor
          [geometry]="activeGeometry()"
          [allFeatures]="allGeoJson()"
          [overlapIds]="overlapIds()"
          [readonly]="!selectedImovel()"
          height="390px"
          (geometryChange)="onGeometryChanged($event)"
        />

        <!-- Painel de Alerta de Sobreposição Espacial -->
        @if (selectedImovel() && sobreposicoesChecked()) {
          @if (sobreposicoes().length > 0) {
            <div class="alert alert-danger mt-3 mb-0">
              <div class="fw-bold fs-13 mb-2">
                <i class="ri-alarm-warning-fill me-1" aria-hidden="true"></i>
                Alerta de Sobreposição Espacial Detectada ({{ sobreposicoes().length }})
              </div>
              <div class="table-responsive">
                <table class="table table-sm table-bordered bg-white mb-0 fs-12">
                  <thead class="table-light">
                    <tr>
                      <th>Imóvel Sobreposto (Tombamento)</th>
                      <th>Matrícula Cartorária</th>
                      <th>Endereço</th>
                      <th class="text-end">Área de Interseção (m²)</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (ov of sobreposicoes(); track ov.bemIdSobreposto) {
                      <tr>
                        <td class="fw-bold text-danger">{{ ov.bemIdSobreposto }}</td>
                        <td>{{ ov.matriculaCartorio || '—' }}</td>
                        <td>{{ ov.enderecoCompleto || '—' }}</td>
                        <td class="text-end fw-semibold text-danger">
                          {{ formatArea(ov.areaIntersecaoM2) }} m²
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>
          } @else {
            <div class="alert alert-success mt-3 mb-0 py-2 fs-12">
              <i class="ri-checkbox-circle-line me-1" aria-hidden="true"></i>
              Nenhuma sobreposição espacial detectada para este imóvel na base PostGIS.
            </div>
          }
        }
      </div>
    </div>

    <!-- Filtros e Listagem de Imóveis -->
    <div class="card custom-card mb-0">
      <div class="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
        <span class="fw-semibold fs-14">Imóveis Cadastrados ({{ totalImoveis() }})</span>
        <div class="d-flex flex-wrap gap-2">
          <input
            type="search"
            class="form-control form-control-sm"
            style="width: 220px"
            placeholder="Buscar matrícula, CAR, endereço..."
            [value]="searchTerm()"
            (input)="onSearchInput($event)"
          />
          <select
            class="form-select form-select-sm"
            style="width: 170px"
            [value]="filterTipo()"
            (change)="onFilterTipo($event)"
          >
            <option value="">Todos os tipos</option>
            @for (t of tiposImovel; track t.value) {
              <option [value]="t.value">{{ t.label }}</option>
            }
          </select>
          <select
            class="form-select form-select-sm"
            style="width: 170px"
            [value]="filterSituacao()"
            (change)="onFilterSituacao($event)"
          >
            <option value="">Todas situações</option>
            @for (s of situacoesFundiarias; track s.value) {
              <option [value]="s.value">{{ s.label }}</option>
            }
          </select>
        </div>
      </div>

      <div class="table-responsive">
        <table class="table table-sm table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th>Tombamento</th>
              <th>Tipo</th>
              <th>Matrícula / CAR / SIGEF</th>
              <th>Endereço / Comarca</th>
              <th class="text-center">Situação Fundiária</th>
              <th class="text-end">Área Terreno / Geodésica</th>
              <th class="text-end">Ações</th>
            </tr>
          </thead>
          <tbody>
            @if (loading()) {
              <tr>
                <td colspan="7" class="text-center py-4 text-muted">Carregando bens imóveis...</td>
              </tr>
            } @else {
              @for (item of imoveis(); track item.bemId) {
                <tr
                  style="cursor: pointer"
                  [class.table-primary]="selectedImovel()?.bemId === item.bemId"
                  (click)="selectImovel(item)"
                >
                  <td>
                    <a
                      [routerLink]="['/patrimonio/bens', item.bemId]"
                      class="fw-bold text-primary text-decoration-none"
                      (click)="$event.stopPropagation()"
                    >
                      {{ item.bemId }}
                    </a>
                  </td>
                  <td>{{ tipoLabel(item.tipoImovel) }}</td>
                  <td class="fs-12">
                    <div><strong>Mat:</strong> {{ item.matriculaCartorio || '—' }}</div>
                    @if (item.codigoCar) {
                      <div class="text-muted">CAR: {{ item.codigoCar }}</div>
                    }
                    @if (item.codigoSigef) {
                      <div class="text-muted">SIGEF: {{ item.codigoSigef }}</div>
                    }
                  </td>
                  <td class="fs-12">
                    <div class="fw-medium">{{ item.enderecoCompleto }}</div>
                    <div class="text-muted">{{ item.comarca || '—' }}</div>
                  </td>
                  <td class="text-center">
                    <span
                      class="badge"
                      [class.bg-success]="item.situacaoFundiaria === 'REGULARIZADO'"
                      [class.bg-warning]="item.situacaoFundiaria === 'EM_REGULARIZACAO' || item.situacaoFundiaria === 'POSSE'"
                      [class.text-dark]="item.situacaoFundiaria === 'EM_REGULARIZACAO' || item.situacaoFundiaria === 'POSSE'"
                      [class.bg-info]="item.situacaoFundiaria === 'CEDIDO'"
                      [class.bg-danger]="item.situacaoFundiaria === 'INVADIDO'"
                    >
                      {{ situacaoLabel(item.situacaoFundiaria) }}
                    </span>
                  </td>
                  <td class="text-end fs-12 text-nowrap">
                    <div>Terreno: {{ formatArea(item.areaTerrenoM2) }} m²</div>
                    @if (item.areaGeodesicaM2 !== null && item.areaGeodesicaM2 !== undefined) {
                      <div class="text-primary fw-semibold">
                        PostGIS: {{ formatArea(item.areaGeodesicaM2) }} m²
                      </div>
                    }
                  </td>
                  <td class="text-end text-nowrap" (click)="$event.stopPropagation()">
                    <button
                      type="button"
                      class="btn btn-sm btn-outline-primary me-1 py-0 px-2"
                      title="Selecionar no mapa"
                      (click)="selectImovel(item)"
                    >
                      <i class="ri-map-2-line" aria-hidden="true"></i>
                    </button>
                    <button
                      *appHasPermission="'patrimonio:UPDATE'"
                      type="button"
                      class="btn btn-sm btn-light border py-0 px-2"
                      title="Editar dados fundiários"
                      (click)="openEditModal(item)"
                    >
                      <i class="ri-edit-line" aria-hidden="true"></i>
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7" class="text-center py-4 text-muted">
                    Nenhum bem imóvel cadastrado para os filtros informados.
                  </td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>

      @if (totalImoveis() > pageSize()) {
        <div class="card-footer bg-white d-flex justify-content-between align-items-center py-2">
          <small class="text-muted">Total: {{ totalImoveis() }} imóvel(is)</small>
          <ngb-pagination
            class="mb-0"
            size="sm"
            [collectionSize]="totalImoveis()"
            [page]="page()"
            [pageSize]="pageSize()"
            [maxSize]="5"
            [boundaryLinks]="true"
            (pageChange)="onPageChange($event)"
          />
        </div>
      }
    </div>

    <!-- Modal Cadastro / Edição de Imóvel -->
    <ng-template #imovelModal let-modal>
      <div class="modal-header bg-primary text-white py-2">
        <h5 class="modal-title fs-15 mb-0">
          {{ editingImovel() ? 'Editar Imóvel — ' + editingImovel()!.bemId : 'Novo Bem Imóvel' }}
        </h5>
        <button type="button" class="btn-close btn-close-white" aria-label="Fechar" (click)="modal.dismiss()"></button>
      </div>

      <form [formGroup]="form" (ngSubmit)="saveImovel(modal)" novalidate>
        <div class="modal-body">
          <div class="row g-3">
            @if (!editingImovel()) {
              <div class="col-md-6">
                <label class="form-label fs-13 fw-medium">Bem Patrimonial (Tombamento) *</label>
                <app-lookup-field
                  [options]="bemOptions()"
                  modalTitle="Selecionar Bem Patrimonial"
                  placeholder="Pesquisar bem tombado..."
                  formControlName="bemId"
                  [invalid]="form.controls.bemId.invalid && form.controls.bemId.touched"
                />
              </div>
            }

            <div [class.col-md-6]="!editingImovel()" [class.col-md-6]="editingImovel()">
              <label class="form-label fs-13 fw-medium">Tipo de Imóvel *</label>
              <select class="form-select" formControlName="tipoImovel">
                @for (t of tiposImovel; track t.value) {
                  <option [value]="t.value">{{ t.label }}</option>
                }
              </select>
            </div>

            <div class="col-md-6">
              <label class="form-label fs-13 fw-medium">Situação Fundiária *</label>
              <select class="form-select" formControlName="situacaoFundiaria">
                @for (s of situacoesFundiarias; track s.value) {
                  <option [value]="s.value">{{ s.label }}</option>
                }
              </select>
            </div>

            <div class="col-md-4">
              <label class="form-label fs-13 fw-medium">Matrícula Cartorária</label>
              <input type="text" class="form-control" formControlName="matriculaCartorio" />
            </div>

            <div class="col-md-4">
              <label class="form-label fs-13 fw-medium">Cartório de Registro</label>
              <input type="text" class="form-control" formControlName="cartorioRegistro" />
            </div>

            <div class="col-md-4">
              <label class="form-label fs-13 fw-medium">Comarca</label>
              <input type="text" class="form-control" formControlName="comarca" />
            </div>

            <div class="col-md-4">
              <label class="form-label fs-13 fw-medium">Inscrição Imobiliária</label>
              <input type="text" class="form-control" formControlName="inscricaoImobiliaria" />
            </div>

            <div class="col-md-4">
              <label class="form-label fs-13 fw-medium">Código CAR</label>
              <input type="text" class="form-control" placeholder="MT-..." formControlName="codigoCar" />
            </div>

            <div class="col-md-4">
              <label class="form-label fs-13 fw-medium">Código SIGEF</label>
              <input type="text" class="form-control" formControlName="codigoSigef" />
            </div>

            <div class="col-md-8">
              <label class="form-label fs-13 fw-medium">Endereço Completo *</label>
              <input
                type="text"
                class="form-control"
                formControlName="enderecoCompleto"
                [class.is-invalid]="
                  form.controls.enderecoCompleto.invalid && form.controls.enderecoCompleto.touched
                "
              />
            </div>

            <div class="col-md-4">
              <label class="form-label fs-13 fw-medium">Código Município IBGE</label>
              <input type="text" class="form-control" placeholder="Ex.: 5103403" formControlName="municipioIbge" />
            </div>

            <div class="col-md-6">
              <label class="form-label fs-13 fw-medium">Área do Terreno (m²)</label>
              <input type="number" step="0.01" min="0" class="form-control" formControlName="areaTerrenoM2" />
            </div>

            <div class="col-md-6">
              <label class="form-label fs-13 fw-medium">Área Construída (m²)</label>
              <input type="number" step="0.01" min="0" class="form-control" formControlName="areaConstruidaM2" />
            </div>
          </div>
        </div>

        <div class="modal-footer py-2">
          <button type="button" class="btn btn-light border btn-sm" (click)="modal.dismiss()">
            Cancelar
          </button>
          <button type="submit" class="btn btn-primary btn-sm" [disabled]="saving()">
            @if (saving()) {
              <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
            }
            Salvar Imóvel
          </button>
        </div>
      </form>
    </ng-template>
  `,
})
export class ImoveisComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly imovelService = inject(ImovelService);
  private readonly patrimonioService = inject(PatrimonioService);
  private readonly relatorioService = inject(RelatorioService);
  private readonly modalService = inject(NgbModal);
  private readonly toastService = inject(ToastService);

  private readonly imovelModal = viewChild<TemplateRef<unknown>>('imovelModal');

  protected readonly tiposImovel = TIPOS_IMOVEL;
  protected readonly situacoesFundiarias = SITUACOES_FUNDIARIAS;

  protected readonly imoveis = signal<readonly ImovelItem[]>([]);
  protected readonly bens = signal<readonly BemItem[]>([]);
  protected readonly allGeoJson = signal<GeoJsonFeatureCollection | null>(null);
  protected readonly selectedImovel = signal<ImovelItem | null>(null);
  protected readonly editingImovel = signal<ImovelItem | null>(null);
  protected readonly pendingGeometry = signal<GeoJsonPolygonGeometry | null>(null);
  protected readonly sobreposicoes = signal<readonly SobreposicaoImovelItem[]>([]);
  protected readonly sobreposicoesChecked = signal(false);

  protected readonly searchTerm = signal('');
  protected readonly filterTipo = signal('');
  protected readonly filterSituacao = signal('');
  protected readonly page = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly totalImoveis = signal(0);

  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly savingGeometry = signal(false);
  protected readonly checkingOverlaps = signal(false);
  protected readonly emittingReport = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);

  protected readonly activeGeometry = computed(
    () => this.pendingGeometry() ?? extractPolygonGeometry(this.selectedImovel()?.geometria ?? null),
  );

  protected readonly overlapIds = computed(() =>
    this.sobreposicoes().map((s) => s.bemIdSobreposto),
  );

  protected readonly bemOptions = computed<readonly LookupOption<BemItem>[]>(() =>
    this.bens().map((b) => ({
      id: b.id,
      code: b.id,
      label: b.observacao || `Bem ${b.id}`,
      subtitle: b.serial ? `Serial: ${b.serial}` : b.situacao,
      raw: b,
    })),
  );

  protected readonly filteredImoveis = computed(() => {
    const q = this.searchTerm().trim().toLowerCase();
    const tipo = this.filterTipo();
    const sit = this.filterSituacao();

    return this.imoveis().filter((item) => {
      if (tipo && item.tipoImovel !== tipo) return false;
      if (sit && item.situacaoFundiaria !== sit) return false;
      if (!q) return true;
      return (
        item.bemId.toLowerCase().includes(q) ||
        (item.matriculaCartorio ?? '').toLowerCase().includes(q) ||
        (item.codigoCar ?? '').toLowerCase().includes(q) ||
        (item.codigoSigef ?? '').toLowerCase().includes(q) ||
        item.enderecoCompleto.toLowerCase().includes(q) ||
        (item.comarca ?? '').toLowerCase().includes(q)
      );
    });
  });

  protected readonly form = this.fb.group({
    bemId: this.fb.control<string | null>(null, [Validators.required]),
    tipoImovel: this.fb.control<TipoImovel>('TERRENO', [Validators.required]),
    situacaoFundiaria: this.fb.control<SituacaoFundiaria>('REGULARIZADO', [Validators.required]),
    matriculaCartorio: [''],
    cartorioRegistro: [''],
    comarca: [''],
    inscricaoImobiliaria: [''],
    codigoCar: [''],
    codigoSigef: [''],
    enderecoCompleto: ['', [Validators.required]],
    municipioIbge: [''],
    areaTerrenoM2: this.fb.control<number | null>(null),
    areaConstruidaM2: this.fb.control<number | null>(null),
  });

  ngOnInit(): void {
    this.loadAll();
  }

  protected loadAll(): void {
    this.loading.set(true);
    this.problem.set(null);

    forkJoin({
      imoveisPage: this.imovelService
        .listImoveisPaged({
          tipoImovel: this.filterTipo() || null,
          situacaoFundiaria: this.filterSituacao() || null,
          busca: this.searchTerm().trim() || null,
          page: Math.max(0, this.page() - 1),
          size: this.pageSize(),
        })
        .pipe(
          catchError(() =>
            of({
              items: [] as readonly ImovelItem[],
              page: { size: this.pageSize(), totalElements: 0, totalPages: 0, number: 0 },
            }),
          ),
        ),
      bens: this.patrimonioService
        .listBens()
        .pipe(catchError(() => of([] as readonly BemItem[]))),
      geojson: this.imovelService
        .getGeoJsonFeatureCollection()
        .pipe(catchError(() => of(null))),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe((res) => {
        this.imoveis.set(res.imoveisPage.items);
        this.totalImoveis.set(res.imoveisPage.page.totalElements);
        this.bens.set(res.bens);
        this.allGeoJson.set(res.geojson);

        const currentSel = this.selectedImovel();
        if (currentSel) {
          const refreshed =
            res.imoveisPage.items.find((i) => i.bemId === currentSel.bemId) ?? null;
          this.selectedImovel.set(refreshed);
        } else if (res.imoveisPage.items.length > 0) {
          this.selectImovel(res.imoveisPage.items[0]);
        }
      });
  }

  protected loadImoveisPage(): void {
    this.loading.set(true);
    this.imovelService
      .listImoveisPaged({
        tipoImovel: this.filterTipo() || null,
        situacaoFundiaria: this.filterSituacao() || null,
        busca: this.searchTerm().trim() || null,
        page: Math.max(0, this.page() - 1),
        size: this.pageSize(),
      })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.imoveis.set(res.items);
          this.totalImoveis.set(res.page.totalElements);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected onSearchInput(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement).value);
    this.page.set(1);
    this.loadImoveisPage();
  }

  protected onFilterTipo(event: Event): void {
    this.filterTipo.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
    this.loadImoveisPage();
  }

  protected onFilterSituacao(event: Event): void {
    this.filterSituacao.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
    this.loadImoveisPage();
  }

  protected onPageChange(nextPage: number): void {
    this.page.set(nextPage);
    this.loadImoveisPage();
  }

  protected selectImovel(item: ImovelItem): void {
    this.selectedImovel.set(item);
    this.pendingGeometry.set(null);
    this.sobreposicoes.set([]);
    this.sobreposicoesChecked.set(false);
    this.verificarSobreposicoes(item.bemId, true);
  }

  protected onGeometryChanged(geom: GeoJsonPolygonGeometry): void {
    this.pendingGeometry.set(geom);
  }

  protected salvarGeometriaSelecionada(): void {
    const sel = this.selectedImovel();
    const geom = this.pendingGeometry();
    if (!sel || !geom) {
      return;
    }

    this.savingGeometry.set(true);
    this.problem.set(null);
    this.imovelService
      .atualizarGeometria(sel.bemId, geom)
      .pipe(finalize(() => this.savingGeometry.set(false)))
      .subscribe({
        next: (updated) => {
          this.selectedImovel.set(updated);
          this.pendingGeometry.set(null);
          this.toastService.success(
            `Polígono salvo no PostGIS. Área geodésica: ${this.formatArea(updated.areaGeodesicaM2)} m².`,
          );
          this.loadAll();
          this.verificarSobreposicoes(updated.bemId);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected verificarSobreposicoes(bemId: string, silent = false): void {
    this.checkingOverlaps.set(true);
    this.imovelService
      .listarSobreposicoes(bemId)
      .pipe(finalize(() => this.checkingOverlaps.set(false)))
      .subscribe({
        next: (list) => {
          this.sobreposicoes.set(list);
          this.sobreposicoesChecked.set(true);
          if (!silent && list.length > 0) {
            this.toastService.warning(
              `Atenção: ${list.length} sobreposição(ões) espacial(is) detectada(s).`,
            );
          }
        },
        error: () => {
          this.sobreposicoes.set([]);
          this.sobreposicoesChecked.set(false);
        },
      });
  }

  protected openCreateModal(): void {
    this.editingImovel.set(null);
    this.form.controls.bemId.setValidators([Validators.required]);
    this.form.reset({
      bemId: null,
      tipoImovel: 'TERRENO',
      situacaoFundiaria: 'REGULARIZADO',
      matriculaCartorio: '',
      cartorioRegistro: '',
      comarca: '',
      inscricaoImobiliaria: '',
      codigoCar: '',
      codigoSigef: '',
      enderecoCompleto: '',
      municipioIbge: '',
      areaTerrenoM2: null,
      areaConstruidaM2: null,
    });
    const tpl = this.imovelModal();
    if (tpl) {
      this.modalService.open(tpl, { size: 'lg', centered: true });
    }
  }

  protected openEditModal(item: ImovelItem): void {
    this.editingImovel.set(item);
    this.form.controls.bemId.clearValidators();
    this.form.patchValue({
      bemId: item.bemId,
      tipoImovel: item.tipoImovel as TipoImovel,
      situacaoFundiaria: item.situacaoFundiaria as SituacaoFundiaria,
      matriculaCartorio: item.matriculaCartorio ?? '',
      cartorioRegistro: item.cartorioRegistro ?? '',
      comarca: item.comarca ?? '',
      inscricaoImobiliaria: item.inscricaoImobiliaria ?? '',
      codigoCar: item.codigoCar ?? '',
      codigoSigef: item.codigoSigef ?? '',
      enderecoCompleto: item.enderecoCompleto,
      municipioIbge: item.municipioIbge ?? '',
      areaTerrenoM2: item.areaTerrenoM2 ?? null,
      areaConstruidaM2: item.areaConstruidaM2 ?? null,
    });
    this.form.controls.bemId.updateValueAndValidity();
    const tpl = this.imovelModal();
    if (tpl) {
      this.modalService.open(tpl, { size: 'lg', centered: true });
    }
  }

  protected saveImovel(modal: { close: () => void }): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.problem.set(null);
    const val = this.form.getRawValue();
    const editing = this.editingImovel();

    const obs$ = editing
      ? this.imovelService.atualizarImovel(editing.bemId, {
          tipoImovel: val.tipoImovel,
          situacaoFundiaria: val.situacaoFundiaria,
          matriculaCartorio: val.matriculaCartorio.trim() || null,
          cartorioRegistro: val.cartorioRegistro.trim() || null,
          comarca: val.comarca.trim() || null,
          inscricaoImobiliaria: val.inscricaoImobiliaria.trim() || null,
          codigoCar: val.codigoCar.trim() || null,
          codigoSigef: val.codigoSigef.trim() || null,
          enderecoCompleto: val.enderecoCompleto.trim(),
          municipioIbge: val.municipioIbge.trim() || null,
          areaTerrenoM2: val.areaTerrenoM2 !== null ? Number(val.areaTerrenoM2) : null,
          areaConstruidaM2: val.areaConstruidaM2 !== null ? Number(val.areaConstruidaM2) : null,
          geometria: extractPolygonGeometry(editing.geometria ?? null),
          version: editing.version,
        })
      : this.imovelService.cadastrarImovel({
          bemId: val.bemId as string,
          tipoImovel: val.tipoImovel,
          situacaoFundiaria: val.situacaoFundiaria,
          matriculaCartorio: val.matriculaCartorio.trim() || null,
          cartorioRegistro: val.cartorioRegistro.trim() || null,
          comarca: val.comarca.trim() || null,
          inscricaoImobiliaria: val.inscricaoImobiliaria.trim() || null,
          codigoCar: val.codigoCar.trim() || null,
          codigoSigef: val.codigoSigef.trim() || null,
          enderecoCompleto: val.enderecoCompleto.trim(),
          municipioIbge: val.municipioIbge.trim() || null,
          areaTerrenoM2: val.areaTerrenoM2 !== null ? Number(val.areaTerrenoM2) : null,
          areaConstruidaM2: val.areaConstruidaM2 !== null ? Number(val.areaConstruidaM2) : null,
        });

    obs$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: (saved) => {
        this.toastService.success(
          editing ? 'Dados do imóvel atualizados.' : 'Bem imóvel cadastrado com sucesso.',
        );
        modal.close();
        this.selectedImovel.set(saved);
        this.loadAll();
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse) {
          this.problem.set(parseHttpError(err));
        }
      },
    });
  }

  protected emitirRelatorio(formato: FormatoRelatorio, inlinePreview: boolean): void {
    this.emittingReport.set(true);
    this.problem.set(null);
    this.relatorioService
      .emitirImoveisAnalitico(
        {
          tipoImovel: this.filterTipo() || null,
          situacaoFundiaria: this.filterSituacao() || null,
        },
        formato,
        !inlinePreview,
      )
      .pipe(finalize(() => this.emittingReport.set(false)))
      .subscribe({
        next: (file) => {
          this.relatorioService.presentFile(
            file,
            'Relatório Analítico de Bens Imóveis',
            inlinePreview,
          );
          if (!inlinePreview) {
            this.toastService.success(`Arquivo ${file.filename} gerado com sucesso.`);
          }
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            void parseBlobHttpError(err).then((parsed) => this.problem.set(parsed));
          }
        },
      });
  }

  protected tipoLabel(tipo: string): string {
    return TIPOS_IMOVEL.find((t) => t.value === tipo)?.label ?? tipo;
  }

  protected situacaoLabel(sit: string): string {
    return SITUACOES_FUNDIARIAS.find((s) => s.value === sit)?.label ?? sit;
  }

  protected formatArea(val?: number | null): string {
    if (val === null || val === undefined || !Number.isFinite(Number(val))) {
      return '—';
    }
    return Number(val).toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
}
