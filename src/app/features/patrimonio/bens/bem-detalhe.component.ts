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
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AccountProfile } from '../../../core/auth/auth.model';
import { ParsedProblemDetail, parseBlobHttpError, parseHttpError } from '../../../core/http/problem-detail.model';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmDialogService } from '../../../core/services/confirm-dialog.service';
import { ImageUploadComponent } from '../../../shared/components/image-upload/image-upload.component';
import { MapViewerComponent } from '../../../shared/components/map/map-viewer.component';
import { MapMarkerItem } from '../../../shared/components/map/map.model';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { ProblemAlertComponent } from '../../../shared/components/problem-alert/problem-alert.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { UppercaseDirective } from '../../../shared/directives/uppercase.directive';
import { FornecedorItem, MaterialItem, ModeloItem } from '../../catalogo/catalogo.model';
import { CatalogoService } from '../../catalogo/catalogo.service';
import { IdentidadeService } from '../../identidade/identidade.service';
import { LocalItem } from '../../organizacao/organizacao.model';
import { OrganizacaoService } from '../../organizacao/organizacao.service';
import { RelatorioService } from '../../relatorios/relatorio.service';
import { BemItem, SituacaoBem } from '../patrimonio.model';
import { PatrimonioService } from '../patrimonio.service';
import { BemAnexosTabComponent } from './tabs/bem-anexos-tab.component';
import { BemBaixaTabComponent } from './tabs/bem-baixa-tab.component';
import { BemDepreciacaoTabComponent } from './tabs/bem-depreciacao-tab.component';
import { BemTermosTabComponent } from './tabs/bem-termos-tab.component';
import { BemTransferenciasTabComponent } from './tabs/bem-transferencias-tab.component';

export type BemTabKey =
  | 'geral'
  | 'anexos'
  | 'mapa'
  | 'transferencias'
  | 'termos'
  | 'depreciacao'
  | 'baixa';

@Component({
  selector: 'app-bem-detalhe',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    ProblemAlertComponent,
    StatusBadgeComponent,
    ImageUploadComponent,
    MapViewerComponent,
    HasPermissionDirective,
    UppercaseDirective,
    BemAnexosTabComponent,
    BemTransferenciasTabComponent,
    BemTermosTabComponent,
    BemDepreciacaoTabComponent,
    BemBaixaTabComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      [title]="'Bem Patrimonial — ' + id()"
      [subtitle]="materialLabel() + ' • ' + modeloLabel()"
      [breadcrumbs]="[
        { label: 'Gestão Patrimonial' },
        { label: 'Bens Patrimoniais', path: '/patrimonio/bens' },
        { label: id() }
      ]"
      [showListButton]="true"
      listLabel="Voltar à Listagem"
      (listClick)="goBack()"
    >
      @if (bem(); as current) {
        <app-status-badge [status]="current.statusBaixa ? 'BAIXADO' : current.situacao" />
        <button
          *appHasPermission="'relatorios:READ'"
          type="button"
          class="btn btn-outline-primary btn-sm"
          [disabled]="emittingTermo()"
          (click)="emitirTermoPdf()"
        >
          @if (emittingTermo()) {
            <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
          } @else {
            <i class="ri-file-pdf-2-line me-1" aria-hidden="true"></i>
          }
          Emitir Termo de Responsabilidade (PDF)
        </button>
      }
      <button type="button" class="btn btn-light border btn-sm" (click)="loadAll()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Recarregar
      </button>
    </app-page-header>

    <app-problem-alert
      [problem]="problem()"
      (dismissed)="problem.set(null)"
      (reloadRequested)="loadAll()"
    />

    @if (loading() && !bem()) {
      <div class="card custom-card">
        <div class="card-body text-center py-5 text-muted">
          <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
          Carregando ficha do bem patrimonial...
        </div>
      </div>
    } @else if (bem(); as current) {
      <!-- Resumo Rápido -->
      <div class="card custom-card mb-3 no-print">
        <div class="card-body py-3">
          <div class="row g-3 fs-13">
            <div class="col-md-3">
              <div class="text-muted fs-11 text-uppercase">Material</div>
              <div class="fw-semibold">{{ materialLabel() }}</div>
            </div>
            <div class="col-md-2">
              <div class="text-muted fs-11 text-uppercase">Modelo</div>
              <div class="fw-medium">{{ modeloLabel() }}</div>
            </div>
            <div class="col-md-2">
              <div class="text-muted fs-11 text-uppercase">Fornecedor</div>
              <div class="fw-medium">{{ fornecedorLabel() }}</div>
            </div>
            <div class="col-md-3">
              <div class="text-muted fs-11 text-uppercase">Local Atual</div>
              <div class="fw-medium">{{ localLabel() }}</div>
            </div>
            <div class="col-md-2 text-md-end">
              <div class="text-muted fs-11 text-uppercase">Controle Otimista</div>
              <span class="badge bg-light text-dark border">v{{ current.version }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Abas no padrão Xintra -->
      <div class="card custom-card mb-0">
        <div class="card-header pb-0 border-bottom-0 no-print">
          <ul class="nav nav-tabs card-header-tabs flex-wrap" role="tablist">
            <li class="nav-item">
              <button type="button" class="nav-link" [class.active]="activeTab() === 'geral'" (click)="setTab('geral')">
                <i class="ri-file-list-3-line me-1" aria-hidden="true"></i> Dados Gerais
              </button>
            </li>
            <li class="nav-item">
              <button type="button" class="nav-link" [class.active]="activeTab() === 'anexos'" (click)="setTab('anexos')">
                <i class="ri-attachment-2 me-1" aria-hidden="true"></i> Anexos / Documentos
              </button>
            </li>
            <li class="nav-item">
              <button type="button" class="nav-link" [class.active]="activeTab() === 'mapa'" (click)="setTab('mapa')">
                <i class="ri-map-pin-2-line me-1" aria-hidden="true"></i> Mapa / Localização
              </button>
            </li>
            <li class="nav-item">
              <button type="button" class="nav-link" [class.active]="activeTab() === 'transferencias'" (click)="setTab('transferencias')">
                <i class="ri-truck-line me-1" aria-hidden="true"></i> Transferências
              </button>
            </li>
            <li class="nav-item">
              <button type="button" class="nav-link" [class.active]="activeTab() === 'termos'" (click)="setTab('termos')">
                <i class="ri-file-check-line me-1" aria-hidden="true"></i> Termos de Responsabilidade
              </button>
            </li>
            <li class="nav-item">
              <button type="button" class="nav-link" [class.active]="activeTab() === 'depreciacao'" (click)="setTab('depreciacao')">
                <i class="ri-line-chart-line me-1" aria-hidden="true"></i> Depreciação
              </button>
            </li>
            <li class="nav-item">
              <button type="button" class="nav-link" [class.active]="activeTab() === 'baixa'" (click)="setTab('baixa')">
                <i class="ri-archive-line me-1" aria-hidden="true"></i> Baixa Patrimonial
              </button>
            </li>
          </ul>
        </div>

        <div class="card-body">
          @switch (activeTab()) {
            @case ('geral') {
              @if (current.statusBaixa) {
                <div class="alert alert-danger fs-13 mb-3">
                  <i class="ri-lock-2-line me-1" aria-hidden="true"></i>
                  Este bem está <strong>BAIXADO</strong>. Alterações cadastrais, transferências e novas
                  depreciações estão bloqueadas.
                </div>
              }

              <div class="mb-4 pb-3 border-bottom">
                <app-image-upload
                  label="Foto Principal do Bem (Silo S3)"
                  [currentImageUrl]="bemImagemUrl()"
                  [revision]="imagemRevision()"
                  [hasImage]="!!current.imagem"
                  [allowRemove]="true"
                  [disabled]="current.statusBaixa"
                  [uploading]="uploadingFoto()"
                  previewSize="96px"
                  (fileSelected)="onBemFotoSelected($event)"
                  (removeRequested)="onBemFotoRemove()"
                />
              </div>

              <form [formGroup]="editForm" (ngSubmit)="saveGeneral()" novalidate>
                <div class="row g-3">
                  <div class="col-md-6">
                    <label class="form-label fw-medium">Situação *</label>
                    <select class="form-select" formControlName="situacao" [attr.disabled]="current.statusBaixa ? true : null">
                      <option value="ATIVO">ATIVO</option>
                      <option value="INATIVO">INATIVO</option>
                    </select>
                  </div>

                  <div class="col-md-6">
                    <label class="form-label fw-medium">Número de Série (Serial)</label>
                    <input
                      type="text"
                      class="form-control"
                      appUppercase
                      formControlName="serial"
                      [readOnly]="current.statusBaixa"
                    />
                  </div>

                  <div class="col-md-12">
                    <label class="form-label fw-medium">Observação</label>
                    <textarea
                      rows="3"
                      class="form-control"
                      formControlName="observacao"
                      [readOnly]="current.statusBaixa"
                    ></textarea>
                  </div>
                </div>

                @if (!current.statusBaixa) {
                  <div class="mt-4 d-flex justify-content-end">
                    <button
                      *appHasPermission="'patrimonio:UPDATE'"
                      type="submit"
                      class="btn btn-primary"
                      [disabled]="saving()"
                    >
                      @if (saving()) {
                        <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                      }
                      <i class="ri-save-line me-1" aria-hidden="true"></i> Salvar Alterações
                    </button>
                  </div>
                }
              </form>
            }

            @case ('anexos') {
              <app-bem-anexos-tab [bem]="current" />
            }

            @case ('mapa') {
              <div class="mb-3 d-flex flex-wrap justify-content-between align-items-center gap-2 fs-13">
                <div>
                  <strong>Local Atual:</strong> {{ localLabel() }}
                </div>
                <div class="text-muted">
                  @if (bemMarker(); as mk) {
                    Coordenada SRID 4326:
                    <code>{{ mk.latitude.toFixed(6) }}, {{ mk.longitude.toFixed(6) }}</code>
                  } @else {
                    Local ainda não georreferenciado. Defina a coordenada em <strong>Organização → Locais & Mapa</strong>.
                  }
                </div>
              </div>
              <app-map-viewer [markers]="bemMarker() ? [bemMarker()!] : []" height="380px" />
            }

            @case ('transferencias') {
              <app-bem-transferencias-tab
                [bem]="current"
                [locais]="locais()"
                (bemChanged)="loadAll()"
              />
            }

            @case ('termos') {
              <app-bem-termos-tab
                [bem]="current"
                [users]="users()"
                [materialLabel]="materialLabel()"
                [localLabel]="localLabel()"
              />
            }

            @case ('depreciacao') {
              <app-bem-depreciacao-tab [bem]="current" />
            }

            @case ('baixa') {
              <app-bem-baixa-tab [bem]="current" (bemChanged)="loadAll()" />
            }
          }
        </div>
      </div>
    }
  `,
})
export class BemDetalheComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly patrimonioService = inject(PatrimonioService);
  private readonly catalogoService = inject(CatalogoService);
  private readonly organizacaoService = inject(OrganizacaoService);
  private readonly identidadeService = inject(IdentidadeService);
  private readonly relatorioService = inject(RelatorioService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toastService = inject(ToastService);

  readonly id = input.required<string>();

  protected readonly bem = signal<BemItem | null>(null);
  protected readonly materiais = signal<readonly MaterialItem[]>([]);
  protected readonly modelos = signal<readonly ModeloItem[]>([]);
  protected readonly fornecedores = signal<readonly FornecedorItem[]>([]);
  protected readonly locais = signal<readonly LocalItem[]>([]);
  protected readonly users = signal<readonly AccountProfile[]>([]);

  protected readonly activeTab = signal<BemTabKey>('geral');
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly uploadingFoto = signal(false);
  protected readonly imagemRevision = signal(0);
  protected readonly emittingTermo = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);

  protected readonly bemImagemUrl = computed(() => {
    const b = this.bem();
    return b && b.imagem ? this.patrimonioService.getBemImagemUrl(b.id) : null;
  });

  protected readonly materialLabel = computed(() => {
    const b = this.bem();
    if (!b) return '—';
    return this.materiais().find((m) => m.id === b.materialId)?.descricao ?? `Material #${b.materialId}`;
  });

  protected readonly modeloLabel = computed(() => {
    const b = this.bem();
    if (!b) return '—';
    return this.modelos().find((m) => m.id === b.modeloId)?.descricao ?? `Modelo #${b.modeloId}`;
  });

  protected readonly fornecedorLabel = computed(() => {
    const b = this.bem();
    if (!b) return '—';
    return this.fornecedores().find((f) => f.id === b.fornecedorId)?.nomeFantasia ?? `Fornecedor #${b.fornecedorId}`;
  });

  protected readonly currentLocal = computed(() => {
    const b = this.bem();
    if (!b) return null;
    return this.locais().find((l) => l.id === b.localId) ?? null;
  });

  protected readonly localLabel = computed(() => {
    const b = this.bem();
    if (!b) return '—';
    return this.currentLocal()?.descricao ?? `Local #${b.localId}`;
  });

  protected readonly bemMarker = computed<MapMarkerItem | null>(() => {
    const b = this.bem();
    if (!b) return null;
    const lat = b.latitude ?? this.currentLocal()?.latitude;
    const lng = b.longitude ?? this.currentLocal()?.longitude;
    if (lat === null || lat === undefined || lng === null || lng === undefined) {
      return null;
    }
    return {
      id: b.id,
      latitude: Number(lat),
      longitude: Number(lng),
      title: `Bem ${b.id}`,
      subtitle: `${this.materialLabel()} • ${this.localLabel()}`,
      color: b.statusBaixa ? '#c62828' : '#1b3281',
    };
  });

  protected readonly editForm = this.fb.group({
    situacao: this.fb.control<SituacaoBem>('ATIVO', [Validators.required]),
    serial: [''],
    imagem: [''],
    observacao: [''],
  });

  ngOnInit(): void {
    const tabParam = this.route.snapshot.queryParamMap.get('tab') as BemTabKey | null;
    if (
      tabParam &&
      ['geral', 'mapa', 'transferencias', 'termos', 'depreciacao', 'baixa'].includes(tabParam)
    ) {
      this.activeTab.set(tabParam);
    }
    this.loadAll();
  }

  protected setTab(tab: BemTabKey): void {
    this.activeTab.set(tab);
  }

  protected goBack(): void {
    void this.router.navigate(['/patrimonio/bens']);
  }

  protected loadAll(): void {
    this.loading.set(true);
    this.problem.set(null);

    forkJoin({
      bem: this.patrimonioService.getBem(this.id()),
      materiais: this.catalogoService.listMateriais().pipe(catchError(() => of([] as readonly MaterialItem[]))),
      modelos: this.catalogoService.listModelos().pipe(catchError(() => of([] as readonly ModeloItem[]))),
      fornecedores: this.catalogoService.listFornecedores().pipe(catchError(() => of([] as readonly FornecedorItem[]))),
      locais: this.organizacaoService.listLocais().pipe(catchError(() => of([] as readonly LocalItem[]))),
      users: this.identidadeService.listAccounts().pipe(catchError(() => of([] as readonly AccountProfile[]))),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.bem.set(res.bem);
          this.materiais.set(res.materiais);
          this.modelos.set(res.modelos);
          this.fornecedores.set(res.fornecedores);
          this.locais.set(res.locais);
          this.users.set(res.users);

          this.editForm.patchValue({
            situacao: res.bem.situacao,
            serial: res.bem.serial ?? '',
            imagem: res.bem.imagem ?? '',
            observacao: res.bem.observacao ?? '',
          });
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected onBemFotoSelected(file: File): void {
    const current = this.bem();
    if (!current || current.statusBaixa) {
      return;
    }
    this.uploadingFoto.set(true);
    this.problem.set(null);
    this.patrimonioService
      .uploadBemImagem(current.id, file)
      .pipe(finalize(() => this.uploadingFoto.set(false)))
      .subscribe({
        next: (updated) => {
          this.bem.set(updated);
          this.editForm.patchValue({ imagem: updated.imagem ?? '' });
          this.imagemRevision.update((n) => n + 1);
          this.toastService.success('Foto do bem enviada com sucesso para o Silo S3.');
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected async onBemFotoRemove(): Promise<void> {
    const current = this.bem();
    if (!current || current.statusBaixa) {
      return;
    }
    const ok = await this.confirmDialog.confirm({
      title: 'Remover Foto do Bem',
      text: `Deseja remover a foto principal do bem ${current.id}?`,
      confirmButtonText: 'Sim, remover',
      danger: true,
    });
    if (!ok) {
      return;
    }
    this.uploadingFoto.set(true);
    this.patrimonioService
      .removeBemImagem(current.id)
      .pipe(finalize(() => this.uploadingFoto.set(false)))
      .subscribe({
        next: () => {
          this.toastService.success('Foto principal removida.');
          this.imagemRevision.update((n) => n + 1);
          this.loadAll();
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected emitirTermoPdf(): void {
    const current = this.bem();
    if (!current) {
      return;
    }
    this.emittingTermo.set(true);
    this.problem.set(null);
    this.relatorioService
      .emitirTermoResponsabilidade(current.id, 'PDF', false)
      .pipe(finalize(() => this.emittingTermo.set(false)))
      .subscribe({
        next: (file) =>
          this.relatorioService.openPdfPreview(
            file,
            `Termo de Responsabilidade — Bem ${current.id}`,
          ),
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            void parseBlobHttpError(err).then((parsed) => this.problem.set(parsed));
          }
        },
      });
  }

  protected saveGeneral(): void {
    const current = this.bem();
    if (!current || current.statusBaixa || this.editForm.invalid) {
      return;
    }

    this.saving.set(true);
    this.problem.set(null);
    const val = this.editForm.getRawValue();

    this.patrimonioService
      .updateBem(current.id, {
        situacao: val.situacao,
        serial: val.serial.trim() || null,
        imagem: val.imagem.trim() || null,
        observacao: val.observacao.trim() || null,
        version: current.version,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.toastService.success('Dados do bem atualizados com sucesso.');
          this.loadAll();
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }
}
