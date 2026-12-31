import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgbActiveOffcanvas } from '@ng-bootstrap/ng-bootstrap';
import { finalize } from 'rxjs';
import { ParsedProblemDetail, parseHttpError } from '../../../core/http/problem-detail.model';
import { ProblemAlertComponent } from '../../../shared/components/problem-alert/problem-alert.component';
import { ChatResultadoItem } from '../inteligencia.model';
import { InteligenciaService } from '../inteligencia.service';

interface ChatTurn {
  readonly role: 'user' | 'assistant';
  readonly text: string;
  readonly provider?: string | null;
  readonly model?: string | null;
  readonly referencias?: readonly string[];
  readonly tools?: readonly string[];
  readonly aviso?: string | null;
  readonly modoDegradado?: boolean;
}

const SUGGESTED_PROMPTS = [
  'Quais os prazos e requisitos para baixa patrimonial no Decreto MT nº 194/2015?',
  'Como classificar computadores e servidores no PCASP conforme a NBC TSP 07?',
  'Quais pendências impedem a validação da carga mensal no APLIC TCE-MT?',
] as const;

@Component({
  selector: 'app-ia-copilot-drawer',
  standalone: true,
  imports: [FormsModule, ProblemAlertComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .chat-scroll {
        flex: 1 1 auto;
        overflow-y: auto;
        min-height: 260px;
      }

      .msg-user {
        background-color: #1b3281;
        color: #ffffff;
        border-radius: 0.75rem 0.75rem 0.15rem 0.75rem;
      }

      .msg-assistant {
        background-color: #f4f6fa;
        color: #231f20;
        border: 1px solid #dee2e6;
        border-radius: 0.75rem 0.75rem 0.75rem 0.15rem;
      }
    `,
  ],
  template: `
    <div class="offcanvas-header bg-primary text-white py-3">
      <div class="d-flex align-items-center gap-2">
        <i class="ri-sparkling-2-line fs-20" aria-hidden="true"></i>
        <div>
          <h5 class="offcanvas-title fs-15 fw-semibold mb-0">Assistente Patrimonial IA</h5>
          <div class="fs-11 opacity-75">
            @if (inteligenciaService.iaDisponivel()) {
              {{ inteligenciaService.providerAtivo() }}
              @if (inteligenciaService.modeloAtivo()) {
                • {{ inteligenciaService.modeloAtivo() }}
              }
            } @else {
              Modo degradado / IA desativada
            }
          </div>
        </div>
      </div>
      <button
        type="button"
        class="btn-close btn-close-white"
        aria-label="Fechar Copiloto IA"
        (click)="activeOffcanvas.dismiss()"
      ></button>
    </div>

    <div class="offcanvas-body d-flex flex-column gap-3 p-3" style="height: calc(100vh - 68px)">
      <div class="alert alert-warning py-2 px-3 fs-11 mb-0">
        <i class="ri-shield-user-line me-1" aria-hidden="true"></i>
        <strong>Somente leitura (Human-in-the-Loop):</strong> a IA consulta dados e normas (NBC TSP 07 /
        Decreto 194/2015 / APLIC TCE-MT) sem executar alterações automáticas.
      </div>

      <app-problem-alert [problem]="problem()" (dismissed)="problem.set(null)" />

      <!-- Contexto opcional -->
      <div class="row g-2">
        <div class="col-6">
          <input
            type="text"
            class="form-control form-control-sm"
            placeholder="Tombamento (opcional)"
            [ngModel]="contextBemId()"
            (ngModelChange)="contextBemId.set($event)"
          />
        </div>
        <div class="col-6">
          <input
            type="number"
            min="1"
            class="form-control form-control-sm"
            placeholder="ID da UG (opcional)"
            [ngModel]="contextUgId()"
            (ngModelChange)="contextUgId.set($event)"
          />
        </div>
      </div>

      <!-- Histórico de Conversa -->
      <div class="chat-scroll d-flex flex-column gap-2 pe-1">
        @if (messages().length === 0) {
          <div class="text-muted fs-12 py-2">
            <div class="fw-semibold text-default mb-2">Perguntas sugeridas:</div>
            <div class="d-flex flex-column gap-2">
              @for (prompt of suggestedPrompts; track prompt) {
                <button
                  type="button"
                  class="btn btn-light border text-start fs-12 py-2 px-3"
                  [disabled]="sending()"
                  (click)="sendQuestion(prompt)"
                >
                  <i class="ri-chat-3-line text-primary me-1" aria-hidden="true"></i> {{ prompt }}
                </button>
              }
            </div>
          </div>
        }

        @for (msg of messages(); track $index) {
          <div class="d-flex" [class.justify-content-end]="msg.role === 'user'">
            <div
              class="p-2 px-3 fs-13"
              style="max-width: 92%"
              [class.msg-user]="msg.role === 'user'"
              [class.msg-assistant]="msg.role === 'assistant'"
            >
              <div style="white-space: pre-wrap">{{ msg.text }}</div>

              @if (msg.role === 'assistant') {
                @if (msg.referencias && msg.referencias.length > 0) {
                  <div class="mt-2 pt-2 border-top fs-11">
                    <div class="fw-semibold text-primary mb-1">Referências normativas:</div>
                    <ul class="mb-0 ps-3">
                      @for (ref of msg.referencias; track ref) {
                        <li>{{ ref }}</li>
                      }
                    </ul>
                  </div>
                }
                <div class="mt-2 d-flex flex-wrap gap-1 align-items-center fs-10 text-muted">
                  @if (msg.provider) {
                    <span class="badge bg-light text-dark border">{{ msg.provider }}</span>
                  }
                  @if (msg.modoDegradado) {
                    <span class="badge bg-warning text-dark">Modo degradado</span>
                  }
                </div>
              }
            </div>
          </div>
        }

        @if (sending()) {
          <div class="d-flex">
            <div class="msg-assistant p-2 px-3 fs-12 text-muted">
              <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
              Consultando base normativa e patrimonial...
            </div>
          </div>
        }
      </div>

      <!-- Entrada de Pergunta -->
      <form (ngSubmit)="onSubmit()" class="d-flex gap-2 pt-2 border-top">
        <input
          type="text"
          class="form-control form-control-sm"
          placeholder="Pergunte sobre patrimônio, PCASP ou APLIC TCE-MT..."
          name="question"
          [ngModel]="question()"
          (ngModelChange)="question.set($event)"
          [disabled]="sending()"
        />
        <button
          type="submit"
          class="btn btn-primary btn-sm px-3"
          [disabled]="sending() || !question().trim()"
        >
          <i class="ri-send-plane-2-line" aria-hidden="true"></i>
        </button>
      </form>
    </div>
  `,
})
export class IaCopilotDrawerComponent implements OnInit {
  protected readonly activeOffcanvas = inject(NgbActiveOffcanvas);
  protected readonly inteligenciaService = inject(InteligenciaService);

  protected readonly suggestedPrompts = SUGGESTED_PROMPTS;
  protected readonly messages = signal<readonly ChatTurn[]>([]);
  protected readonly question = signal('');
  protected readonly contextBemId = signal('');
  protected readonly contextUgId = signal<number | null>(null);
  protected readonly sending = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);

  ngOnInit(): void {
    this.inteligenciaService.loadStatus().subscribe();
  }

  protected onSubmit(): void {
    const q = this.question().trim();
    if (!q || this.sending()) return;
    this.question.set('');
    this.sendQuestion(q);
  }

  protected sendQuestion(pergunta: string): void {
    this.problem.set(null);
    this.messages.update((list) => [...list, { role: 'user', text: pergunta }]);
    this.sending.set(true);

    this.inteligenciaService
      .chat({
        pergunta,
        bemId: this.contextBemId().trim() || null,
        unidadeGestoraId: this.contextUgId(),
      })
      .pipe(finalize(() => this.sending.set(false)))
      .subscribe({
        next: (res: ChatResultadoItem) => {
          this.messages.update((list) => [
            ...list,
            {
              role: 'assistant',
              text: res.resposta,
              provider: res.provider,
              model: res.model,
              referencias: res.referenciasNormativas,
              tools: res.toolsAcionadas,
              aviso: res.avisoGovernanca,
              modoDegradado: res.modoDegradado,
            },
          ]);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }
}
