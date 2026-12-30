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
import { ParsedProblemDetail, parseHttpError } from '../../core/http/problem-detail.model';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { ToastService } from '../../core/services/toast.service';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { ProblemAlertComponent } from '../../shared/components/problem-alert/problem-alert.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { yearMonthValidator } from '../../shared/validators/br.validators';
import { EnteItem, UnidadeGestoraItem } from '../organizacao/organizacao.model';
import { OrganizacaoService } from '../organizacao/organizacao.service';
import {
  CriticaTceItem,
  LayoutTceItem,
  MapeamentoTceItem,
  RemessaTceItem,
  TIPOS_CARGA_TCE,
  TipoCargaTce,
  resolveCorrectionRoute,
} from './integracao-tce.model';
import { IntegracaoTceService } from './integracao-tce.service';

@Component({
  selector: 'app-integracao-tce',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    NgbPagination,
    PageHeaderComponent,
    ProblemAlertComponent,
    StatusBadgeComponent,
    HasPermissionDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      title="Prestação de Contas (TCE)"
      subtitle="Integração plugável com Tribunais de Contas — layouts carregados dinamicamente do Back-End (NACIONAL_MCASP / APLIC TCE-MT)"
      [breadcrumbs]="[{ label: 'Controle & Relatórios' }, { label: 'Prestação de Contas (TCE)' }]"
    >
      <button type="button" class="btn btn-light border btn-sm" (click)="loadInitial()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar Layouts
      </button>
    </app-page-header>

    <app-problem-alert
      [problem]="problem()"
      (dismissed)="problem.set(null)"
      (reloadRequested)="loadInitial()"
    />

    <!-- Navegação entre Remessas e Tabela De-Para TCE (Fase 16) -->
    <ul class="nav nav-pills mb-3 gap-2">
      <li class="nav-item">
        <button
          type="button"
          class="nav-link py-2 px-3 fs-13"
          [class.active]="activeSection() === 'remessas'"
          (click)="activeSection.set('remessas')"
        >
          <i class="ri-send-plane-2-line me-1" aria-hidden="true"></i>
          Geração &amp; Histórico de Remessas ({{ totalRemessas() }})
        </button>
      </li>
      <li class="nav-item">
        <button
          type="button"
          class="nav-link py-2 px-3 fs-13"
          [class.active]="activeSection() === 'mapeamentos'"
          (click)="openMapeamentosSection()"
        >
          <i class="ri-git-branch-line me-1" aria-hidden="true"></i>
          Tabela De-Para TCE ({{ mapeamentos().length }})
        </button>
      </li>
    </ul>

    @if (activeSection() === 'remessas') {
    <!-- Parâmetros da Remessa -->
    <div class="card custom-card mb-3">
      <div class="card-header d-flex justify-content-between align-items-center py-2">
        <span class="fw-semibold fs-14">
          <i class="ri-government-line text-primary me-1" aria-hidden="true"></i>
          Configuração da Carga / Remessa TCE
        </span>
        <span class="badge bg-primary-transparent text-primary">
          {{ layouts().length }} adaptador(es) ativo(s)
        </span>
      </div>

      <form [formGroup]="form" novalidate>
        <div class="card-body">
          <div class="row g-3">
            <div class="col-md-4">
              <label class="form-label fs-13 fw-medium">Ente Público *</label>
              <select
                class="form-select"
                formControlName="enteId"
                [class.is-invalid]="form.controls.enteId.invalid && form.controls.enteId.touched"
                (change)="onEnteChange()"
              >
                <option [ngValue]="null">Selecione o Ente...</option>
                @for (e of entes(); track e.id) {
                  <option [ngValue]="e.id">{{ e.uf }} — {{ e.nome }}</option>
                }
              </select>
            </div>

            <div class="col-md-4">
              <label class="form-label fs-13 fw-medium">Unidade Gestora (UG) *</label>
              <select
                class="form-select"
                formControlName="unidadeGestoraId"
                [class.is-invalid]="form.controls.unidadeGestoraId.invalid && form.controls.unidadeGestoraId.touched"
              >
                <option [ngValue]="null">Selecione a UG...</option>
                @for (ug of unidades(); track ug.id) {
                  <option [ngValue]="ug.id">{{ ug.codigo }} — {{ ug.nome }}</option>
                }
              </select>
            </div>

            <div class="col-md-4">
              <label class="form-label fs-13 fw-medium">Layout / Adaptador TCE *</label>
              <select
                class="form-select"
                formControlName="layoutKey"
                [class.is-invalid]="form.controls.layoutKey.invalid && form.controls.layoutKey.touched"
              >
                <option value="">Selecione o layout disponível...</option>
                @for (layout of layouts(); track layout.tceCodigo + ':' + layout.layoutVersao) {
                  <option [value]="layout.tceCodigo + '::' + layout.layoutVersao">
                    {{ layout.tceCodigo }} (v{{ layout.layoutVersao }})
                  </option>
                }
              </select>
            </div>

            <div class="col-md-4">
              <label class="form-label fs-13 fw-medium">Competência (YYYY-MM) *</label>
              <input
                type="text"
                class="form-control"
                maxlength="7"
                placeholder="2026-12"
                formControlName="competencia"
                [class.is-invalid]="form.controls.competencia.invalid && form.controls.competencia.touched"
              />
              <div class="invalid-feedback">Informe uma competência válida (YYYY-MM).</div>
            </div>

            <div class="col-md-4">
              <label class="form-label fs-13 fw-medium">Tipo de Carga *</label>
              <select class="form-select" formControlName="tipoCarga">
                @for (tipo of tiposCarga; track tipo.value) {
                  <option [value]="tipo.value">{{ tipo.label }}</option>
                }
              </select>
            </div>

            <div class="col-md-4 d-flex align-items-end gap-2">
              <button
                type="button"
                class="btn btn-outline-primary flex-fill"
                [disabled]="validating() || generating()"
                (click)="preValidar()"
              >
                @if (validating()) {
                  <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                } @else {
                  <i class="ri-shield-check-line me-1" aria-hidden="true"></i>
                }
                Pré-Validar
              </button>

              <button
                *appHasPermission="'integracao_tce:CREATE'"
                type="button"
                class="btn btn-primary flex-fill"
                [disabled]="validating() || generating()"
                (click)="gerarRemessa()"
              >
                @if (generating()) {
                  <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                } @else {
                  <i class="ri-file-zip-line me-1" aria-hidden="true"></i>
                }
                Gerar Remessa
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>

    <!-- Painel de Pré-Validação (Críticas + Links HATEOAS de Correção) -->
    @if (preValidationExecuted()) {
      <div class="card custom-card mb-3">
        <div class="card-header d-flex justify-content-between align-items-center py-2">
          <span class="fw-semibold fs-14">
            <i class="ri-stethoscope-line text-primary me-1" aria-hidden="true"></i>
            Resultado da Pré-Validação
          </span>
          <div class="d-flex gap-2">
            <span class="badge bg-danger">{{ erroCount() }} erro(s) impeditivo(s)</span>
            <span class="badge bg-warning text-dark">{{ avisoCount() }} aviso(s)</span>
          </div>
        </div>

        <div class="card-body p-0">
          @if (criticas().length === 0) {
            <div class="p-4 text-center text-success">
              <i class="ri-checkbox-circle-line fs-28 d-block mb-1" aria-hidden="true"></i>
              <strong>Nenhuma pendência encontrada!</strong>
              <div class="fs-12 text-muted mt-1">
                Os dados estão aptos para geração e validação XSD da remessa.
              </div>
            </div>
          } @else {
            <div class="table-responsive">
              <table class="table table-sm table-hover align-middle mb-0">
                <thead class="table-light">
                  <tr>
                    <th style="width: 150px">Severidade</th>
                    <th style="width: 180px">Campo</th>
                    <th>Mensagem da Crítica</th>
                    <th class="text-end" style="width: 130px">Correção</th>
                  </tr>
                </thead>
                <tbody>
                  @for (c of criticas(); track $index) {
                    <tr>
                      <td><app-status-badge [status]="c.severidade" /></td>
                      <td><code>{{ c.campo || '—' }}</code></td>
                      <td class="fs-13">{{ c.mensagem }}</td>
                      <td class="text-end">
                        @if (resolveLink(c.linkCorrecao); as route) {
                          <a [routerLink]="route" class="btn btn-sm btn-outline-primary py-0 px-2">
                            <i class="ri-external-link-line me-1" aria-hidden="true"></i> Corrigir
                          </a>
                        } @else if (c.linkCorrecao) {
                          <small class="text-muted">{{ c.linkCorrecao }}</small>
                        } @else {
                          <span class="text-muted">—</span>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </div>
      </div>
    }

    <!-- Consulta & Histórico Paginado de Remessas Geradas (Servidor) -->
    <div class="row g-3">
      <div class="col-xl-4">
        <div class="card custom-card h-100 mb-0">
          <div class="card-header py-2 d-flex justify-content-between align-items-center gap-2">
            <span class="fw-semibold fs-14">Histórico de Remessas ({{ totalRemessas() }})</span>
            <button
              type="button"
              class="btn btn-light border btn-sm py-0 px-2"
              (click)="loadRemessasPaged()"
              [disabled]="loadingRemessas()"
              title="Atualizar histórico"
            >
              <i class="ri-refresh-line" aria-hidden="true"></i>
            </button>
          </div>
          <div class="card-body">
            <div class="input-group input-group-sm mb-3">
              <input
                type="number"
                min="1"
                class="form-control"
                placeholder="Buscar ID da remessa..."
                [value]="searchRemessaId()"
                (input)="searchRemessaId.set($any($event.target).value)"
                (keydown.enter)="openRemessaById()"
              />
              <button type="button" class="btn btn-primary" (click)="openRemessaById()">
                <i class="ri-search-line" aria-hidden="true"></i>
              </button>
            </div>

            <div class="list-group list-group-flush">
              @for (remItem of remessasPageItems(); track remItem.id) {
                <button
                  type="button"
                  class="list-group-item list-group-item-action d-flex justify-content-between align-items-center py-2 px-2"
                  [class.active]="selectedRemessa()?.id === remItem.id"
                  (click)="selectedRemessa.set(remItem)"
                >
                  <div class="text-start overflow-hidden">
                    <div class="fw-semibold fs-13 text-truncate">
                      <i class="ri-file-zip-line me-1" aria-hidden="true"></i>
                      #{{ remItem.id }} • {{ remItem.tceCodigo }} ({{ remItem.competencia }})
                    </div>
                    <div
                      class="fs-11 text-truncate"
                      [class.opacity-75]="selectedRemessa()?.id === remItem.id"
                      [class.text-muted]="selectedRemessa()?.id !== remItem.id"
                    >
                      {{ remItem.tipoCarga }} • {{ remItem.status }}
                    </div>
                  </div>
                  <i class="ri-arrow-right-s-line flex-shrink-0" aria-hidden="true"></i>
                </button>
              } @empty {
                <div class="text-muted fs-12 text-center py-3">
                  Nenhuma remessa registrada no servidor para os filtros atuais.
                </div>
              }
            </div>

            @if (totalRemessas() > remessasPageSize) {
              <div class="mt-3 d-flex justify-content-center">
                <ngb-pagination
                  class="mb-0"
                  size="sm"
                  [collectionSize]="totalRemessas()"
                  [page]="remessasPage()"
                  [pageSize]="remessasPageSize"
                  [maxSize]="4"
                  (pageChange)="onRemessasPageChange($event)"
                />
              </div>
            }
          </div>
        </div>
      </div>

      <div class="col-xl-8">
        <div class="card custom-card h-100 mb-0">
          <div class="card-header d-flex justify-content-between align-items-center py-2 flex-wrap gap-2">
            <span class="fw-semibold fs-14">Detalhes do Pacote & Protocolo</span>
            @if (selectedRemessa(); as rem) {
              <app-status-badge [status]="rem.status" />
            }
          </div>

          <div class="card-body">
            @if (!selectedRemessa()) {
              <div class="text-center text-muted py-5 fs-13">
                <i class="ri-file-shield-2-line fs-32 d-block mb-2 text-primary" aria-hidden="true"></i>
                Gere uma nova remessa acima ou selecione uma remessa no histórico para baixar o arquivo
                validado (XML/ZIP ou JSON) e registrar o protocolo do TCE.
              </div>
            } @else if (selectedRemessa(); as rem) {
              <div class="row g-3 fs-13 mb-4">
                <div class="col-md-4">
                  <div class="text-muted fs-12">Remessa / Layout</div>
                  <div class="fw-bold">#{{ rem.id }} • {{ rem.tceCodigo }} (v{{ rem.layoutVersao }})</div>
                </div>
                <div class="col-md-4">
                  <div class="text-muted fs-12">Competência / Carga</div>
                  <div class="fw-medium">{{ rem.competencia }} • {{ rem.tipoCarga }}</div>
                </div>
                <div class="col-md-4">
                  <div class="text-muted fs-12">Gerado Em</div>
                  <div>{{ rem.geradoEm || '—' }}</div>
                </div>
                <div class="col-md-8">
                  <div class="text-muted fs-12">Integridade (Hash SHA-256)</div>
                  <div class="d-flex align-items-center gap-2">
                    <code class="text-break fs-11">{{ rem.hashSha256 || '—' }}</code>
                    @if (rem.hashSha256) {
                      <button
                        type="button"
                        class="btn btn-light border btn-sm py-0 px-2"
                        title="Copiar SHA-256"
                        (click)="copyHash(rem.hashSha256)"
                      >
                        <i class="ri-file-copy-line" aria-hidden="true"></i>
                      </button>
                    }
                  </div>
                </div>
                <div class="col-md-4">
                  <div class="text-muted fs-12">Protocolo TCE</div>
                  <div class="fw-semibold text-success">{{ rem.protocolo || 'Aguardando envio' }}</div>
                </div>
              </div>

              <div class="d-flex flex-wrap gap-2 pt-3 border-top">
                <button
                  type="button"
                  class="btn btn-success btn-sm"
                  [disabled]="downloading()"
                  (click)="downloadRemessa(rem)"
                >
                  @if (downloading()) {
                    <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                  } @else {
                    <i class="ri-download-2-line me-1" aria-hidden="true"></i>
                  }
                  Baixar Arquivo (XML/ZIP ou JSON)
                </button>

                @if (rem.status !== 'ACEITA') {
                  <button
                    *appHasPermission="'integracao_tce:UPDATE'"
                    type="button"
                    class="btn btn-primary btn-sm"
                    (click)="openProtocoloModal(rem)"
                  >
                    <i class="ri-checkbox-circle-line me-1" aria-hidden="true"></i> Registrar Protocolo TCE
                  </button>
                }

                <button
                  type="button"
                  class="btn btn-outline-secondary btn-sm ms-auto"
                  (click)="prepareRetificadora(rem)"
                >
                  <i class="ri-file-copy-2-line me-1" aria-hidden="true"></i> Preparar Retificadora
                </button>
              </div>
            }
          </div>
        </div>
      </div>
    </div>
    } @else {
      <!-- Aba 2: Tabela De-Para TCE (Mapeamentos Dinâmicos — Fase 16) -->
      <div class="card custom-card mb-0">
        <div class="card-header d-flex flex-wrap justify-content-between align-items-center gap-2 py-2">
          <span class="fw-semibold fs-14">
            <i class="ri-git-branch-line text-primary me-1" aria-hidden="true"></i>
            Manutenção de De-Para (Enums Internos → Códigos do TCE)
          </span>
          <div class="d-flex flex-wrap gap-2">
            <select
              class="form-select form-select-sm"
              style="width: auto"
              [value]="filterMapLayoutKey()"
              (change)="onFilterMapLayout($event)"
            >
              <option value="">Todos os Layouts</option>
              @for (layout of layouts(); track layout.tceCodigo + ':' + layout.layoutVersao) {
                <option [value]="layout.tceCodigo + '::' + layout.layoutVersao">
                  {{ layout.tceCodigo }} (v{{ layout.layoutVersao }})
                </option>
              }
            </select>
            <button
              *appHasPermission="'integracao_tce:CREATE'"
              type="button"
              class="btn btn-primary btn-sm"
              (click)="openMapeamentoModal()"
            >
              <i class="ri-add-line me-1" aria-hidden="true"></i> Novo Mapeamento
            </button>
            <button
              type="button"
              class="btn btn-light border btn-sm"
              (click)="loadMapeamentos()"
              [disabled]="loadingMapeamentos()"
            >
              <i class="ri-refresh-line" aria-hidden="true"></i>
            </button>
          </div>
        </div>

        <div class="table-responsive">
          <table class="table table-sm table-hover align-middle mb-0">
            <thead class="table-light">
              <tr>
                <th>TCE / Versão</th>
                <th>Enum Interno</th>
                <th>Código TCE</th>
                <th>Descrição</th>
                <th class="text-center">Versão</th>
                <th class="text-end">Ações</th>
              </tr>
            </thead>
            <tbody>
              @if (loadingMapeamentos()) {
                <tr>
                  <td colspan="6" class="text-center py-4 text-muted">
                    Carregando mapeamentos De-Para...
                  </td>
                </tr>
              } @else {
                @for (m of mapeamentos(); track m.id) {
                  <tr>
                    <td class="text-nowrap">
                      <span class="badge bg-primary-transparent text-primary">
                        {{ m.tceCodigo }} v{{ m.layoutVersao }}
                      </span>
                    </td>
                    <td class="font-monospace fw-medium fs-12">{{ m.enumInterno }}</td>
                    <td class="font-monospace fw-bold text-success">{{ m.codigoTce }}</td>
                    <td class="fs-12">{{ m.descricao || '—' }}</td>
                    <td class="text-center fs-12 text-muted">v{{ m.version }}</td>
                    <td class="text-end">
                      <button
                        *appHasPermission="'integracao_tce:UPDATE'"
                        type="button"
                        class="btn btn-sm btn-outline-primary py-0 px-2"
                        (click)="openMapeamentoModal(m)"
                      >
                        <i class="ri-edit-line me-1" aria-hidden="true"></i> Editar
                      </button>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="6" class="text-center py-4 text-muted">
                      Nenhum mapeamento De-Para encontrado para o layout selecionado.
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
      </div>
    }

    <!-- Modal Criar / Editar Mapeamento De-Para TCE -->
    <ng-template #mapeamentoModal let-modal>
      <div class="modal-header bg-primary text-white py-2 px-3">
        <h5 class="modal-title fs-15 fw-semibold mb-0">
          {{ editingMapeamento() ? 'Editar Mapeamento De-Para #' + editingMapeamento()!.id : 'Novo Mapeamento De-Para TCE' }}
        </h5>
        <button type="button" class="btn-close btn-close-white" aria-label="Fechar" (click)="modal.dismiss()"></button>
      </div>

      <form [formGroup]="mapeamentoForm" (ngSubmit)="saveMapeamento(modal)" novalidate>
        <div class="modal-body">
          <div class="row g-3">
            @if (!editingMapeamento()) {
              <div class="col-md-6">
                <label class="form-label fs-13 fw-medium">Código TCE *</label>
                <input
                  type="text"
                  class="form-control"
                  placeholder="Ex.: MT_APLIC"
                  formControlName="tceCodigo"
                  [class.is-invalid]="
                    mapeamentoForm.controls.tceCodigo.invalid &&
                    mapeamentoForm.controls.tceCodigo.touched
                  "
                />
              </div>
              <div class="col-md-6">
                <label class="form-label fs-13 fw-medium">Versão do Layout *</label>
                <input
                  type="text"
                  class="form-control"
                  placeholder="Ex.: 2026.1"
                  formControlName="layoutVersao"
                  [class.is-invalid]="
                    mapeamentoForm.controls.layoutVersao.invalid &&
                    mapeamentoForm.controls.layoutVersao.touched
                  "
                />
              </div>
              <div class="col-12">
                <label class="form-label fs-13 fw-medium">Enum Interno do e-Patrimônio *</label>
                <input
                  type="text"
                  class="form-control font-monospace"
                  placeholder="Ex.: MODALIDADE_BAIXA:DOACAO"
                  formControlName="enumInterno"
                  [class.is-invalid]="
                    mapeamentoForm.controls.enumInterno.invalid &&
                    mapeamentoForm.controls.enumInterno.touched
                  "
                />
              </div>
            }

            <div class="col-md-6">
              <label class="form-label fs-13 fw-medium">Código no TCE *</label>
              <input
                type="text"
                class="form-control font-monospace"
                placeholder="Ex.: 02"
                formControlName="codigoTce"
                [class.is-invalid]="
                  mapeamentoForm.controls.codigoTce.invalid &&
                  mapeamentoForm.controls.codigoTce.touched
                "
              />
            </div>

            <div class="col-md-6">
              <label class="form-label fs-13 fw-medium">Descrição</label>
              <input
                type="text"
                class="form-control"
                placeholder="Descrição amigável do código"
                formControlName="descricao"
              />
            </div>
          </div>
        </div>

        <div class="modal-footer py-2 px-3">
          <button type="button" class="btn btn-light border btn-sm" (click)="modal.dismiss()">Cancelar</button>
          <button type="submit" class="btn btn-primary btn-sm" [disabled]="savingMapeamento()">
            @if (savingMapeamento()) {
              <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
            }
            Salvar Mapeamento
          </button>
        </div>
      </form>
    </ng-template>

    <!-- Modal Registrar Protocolo -->
    <ng-template #protocoloModal let-modal>
      <div class="modal-header bg-primary text-white py-2 px-3">
        <h5 class="modal-title fs-15 fw-semibold mb-0">
          Registrar Protocolo TCE — Remessa #{{ selectedRemessa()?.id }}
        </h5>
        <button type="button" class="btn-close btn-close-white" aria-label="Fechar" (click)="modal.dismiss()"></button>
      </div>

      <form [formGroup]="protocoloForm" (ngSubmit)="saveProtocolo(modal)" novalidate>
        <div class="modal-body">
          <label class="form-label fw-medium">Número do Protocolo de Envio/Aceite *</label>
          <input
            type="text"
            class="form-control"
            placeholder="Ex.: APLIC-2026-000987654"
            formControlName="protocolo"
            [class.is-invalid]="protocoloForm.controls.protocolo.invalid && protocoloForm.controls.protocolo.touched"
          />
          <div class="invalid-feedback">Informe o número do protocolo emitido pelo Tribunal de Contas.</div>
        </div>

        <div class="modal-footer py-2 px-3">
          <button type="button" class="btn btn-light border btn-sm" (click)="modal.dismiss()">Cancelar</button>
          <button type="submit" class="btn btn-primary btn-sm" [disabled]="savingProtocolo()">
            Confirmar Protocolo
          </button>
        </div>
      </form>
    </ng-template>
  `,
})
export class IntegracaoTceComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly tceService = inject(IntegracaoTceService);
  private readonly organizacaoService = inject(OrganizacaoService);
  private readonly modalService = inject(NgbModal);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toastService = inject(ToastService);

  private readonly protocoloModal = viewChild<TemplateRef<unknown>>('protocoloModal');
  private readonly mapeamentoModal = viewChild<TemplateRef<unknown>>('mapeamentoModal');

  protected readonly tiposCarga = TIPOS_CARGA_TCE;
  protected readonly activeSection = signal<'remessas' | 'mapeamentos'>('remessas');
  protected readonly layouts = signal<readonly LayoutTceItem[]>([]);
  protected readonly entes = signal<readonly EnteItem[]>([]);
  protected readonly unidades = signal<readonly UnidadeGestoraItem[]>([]);
  protected readonly criticas = signal<readonly CriticaTceItem[]>([]);
  protected readonly preValidationExecuted = signal(false);
  protected readonly selectedRemessa = signal<RemessaTceItem | null>(null);
  protected readonly remessasPageItems = signal<readonly RemessaTceItem[]>([]);
  protected readonly totalRemessas = signal(0);
  protected readonly remessasPage = signal(1);
  protected readonly remessasPageSize = 8;
  protected readonly loadingRemessas = signal(false);
  protected readonly recentRemessaIds = signal<readonly number[]>([]);
  protected readonly searchRemessaId = signal('');

  protected readonly mapeamentos = signal<readonly MapeamentoTceItem[]>([]);
  protected readonly filterMapLayoutKey = signal('');
  protected readonly loadingMapeamentos = signal(false);
  protected readonly savingMapeamento = signal(false);
  protected readonly editingMapeamento = signal<MapeamentoTceItem | null>(null);

  protected readonly loading = signal(false);
  protected readonly validating = signal(false);
  protected readonly generating = signal(false);
  protected readonly downloading = signal(false);
  protected readonly savingProtocolo = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);

  protected readonly erroCount = computed(
    () => this.criticas().filter((c) => c.severidade === 'ERRO').length,
  );
  protected readonly avisoCount = computed(
    () => this.criticas().filter((c) => c.severidade === 'AVISO').length,
  );

  protected readonly form = this.fb.group({
    enteId: this.fb.control<number | null>(null, [Validators.required]),
    unidadeGestoraId: this.fb.control<number | null>(null, [Validators.required]),
    layoutKey: ['', [Validators.required]],
    competencia: [new Date().toISOString().slice(0, 7), [Validators.required, yearMonthValidator]],
    tipoCarga: this.fb.control<TipoCargaTce>('MENSAL', [Validators.required]),
  });

  protected readonly protocoloForm = this.fb.group({
    protocolo: ['', [Validators.required]],
  });

  protected readonly mapeamentoForm = this.fb.group({
    tceCodigo: ['', [Validators.required]],
    layoutVersao: ['', [Validators.required]],
    enumInterno: ['', [Validators.required]],
    codigoTce: ['', [Validators.required]],
    descricao: [''],
  });

  ngOnInit(): void {
    this.recentRemessaIds.set(this.tceService.getRecentRemessaIds());
    this.loadInitial();
    this.loadRemessasPaged();
    this.loadMapeamentos();
  }

  protected loadInitial(): void {
    this.loading.set(true);
    this.problem.set(null);

    forkJoin({
      layouts: this.tceService.listarLayouts().pipe(catchError(() => of([] as readonly LayoutTceItem[]))),
      entes: this.organizacaoService.listEntes().pipe(catchError(() => of([] as readonly EnteItem[]))),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe(({ layouts, entes }) => {
        this.layouts.set(layouts);
        this.entes.set(entes);

        if (layouts.length > 0 && !this.form.controls.layoutKey.value) {
          this.form.controls.layoutKey.setValue(`${layouts[0].tceCodigo}::${layouts[0].layoutVersao}`);
        }
        if (entes.length > 0 && !this.form.controls.enteId.value) {
          this.form.controls.enteId.setValue(entes[0].id);
          this.loadUnidades(entes[0].id);
        }
      });
  }

  protected onEnteChange(): void {
    const enteId = this.form.controls.enteId.value;
    this.form.controls.unidadeGestoraId.setValue(null);
    if (enteId) {
      this.loadUnidades(enteId);
    } else {
      this.unidades.set([]);
    }
  }

  protected preValidar(): void {
    const payload = this.buildRequest();
    if (!payload) return;

    this.validating.set(true);
    this.problem.set(null);
    this.tceService
      .preValidar(payload)
      .pipe(finalize(() => this.validating.set(false)))
      .subscribe({
        next: (criticas) => {
          this.criticas.set(criticas);
          this.preValidationExecuted.set(true);
          if (criticas.length === 0) {
            this.toastService.success('Pré-validação aprovada sem críticas impeditivas.');
          } else {
            this.toastService.warning(`Pré-validação retornou ${criticas.length} apontamento(s).`);
          }
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected async gerarRemessa(): Promise<void> {
    const payload = this.buildRequest();
    if (!payload) return;

    const ok = await this.confirmDialog.confirm({
      title: 'Gerar Remessa de Prestação de Contas',
      text: `Confirma a geração do pacote ${payload.tceCodigo} (v${payload.layoutVersao}) para competência ${payload.competencia} (${payload.tipoCarga})?`,
      confirmButtonText: 'Sim, gerar pacote',
    });
    if (!ok) return;

    this.generating.set(true);
    this.problem.set(null);
    this.tceService
      .gerarRemessa(payload)
      .pipe(finalize(() => this.generating.set(false)))
      .subscribe({
        next: (remessa) => {
          this.selectedRemessa.set(remessa);
          this.recentRemessaIds.set(this.tceService.getRecentRemessaIds());
          this.loadRemessasPaged();
          this.toastService.success(`Remessa #${remessa.id} gerada e validada com sucesso.`);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected openRemessaById(): void {
    const id = Number.parseInt(String(this.searchRemessaId()), 10);
    if (Number.isFinite(id) && id > 0) {
      this.loadRemessa(id);
    }
  }

  protected loadRemessa(id: number): void {
    this.problem.set(null);
    this.tceService.buscarRemessa(id).subscribe({
      next: (rem) => {
        this.selectedRemessa.set(rem);
        this.recentRemessaIds.set(this.tceService.getRecentRemessaIds());
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse) {
          this.problem.set(parseHttpError(err));
        }
      },
    });
  }

  protected downloadRemessa(rem: RemessaTceItem): void {
    this.downloading.set(true);
    this.tceService
      .downloadArquivo(rem.id)
      .pipe(finalize(() => this.downloading.set(false)))
      .subscribe({
        next: (archive) => {
          if (!archive) {
            this.toastService.warning('Esta remessa não possui arquivo binário armazenado.');
            return;
          }
          const url = URL.createObjectURL(archive.blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = archive.filename;
          a.click();
          URL.revokeObjectURL(url);
          this.toastService.success(`Download iniciado: ${archive.filename}`);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected openProtocoloModal(rem: RemessaTceItem): void {
    this.protocoloForm.reset({ protocolo: rem.protocolo ?? '' });
    const tpl = this.protocoloModal();
    if (tpl) {
      this.modalService.open(tpl, { centered: true });
    }
  }

  protected saveProtocolo(modal: { close: () => void }): void {
    const rem = this.selectedRemessa();
    if (!rem || this.protocoloForm.invalid) {
      this.protocoloForm.markAllAsTouched();
      return;
    }

    this.savingProtocolo.set(true);
    this.tceService
      .registrarProtocolo(rem.id, {
        protocolo: this.protocoloForm.controls.protocolo.value.trim(),
        version: rem.version,
      })
      .pipe(finalize(() => this.savingProtocolo.set(false)))
      .subscribe({
        next: (updated) => {
          this.selectedRemessa.set(updated);
          this.toastService.success('Protocolo registrado e remessa marcada como ACEITA.');
          modal.close();
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected prepareRetificadora(rem: RemessaTceItem): void {
    this.form.patchValue({
      enteId: rem.enteId,
      unidadeGestoraId: rem.unidadeGestoraId,
      layoutKey: `${rem.tceCodigo}::${rem.layoutVersao}`,
      competencia: rem.competencia,
      tipoCarga: 'RETIFICADORA',
    });
    this.loadUnidades(rem.enteId, rem.unidadeGestoraId);
    this.toastService.info('Formulário preenchido para geração de remessa RETIFICADORA.');
  }

  protected copyHash(hash: string): void {
    navigator.clipboard?.writeText(hash).then(() => {
      this.toastService.info('Hash SHA-256 copiado para a área de transferência.');
    }).catch(() => {});
  }

  protected openMapeamentosSection(): void {
    this.activeSection.set('mapeamentos');
    this.loadMapeamentos();
  }

  protected loadRemessasPaged(): void {
    this.loadingRemessas.set(true);
    this.tceService
      .listarRemessasPaged({
        enteId: this.form.controls.enteId.value,
        page: Math.max(0, this.remessasPage() - 1),
        size: this.remessasPageSize,
      })
      .pipe(finalize(() => this.loadingRemessas.set(false)))
      .subscribe({
        next: (res) => {
          this.remessasPageItems.set(res.items);
          this.totalRemessas.set(res.page.totalElements);
          if (!this.selectedRemessa() && res.items.length > 0) {
            this.selectedRemessa.set(res.items[0]);
          }
        },
        error: () => {
          this.remessasPageItems.set([]);
          this.totalRemessas.set(0);
        },
      });
  }

  protected onRemessasPageChange(nextPage: number): void {
    this.remessasPage.set(nextPage);
    this.loadRemessasPaged();
  }

  protected loadMapeamentos(): void {
    this.loadingMapeamentos.set(true);
    const key = this.filterMapLayoutKey();
    const [tceCodigo, layoutVersao] = key ? key.split('::') : [null, null];
    this.tceService
      .listarMapeamentos(tceCodigo, layoutVersao)
      .pipe(finalize(() => this.loadingMapeamentos.set(false)))
      .subscribe({
        next: (list) => this.mapeamentos.set(list),
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected onFilterMapLayout(event: Event): void {
    this.filterMapLayoutKey.set((event.target as HTMLSelectElement).value);
    this.loadMapeamentos();
  }

  protected openMapeamentoModal(item?: MapeamentoTceItem): void {
    this.editingMapeamento.set(item ?? null);
    if (item) {
      this.mapeamentoForm.controls.tceCodigo.clearValidators();
      this.mapeamentoForm.controls.layoutVersao.clearValidators();
      this.mapeamentoForm.controls.enumInterno.clearValidators();
      this.mapeamentoForm.reset({
        tceCodigo: item.tceCodigo,
        layoutVersao: item.layoutVersao,
        enumInterno: item.enumInterno,
        codigoTce: item.codigoTce,
        descricao: item.descricao ?? '',
      });
    } else {
      const defaultLayout = this.layouts()[0];
      this.mapeamentoForm.controls.tceCodigo.setValidators([Validators.required]);
      this.mapeamentoForm.controls.layoutVersao.setValidators([Validators.required]);
      this.mapeamentoForm.controls.enumInterno.setValidators([Validators.required]);
      this.mapeamentoForm.reset({
        tceCodigo: defaultLayout?.tceCodigo ?? 'MT_APLIC',
        layoutVersao: defaultLayout?.layoutVersao ?? '2026.1',
        enumInterno: '',
        codigoTce: '',
        descricao: '',
      });
    }
    this.mapeamentoForm.controls.tceCodigo.updateValueAndValidity();
    this.mapeamentoForm.controls.layoutVersao.updateValueAndValidity();
    this.mapeamentoForm.controls.enumInterno.updateValueAndValidity();

    const tpl = this.mapeamentoModal();
    if (tpl) {
      this.modalService.open(tpl, { centered: true });
    }
  }

  protected saveMapeamento(modal: { close: () => void }): void {
    if (this.mapeamentoForm.invalid) {
      this.mapeamentoForm.markAllAsTouched();
      return;
    }

    this.savingMapeamento.set(true);
    this.problem.set(null);
    const v = this.mapeamentoForm.getRawValue();
    const editing = this.editingMapeamento();

    const obs$ = editing
      ? this.tceService.atualizarMapeamento(editing.id, {
          codigoTce: v.codigoTce.trim(),
          descricao: v.descricao.trim() || null,
          version: editing.version,
        })
      : this.tceService.criarMapeamento({
          tceCodigo: v.tceCodigo.trim(),
          layoutVersao: v.layoutVersao.trim(),
          enumInterno: v.enumInterno.trim(),
          codigoTce: v.codigoTce.trim(),
          descricao: v.descricao.trim() || null,
        });

    obs$.pipe(finalize(() => this.savingMapeamento.set(false))).subscribe({
      next: () => {
        this.toastService.success(
          editing ? 'Mapeamento De-Para atualizado.' : 'Mapeamento De-Para criado.',
        );
        modal.close();
        this.loadMapeamentos();
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse) {
          this.problem.set(parseHttpError(err));
        }
      },
    });
  }

  protected resolveLink(link: string | null | undefined): string | null {
    return resolveCorrectionRoute(link);
  }

  private buildRequest() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return null;
    }
    const val = this.form.getRawValue();
    const [tceCodigo, layoutVersao] = val.layoutKey.split('::');
    if (!tceCodigo || !layoutVersao) {
      return null;
    }
    return {
      enteId: val.enteId as number,
      unidadeGestoraId: val.unidadeGestoraId as number,
      tceCodigo,
      layoutVersao,
      competencia: val.competencia.trim(),
      tipoCarga: val.tipoCarga,
    };
  }

  private loadUnidades(enteId: number, preselectUgId?: number): void {
    this.organizacaoService
      .listUnidadesGestoras(enteId)
      .pipe(catchError(() => of([] as readonly UnidadeGestoraItem[])))
      .subscribe((list) => {
        this.unidades.set(list);
        if (preselectUgId) {
          this.form.controls.unidadeGestoraId.setValue(preselectUgId);
        } else if (list.length > 0 && !this.form.controls.unidadeGestoraId.value) {
          this.form.controls.unidadeGestoraId.setValue(list[0].id);
        }
      });
  }
}
