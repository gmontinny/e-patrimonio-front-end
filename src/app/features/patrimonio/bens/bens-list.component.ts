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
import { ActivatedRoute, Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ParsedProblemDetail, parseHttpError } from '../../../core/http/problem-detail.model';
import { ToastService } from '../../../core/services/toast.service';
import {
  DataTableAction,
  DataTableActionEvent,
  DataTableColumn,
  DataTableComponent,
} from '../../../shared/components/data-table/data-table.component';
import { LookupFieldComponent } from '../../../shared/components/lookup/lookup-field.component';
import { LookupOption } from '../../../shared/components/lookup/lookup.model';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { ProblemAlertComponent } from '../../../shared/components/problem-alert/problem-alert.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { UppercaseDirective } from '../../../shared/directives/uppercase.directive';
import { formatCnpj } from '../../../shared/validators/br.validators';
import {
  ClassificacaoPcaspResultadoItem,
  ExtracaoNfResultadoItem,
} from '../../inteligencia/inteligencia.model';
import { InteligenciaService } from '../../inteligencia/inteligencia.service';
import {
  FornecedorItem,
  MarcaItem,
  MaterialItem,
  ModeloItem,
  SubgrupoItem,
} from '../../catalogo/catalogo.model';
import { CatalogoService } from '../../catalogo/catalogo.service';
import {
  EnteItem,
  LocalItem,
  SecretariaItem,
  SetorItem,
  UnidadeGestoraItem,
  formatSecretariaLabel,
} from '../../organizacao/organizacao.model';
import { OrganizacaoService } from '../../organizacao/organizacao.service';
import { BemItem, SituacaoBem } from '../patrimonio.model';
import { PatrimonioService } from '../patrimonio.service';

@Component({
  selector: 'app-bens-list',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    ProblemAlertComponent,
    DataTableComponent,
    StatusBadgeComponent,
    LookupFieldComponent,
    UppercaseDirective,
    HasPermissionDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      title="Bens Patrimoniais"
      subtitle="Tombamento, consulta e acesso ao ciclo de vida completo (Mapa, Transferências, Termos, Depreciação e Baixa)"
      [breadcrumbs]="[{ label: 'Gestão Patrimonial' }, { label: 'Bens Patrimoniais' }]"
      [showNewButton]="true"
      newLabel="Tombar Novo Bem"
      newPermission="patrimonio:CREATE"
      (newClick)="openCreateModal()"
    >
      <button type="button" class="btn btn-light border btn-sm" (click)="loadAll()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar
      </button>
    </app-page-header>

    <app-problem-alert
      [problem]="problem()"
      (dismissed)="problem.set(null)"
      (reloadRequested)="loadAll()"
    />

    <ng-template #statusTpl let-row>
      <app-status-badge [status]="row.statusBaixa ? 'BAIXADO' : row.situacao" />
    </ng-template>

    <app-data-table
      [data]="filteredBens()"
      [columns]="columns()"
      [actions]="actions"
      [loading]="loading()"
      [clickableRows]="true"
      [serverPagination]="true"
      [totalItems]="totalElements()"
      searchPlaceholder="Buscar por tombamento, serial ou observação..."
      emptyTitle="Nenhum bem patrimonial encontrado"
      emptyDescription="Cadastre um novo bem tombado ou ajuste os filtros de situação."
      (rowClick)="openDetail($event)"
      (actionClick)="onAction($event)"
      (pageChange)="onPageChange($event)"
      (searchChange)="onSearchChange($event)"
      (sortChange)="onSortChange($event)"
    >
      <div table-filters class="d-flex align-items-center flex-wrap gap-2">
        <select
          class="form-select form-select-sm"
          style="width: auto"
          aria-label="Filtrar por situação"
          [value]="statusFilter()"
          (change)="onStatusFilter($event)"
        >
          <option value="TODOS">Todas as situações ({{ totalElements() }})</option>
          <option value="ATIVO">Ativos</option>
          <option value="INATIVO">Inativos</option>
          <option value="BAIXADO">Baixados</option>
        </select>

        <select
          class="form-select form-select-sm"
          style="width: auto; max-width: 240px"
          aria-label="Filtrar por local"
          [value]="localFilterId() ?? ''"
          (change)="onLocalFilter($event)"
        >
          <option value="">Todos os locais</option>
          @for (loc of locais(); track loc.id) {
            <option [value]="loc.id">{{ loc.descricao }}</option>
          }
        </select>
      </div>
    </app-data-table>

    <!-- Modal Tombamento de Novo Bem -->
    <ng-template #createModal let-modal>
      <div class="modal-header bg-primary text-white py-2 px-3">
        <h5 class="modal-title fs-15 fw-semibold mb-0">
          <i class="ri-archive-2-line me-1" aria-hidden="true"></i> Tombamento de Novo Bem Patrimonial
        </h5>
        <button type="button" class="btn-close btn-close-white" aria-label="Fechar" (click)="modal.dismiss()"></button>
      </div>

      <form [formGroup]="form" (ngSubmit)="save(modal)" novalidate>
        <div class="modal-body">
          <div class="row g-3">
            <div class="col-md-5">
              <label class="form-label fw-medium">Nº Patrimônio (Tombamento / ID) *</label>
              <div class="input-group">
                <input
                  type="text"
                  class="form-control"
                  placeholder="Ex.: MT-2026-000123"
                  appUppercase
                  formControlName="id"
                  [class.is-invalid]="form.controls.id.invalid && form.controls.id.touched"
                />
                <button
                  type="button"
                  class="btn btn-outline-primary"
                  title="Gerar código único de tombamento"
                  (click)="generateTombamento()"
                >
                  <i class="ri-magic-line me-1" aria-hidden="true"></i> Gerar
                </button>
              </div>
              @if (form.controls.id.invalid && form.controls.id.touched) {
                <small class="text-danger">Informe ou gere o número de patrimônio.</small>
              }
            </div>

            <div class="col-md-4">
              <label class="form-label fw-medium">Número de Série (Serial)</label>
              <input
                type="text"
                class="form-control"
                placeholder="EX.: SN-987654321"
                appUppercase
                formControlName="serial"
              />
            </div>

            <div class="col-md-3">
              <label class="form-label fw-medium">Situação *</label>
              <select class="form-select" formControlName="situacao">
                <option value="ATIVO">ATIVO</option>
                <option value="INATIVO">INATIVO</option>
              </select>
            </div>

            <!-- Cascata Subgrupo -> Material -->
            <div class="col-md-4">
              <label class="form-label fw-medium">Filtrar Subgrupo</label>
              <select
                class="form-select"
                [value]="selectedSubgrupoId() ?? ''"
                (change)="onSubgrupoChange($event)"
              >
                <option value="">Todos os subgrupos</option>
                @for (sg of subgrupos(); track sg.id) {
                  <option [value]="sg.id">{{ sg.descricao }}</option>
                }
              </select>
            </div>

            <div class="col-md-8">
              <label class="form-label fw-medium">Material *</label>
              <app-lookup-field
                [options]="materialOptions()"
                modalTitle="Selecionar Material"
                placeholder="Pesquisar material..."
                formControlName="materialId"
                [invalid]="form.controls.materialId.invalid && form.controls.materialId.touched"
              />
              @if (form.controls.materialId.invalid && form.controls.materialId.touched) {
                <small class="text-danger">Selecione o material do bem.</small>
              }
            </div>

            <!-- Cascata Marca -> Modelo -->
            <div class="col-md-4">
              <label class="form-label fw-medium">Filtrar Marca</label>
              <select
                class="form-select"
                [value]="selectedMarcaId() ?? ''"
                (change)="onMarcaChange($event)"
              >
                <option value="">Todas as marcas</option>
                @for (m of marcas(); track m.id) {
                  <option [value]="m.id">{{ m.descricao }}</option>
                }
              </select>
            </div>

            <div class="col-md-8">
              <label class="form-label fw-medium">Modelo *</label>
              <app-lookup-field
                [options]="modeloOptions()"
                modalTitle="Selecionar Modelo"
                placeholder="Pesquisar modelo..."
                formControlName="modeloId"
                [invalid]="form.controls.modeloId.invalid && form.controls.modeloId.touched"
              />
              @if (form.controls.modeloId.invalid && form.controls.modeloId.touched) {
                <small class="text-danger">Selecione o modelo do bem.</small>
              }
            </div>

            <!-- Fornecedor -->
            <div class="col-md-12">
              <label class="form-label fw-medium">Fornecedor *</label>
              <app-lookup-field
                [options]="fornecedorOptions()"
                modalTitle="Selecionar Fornecedor"
                placeholder="Pesquisar fornecedor por razão social ou CNPJ..."
                formControlName="fornecedorId"
                [invalid]="form.controls.fornecedorId.invalid && form.controls.fornecedorId.touched"
              />
              @if (form.controls.fornecedorId.invalid && form.controls.fornecedorId.touched) {
                <small class="text-danger">Selecione o fornecedor.</small>
              }
            </div>

            <!-- Cascata Organizacional Completa: Ente -> UG -> Secretaria -> Setor -> Local -->
            <div class="col-md-4">
              <label class="form-label fw-medium">Filtrar Ente</label>
              <select
                class="form-select"
                [value]="selectedEnteId() ?? ''"
                (change)="onEnteChange($event)"
              >
                <option value="">Todos os entes</option>
                @for (e of entes(); track e.id) {
                  <option [value]="e.id">{{ e.uf }} — {{ e.nome }}</option>
                }
              </select>
            </div>

            <div class="col-md-4">
              <label class="form-label fw-medium">Unidade Gestora (UG)</label>
              <select
                class="form-select"
                formControlName="unidadeGestoraId"
                (change)="onUgChange()"
              >
                <option [ngValue]="null">Todas as UGs</option>
                @for (ug of filteredUnidades(); track ug.id) {
                  <option [ngValue]="ug.id">{{ ug.codigo }} — {{ ug.nome }}</option>
                }
              </select>
            </div>

            <div class="col-md-4">
              <label class="form-label fw-medium">Filtrar Secretaria</label>
              <select
                class="form-select"
                [value]="selectedSecretariaId() ?? ''"
                (change)="onSecretariaChange($event)"
              >
                <option value="">Todas as secretarias</option>
                @for (sec of filteredSecretarias(); track sec.id) {
                  <option [value]="sec.id">{{ formatSec(sec) }}</option>
                }
              </select>
            </div>

            <div class="col-md-4">
              <label class="form-label fw-medium">Filtrar Setor</label>
              <select
                class="form-select"
                [value]="selectedSetorId() ?? ''"
                (change)="onSetorChange($event)"
              >
                <option value="">Todos os setores</option>
                @for (st of filteredSetores(); track st.id) {
                  <option [value]="st.id">{{ st.descricao }}</option>
                }
              </select>
            </div>

            <div class="col-md-8">
              <label class="form-label fw-medium">Local de Alocação *</label>
              <app-lookup-field
                [options]="localOptions()"
                modalTitle="Selecionar Local de Alocação"
                placeholder="Pesquisar local..."
                formControlName="localId"
                [invalid]="form.controls.localId.invalid && form.controls.localId.touched"
              />
              @if (form.controls.localId.invalid && form.controls.localId.touched) {
                <small class="text-danger">Selecione o local de alocação inicial.</small>
              }
            </div>

            <div class="col-md-12">
              <label class="form-label fw-medium">Observações</label>
              <input
                type="text"
                class="form-control"
                placeholder="Estado de conservação, nota fiscal, empenho..."
                formControlName="observacao"
              />
            </div>

            <!-- Assistente IA Human-in-the-Loop (PCASP + Leitura de NF PDF) -->
            <div *appHasPermission="'inteligencia:CREATE'" class="col-12">
              <div class="border rounded p-3 bg-light-subtle">
                <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
                  <div class="fs-12 fw-semibold text-primary">
                    <i class="ri-sparkling-2-line me-1" aria-hidden="true"></i>
                    Assistente IA (Revisão Humana Obrigatória)
                  </div>
                  <div class="d-flex flex-wrap gap-2">
                    <button
                      type="button"
                      class="btn btn-outline-primary btn-sm py-1 px-2 fs-12"
                      [disabled]="classifyingPcasp() || !form.controls.materialId.value"
                      (click)="sugerirPcaspIa()"
                    >
                      @if (classifyingPcasp()) {
                        <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                      } @else {
                        <i class="ri-price-tag-3-line me-1" aria-hidden="true"></i>
                      }
                      Sugerir PCASP / Vida Útil (IA)
                    </button>
                    <button
                      type="button"
                      class="btn btn-outline-success btn-sm py-1 px-2 fs-12"
                      [disabled]="extractingNf()"
                      (click)="nfInput.click()"
                    >
                      @if (extractingNf()) {
                        <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                        Lendo NF...
                      } @else {
                        <i class="ri-file-search-line me-1" aria-hidden="true"></i> Ler Nota Fiscal PDF (IA)
                      }
                    </button>
                    <input
                      #nfInput
                      type="file"
                      class="d-none"
                      accept="application/pdf,image/jpeg,image/png,image/webp"
                      (change)="onNfFileSelected($event)"
                    />
                  </div>
                </div>

                @if (pcaspSuggestion(); as sug) {
                  <div class="alert alert-info py-2 px-3 fs-12 mt-2 mb-0">
                    <div class="fw-semibold">
                      Conta PCASP sugerida: <code>{{ sug.contaPcaspSugerida }}</code>
                      @if (sug.descricaoConta) { — {{ sug.descricaoConta }} }
                    </div>
                    <div>
                      Vida útil: <strong>{{ sug.vidaUtilMesesSugerida ?? '—' }} meses</strong> •
                      Residual: <strong>{{ sug.percentualResidualSugerido ?? '—' }}%</strong> •
                      Depreciável: <strong>{{ sug.depreciavel ? 'Sim' : 'Não' }}</strong>
                    </div>
                    @if (sug.justificativa) {
                      <div class="text-muted mt-1">{{ sug.justificativa }}</div>
                    }
                  </div>
                }

                @if (nfExtraction(); as nf) {
                  <div class="alert alert-warning py-2 px-3 fs-12 mt-2 mb-0">
                    <div class="fw-semibold mb-1">
                      <i class="ri-alert-line me-1" aria-hidden="true"></i>
                      Dados extraídos da NF (confira antes de salvar):
                    </div>
                    <pre class="mb-0 fs-11" style="white-space: pre-wrap">{{ nf.dadosExtraidosJson }}</pre>
                  </div>
                }
              </div>
            </div>
          </div>
        </div>

        <div class="modal-footer py-2 px-3">
          <button type="button" class="btn btn-light border btn-sm" (click)="modal.dismiss()">Cancelar</button>
          <button type="submit" class="btn btn-primary btn-sm" [disabled]="saving()">
            @if (saving()) {
              <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
            }
            <i class="ri-save-line me-1" aria-hidden="true"></i> Registrar Tombamento
          </button>
        </div>
      </form>
    </ng-template>
  `,
})
export class BensListComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly patrimonioService = inject(PatrimonioService);
  private readonly catalogoService = inject(CatalogoService);
  private readonly organizacaoService = inject(OrganizacaoService);
  private readonly inteligenciaService = inject(InteligenciaService);
  private readonly modalService = inject(NgbModal);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  private readonly statusTpl = viewChild<TemplateRef<{ $implicit: BemItem }>>('statusTpl');
  private readonly createModal = viewChild<TemplateRef<unknown>>('createModal');

  protected readonly bens = signal<readonly BemItem[]>([]);
  protected readonly subgrupos = signal<readonly SubgrupoItem[]>([]);
  protected readonly materiais = signal<readonly MaterialItem[]>([]);
  protected readonly marcas = signal<readonly MarcaItem[]>([]);
  protected readonly modelos = signal<readonly ModeloItem[]>([]);
  protected readonly fornecedores = signal<readonly FornecedorItem[]>([]);
  protected readonly entes = signal<readonly EnteItem[]>([]);
  protected readonly unidades = signal<readonly UnidadeGestoraItem[]>([]);
  protected readonly secretarias = signal<readonly SecretariaItem[]>([]);
  protected readonly setores = signal<readonly SetorItem[]>([]);
  protected readonly locais = signal<readonly LocalItem[]>([]);

  protected readonly selectedSubgrupoId = signal<number | null>(null);
  protected readonly selectedMarcaId = signal<number | null>(null);
  protected readonly selectedEnteId = signal<number | null>(null);
  protected readonly selectedSecretariaId = signal<number | null>(null);
  protected readonly selectedSetorId = signal<number | null>(null);
  protected readonly statusFilter = signal<'TODOS' | 'ATIVO' | 'INATIVO' | 'BAIXADO'>('TODOS');
  protected readonly localFilterId = signal<number | null>(null);
  protected readonly searchTerm = signal('');
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(10);
  protected readonly sortParam = signal<string | null>(null);
  protected readonly totalElements = signal(0);

  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly classifyingPcasp = signal(false);
  protected readonly extractingNf = signal(false);
  protected readonly pcaspSuggestion = signal<ClassificacaoPcaspResultadoItem | null>(null);
  protected readonly nfExtraction = signal<ExtracaoNfResultadoItem | null>(null);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);

  protected readonly materialMap = computed(() => new Map(this.materiais().map((m) => [m.id, m.descricao])));
  protected readonly modeloMap = computed(() => new Map(this.modelos().map((m) => [m.id, m.descricao])));
  protected readonly localMap = computed(() => new Map(this.locais().map((l) => [l.id, l.descricao])));

  protected readonly filteredBens = computed(() => {
    const filter = this.statusFilter();
    const list = this.bens();
    if (filter === 'BAIXADO') {
      return list.filter((b) => b.statusBaixa);
    }
    return list;
  });

  protected readonly materialOptions = computed<readonly LookupOption<MaterialItem>[]>(() => {
    const sg = this.selectedSubgrupoId();
    const filtered = sg ? this.materiais().filter((m) => m.subgrupoId === sg) : this.materiais();
    return filtered.map((m) => ({ id: m.id, code: m.id, label: m.descricao, raw: m }));
  });

  protected readonly modeloOptions = computed<readonly LookupOption<ModeloItem>[]>(() => {
    const marca = this.selectedMarcaId();
    const filtered = marca ? this.modelos().filter((m) => m.marcaId === marca) : this.modelos();
    return filtered.map((m) => ({ id: m.id, code: m.id, label: m.descricao, raw: m }));
  });

  protected readonly fornecedorOptions = computed<readonly LookupOption<FornecedorItem>[]>(() =>
    this.fornecedores().map((f) => ({
      id: f.id,
      code: formatCnpj(f.cnpj),
      label: f.nomeFantasia,
      subtitle: f.razaoSocial,
      raw: f,
    })),
  );

  protected readonly filteredUnidades = computed(() => {
    const eid = this.selectedEnteId();
    return eid ? this.unidades().filter((u) => u.enteId === eid) : this.unidades();
  });

  protected readonly filteredSecretarias = computed(() => {
    const ugId = this.form.controls.unidadeGestoraId.value;
    return ugId
      ? this.secretarias().filter((s) => s.unidadeGestoraId === ugId)
      : this.secretarias();
  });

  protected readonly filteredSetores = computed(() => {
    const secId = this.selectedSecretariaId();
    if (secId) {
      return this.setores().filter((st) => st.secretariaId === secId);
    }
    const ugId = this.form.controls.unidadeGestoraId.value;
    if (ugId) {
      const secIds = new Set(this.filteredSecretarias().map((s) => s.id));
      return this.setores().filter((st) => st.secretariaId != null && secIds.has(st.secretariaId));
    }
    return this.setores();
  });

  protected readonly localOptions = computed<readonly LookupOption<LocalItem>[]>(() => {
    const st = this.selectedSetorId();
    let filtered = this.locais();
    if (st) {
      filtered = filtered.filter((l) => l.setorId === st);
    } else if (this.selectedSecretariaId() || this.form.controls.unidadeGestoraId.value) {
      const setorIds = new Set(this.filteredSetores().map((s) => s.id));
      filtered = filtered.filter((l) => l.setorId != null && setorIds.has(l.setorId));
    }
    return filtered.map((l) => ({
      id: l.id,
      code: l.id,
      label: l.descricao,
      subtitle:
        l.latitude !== null && l.latitude !== undefined
          ? `Georreferenciado (${Number(l.latitude).toFixed(4)}, ${Number(l.longitude).toFixed(4)})`
          : 'Sem coordenada',
      raw: l,
    }));
  });

  protected readonly columns = computed<readonly DataTableColumn<BemItem>[]>(() => {
    const mat = this.materialMap();
    const mod = this.modeloMap();
    const loc = this.localMap();
    return [
      { key: 'id', label: 'Tombamento', width: '170px' },
      { key: 'materialId', label: 'Material', formatter: (r) => mat.get(r.materialId) ?? `#${r.materialId}` },
      { key: 'modeloId', label: 'Modelo', formatter: (r) => mod.get(r.modeloId) ?? `#${r.modeloId}` },
      { key: 'serial', label: 'Serial', width: '140px' },
      { key: 'localId', label: 'Local Atual', formatter: (r) => loc.get(r.localId) ?? `#${r.localId}` },
      {
        key: 'situacao',
        label: 'Status',
        align: 'center',
        width: '120px',
        template: this.statusTpl(),
      },
    ];
  });

  // Regra inegociável: NUNCA oferecer botão de exclusão física para bens tombados (apenas Ficha/Baixa)
  protected readonly actions: readonly DataTableAction<BemItem>[] = [
    { id: 'detail', label: 'Abrir Ficha Completa', icon: 'ri-folder-open-line', variant: 'primary', permission: 'patrimonio:READ' },
    { id: 'transfer', label: 'Transferências', icon: 'ri-truck-line', variant: 'secondary', permission: 'patrimonio:READ' },
    { id: 'depreciacao', label: 'Depreciação', icon: 'ri-line-chart-line', variant: 'light', permission: 'patrimonio:READ' },
  ];

  protected readonly form = this.fb.group({
    id: ['', [Validators.required]],
    serial: [''],
    situacao: this.fb.control<SituacaoBem>('ATIVO', [Validators.required]),
    materialId: this.fb.control<number | null>(null, [Validators.required]),
    modeloId: this.fb.control<number | null>(null, [Validators.required]),
    fornecedorId: this.fb.control<number | null>(null, [Validators.required]),
    unidadeGestoraId: this.fb.control<number | null>(null),
    localId: this.fb.control<number | null>(null, [Validators.required]),
    imagem: [''],
    observacao: [''],
  });

  ngOnInit(): void {
    const localQuery = Number(this.route.snapshot.queryParamMap.get('localId'));
    if (Number.isFinite(localQuery) && localQuery > 0) {
      this.localFilterId.set(localQuery);
    }
    this.loadAll();
  }

  protected loadAll(): void {
    this.loading.set(true);
    this.problem.set(null);

    forkJoin({
      bensPage: this.patrimonioService.listBensPaged(this.buildBensQuery()),
      subgrupos: this.catalogoService.listSubgrupos().pipe(catchError(() => of([] as readonly SubgrupoItem[]))),
      materiais: this.catalogoService.listMateriais().pipe(catchError(() => of([] as readonly MaterialItem[]))),
      marcas: this.catalogoService.listMarcas().pipe(catchError(() => of([] as readonly MarcaItem[]))),
      modelos: this.catalogoService.listModelos().pipe(catchError(() => of([] as readonly ModeloItem[]))),
      fornecedores: this.catalogoService.listFornecedores().pipe(catchError(() => of([] as readonly FornecedorItem[]))),
      entes: this.organizacaoService.listEntes().pipe(catchError(() => of([] as readonly EnteItem[]))),
      secretarias: this.organizacaoService.listSecretarias().pipe(catchError(() => of([] as readonly SecretariaItem[]))),
      setores: this.organizacaoService.listSetores().pipe(catchError(() => of([] as readonly SetorItem[]))),
      locais: this.organizacaoService.listLocais().pipe(catchError(() => of([] as readonly LocalItem[]))),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (data) => {
          this.bens.set(data.bensPage.items);
          this.totalElements.set(data.bensPage.page.totalElements);
          this.subgrupos.set(data.subgrupos);
          this.materiais.set(data.materiais);
          this.marcas.set(data.marcas);
          this.modelos.set(data.modelos);
          this.fornecedores.set(data.fornecedores);
          this.entes.set(data.entes);
          this.secretarias.set(data.secretarias);
          this.setores.set(data.setores);
          this.locais.set(data.locais);
          if (data.entes.length > 0) {
            forkJoin(
              data.entes.map((e) =>
                this.organizacaoService
                  .listUnidadesGestoras(e.id)
                  .pipe(catchError(() => of([] as readonly UnidadeGestoraItem[]))),
              ),
            ).subscribe((lists) => this.unidades.set(lists.flat()));
          }
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected loadBensPage(): void {
    this.loading.set(true);
    this.problem.set(null);
    this.patrimonioService
      .listBensPaged(this.buildBensQuery())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.bens.set(res.items);
          this.totalElements.set(res.page.totalElements);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected onPageChange(event: { page: number; pageSize: number }): void {
    this.pageIndex.set(Math.max(0, event.page - 1));
    this.pageSize.set(event.pageSize);
    this.loadBensPage();
  }

  protected onSearchChange(term: string): void {
    this.searchTerm.set(term);
    this.pageIndex.set(0);
    this.loadBensPage();
  }

  protected onSortChange(event: { key: string; direction: 'asc' | 'desc' }): void {
    this.sortParam.set(`${event.key},${event.direction}`);
    this.pageIndex.set(0);
    this.loadBensPage();
  }

  protected onStatusFilter(event: Event): void {
    const val = (event.target as HTMLSelectElement).value as 'TODOS' | 'ATIVO' | 'INATIVO' | 'BAIXADO';
    this.statusFilter.set(val);
    this.pageIndex.set(0);
    this.loadBensPage();
  }

  protected onLocalFilter(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.localFilterId.set(val ? Number(val) : null);
    this.pageIndex.set(0);
    this.loadBensPage();
  }

  private buildBensQuery() {
    const status = this.statusFilter();
    return {
      localId: this.localFilterId(),
      situacao: status === 'ATIVO' || status === 'INATIVO' ? status : null,
      busca: this.searchTerm().trim() || null,
      page: this.pageIndex(),
      size: this.pageSize(),
      sort: this.sortParam(),
    };
  }

  protected onSubgrupoChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedSubgrupoId.set(val ? Number(val) : null);
    this.form.controls.materialId.setValue(null);
  }

  protected onMarcaChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedMarcaId.set(val ? Number(val) : null);
    this.form.controls.modeloId.setValue(null);
  }

  protected onEnteChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedEnteId.set(val ? Number(val) : null);
    this.form.controls.unidadeGestoraId.setValue(null);
    this.selectedSecretariaId.set(null);
    this.selectedSetorId.set(null);
    this.form.controls.localId.setValue(null);
  }

  protected onUgChange(): void {
    this.selectedSecretariaId.set(null);
    this.selectedSetorId.set(null);
    this.form.controls.localId.setValue(null);
  }

  protected onSecretariaChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedSecretariaId.set(val ? Number(val) : null);
    this.selectedSetorId.set(null);
    this.form.controls.localId.setValue(null);
  }

  protected onSetorChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedSetorId.set(val ? Number(val) : null);
    this.form.controls.localId.setValue(null);
  }

  protected formatSec(sec: SecretariaItem): string {
    return formatSecretariaLabel(sec);
  }

  protected generateTombamento(): void {
    const year = new Date().getFullYear();
    const randomPart =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().slice(0, 8).toUpperCase()
        : Math.random().toString(36).slice(2, 10).toUpperCase();
    this.form.controls.id.setValue(`MT-${year}-${randomPart}`);
  }

  protected openCreateModal(): void {
    this.selectedSubgrupoId.set(null);
    this.selectedMarcaId.set(null);
    this.selectedEnteId.set(null);
    this.selectedSecretariaId.set(null);
    this.selectedSetorId.set(null);
    this.pcaspSuggestion.set(null);
    this.nfExtraction.set(null);
    this.form.reset({
      id: '',
      serial: '',
      situacao: 'ATIVO',
      materialId: null,
      modeloId: null,
      fornecedorId: null,
      unidadeGestoraId: null,
      localId: null,
      imagem: '',
      observacao: '',
    });
    const tpl = this.createModal();
    if (tpl) {
      this.modalService.open(tpl, { size: 'xl', centered: true, scrollable: true });
    }
  }

  protected sugerirPcaspIa(): void {
    const matId = this.form.controls.materialId.value;
    if (!matId) return;
    const descricaoMaterial = this.materialMap().get(matId) ?? `Material #${matId}`;

    this.classifyingPcasp.set(true);
    this.pcaspSuggestion.set(null);
    this.inteligenciaService
      .classificarPcasp({ descricaoMaterial })
      .pipe(finalize(() => this.classifyingPcasp.set(false)))
      .subscribe({
        next: (res) => {
          this.pcaspSuggestion.set(res);
          const obsAtual = this.form.controls.observacao.value.trim();
          const nota = `PCASP sugerido (IA): ${res.contaPcaspSugerida}`;
          if (!obsAtual.includes(res.contaPcaspSugerida)) {
            this.form.controls.observacao.setValue(obsAtual ? `${obsAtual} | ${nota}` : nota);
          }
          this.toastService.info('Classificação PCASP sugerida pela IA — revise antes de salvar.');
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected onNfFileSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.item(0);
    inputEl.value = '';
    if (!file) return;

    this.extractingNf.set(true);
    this.nfExtraction.set(null);
    this.inteligenciaService
      .extrairNf(file)
      .pipe(finalize(() => this.extractingNf.set(false)))
      .subscribe({
        next: (res) => {
          this.nfExtraction.set(res);
          try {
            const parsed = res.dadosExtraidosJson
              ? (JSON.parse(res.dadosExtraidosJson) as Record<string, unknown>)
              : null;
            if (parsed) {
              const serial = parsed['serial'] ?? parsed['numeroSerie'];
              if (typeof serial === 'string' && serial.trim() && !this.form.controls.serial.value) {
                this.form.controls.serial.setValue(serial.trim().toUpperCase());
              }
              const nf = parsed['notaFiscal'] ?? parsed['numeroNota'] ?? parsed['numero'];
              if (typeof nf === 'string' && nf.trim()) {
                const currentObs = this.form.controls.observacao.value.trim();
                const tag = `NF ${nf.trim()}`;
                if (!currentObs.includes(tag)) {
                  this.form.controls.observacao.setValue(currentObs ? `${currentObs} | ${tag}` : tag);
                }
              }
            }
          } catch {
            // JSON livre exibido no bloco de revisão
          }
          this.toastService.info('Dados da NF extraídos pela IA — confira todos os campos.');
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected save(modal: { close: () => void }): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const val = this.form.getRawValue();
    const bemId = val.id.trim();

    this.patrimonioService
      .createBem({
        id: bemId,
        serial: val.serial.trim() || null,
        situacao: val.situacao,
        materialId: val.materialId as number,
        modeloId: val.modeloId as number,
        fornecedorId: val.fornecedorId as number,
        unidadeGestoraId: val.unidadeGestoraId,
        localId: val.localId as number,
        imagem: val.imagem.trim() || null,
        observacao: val.observacao.trim() || null,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.toastService.success(`Bem "${bemId}" tombado com sucesso.`);
          modal.close();
          void this.router.navigate(['/patrimonio/bens', bemId]);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected openDetail(bem: BemItem, tab?: string): void {
    void this.router.navigate(['/patrimonio/bens', bem.id], {
      queryParams: tab ? { tab } : undefined,
    });
  }

  protected onAction(event: DataTableActionEvent<BemItem>): void {
    if (event.actionId === 'detail') {
      this.openDetail(event.row);
    } else if (event.actionId === 'transfer') {
      this.openDetail(event.row, 'transferencias');
    } else if (event.actionId === 'depreciacao') {
      this.openDetail(event.row, 'depreciacao');
    }
  }
}
