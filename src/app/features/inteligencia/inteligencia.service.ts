import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { API_URL } from '../../core/config/app-config';
import { HalCollection, extractHalList } from '../../core/http/hal.model';
import { SKIP_ERROR_TOAST } from '../../core/http/problem-detail.model';
import {
  AlertaAnomaliaItem,
  CategoriaAlerta,
  ChatResultadoItem,
  CicloTransferencia,
  ClassificacaoPcaspResultadoItem,
  ExtracaoNfResultadoItem,
  GrafoSyncResumoItem,
  IaChatRequest,
  IaClassificarPcaspRequest,
  IaMinutaRequest,
  MinutaResultadoItem,
  RedeBaixaFornecedor,
  SeveridadeAlerta,
  StatusInteligenciaItem,
  SubgrafoResultadoItem,
} from './inteligencia.model';

const FALLBACK_STATUS: StatusInteligenciaItem = {
  providerConfigurado: 'disabled',
  providerAtivo: 'disabled',
  modeloAtivo: null,
  iaDisponivel: false,
  neo4jAtivo: false,
  neo4jBackend: null,
  rateLimitIaPorMinuto: null,
  humanInTheLoopSomenteLeitura: true,
};

@Injectable({
  providedIn: 'root',
})
export class InteligenciaService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(API_URL);

  readonly status = signal<StatusInteligenciaItem | null>(null);
  readonly statusLoaded = signal(false);

  readonly iaDisponivel = computed(() => Boolean(this.status()?.iaDisponivel));
  readonly neo4jAtivo = computed(() => Boolean(this.status()?.neo4jAtivo));
  readonly providerAtivo = computed(() => this.status()?.providerAtivo ?? 'disabled');
  readonly modeloAtivo = computed(() => this.status()?.modeloAtivo ?? '');

  private get baseUrl(): string {
    return `${this.apiUrl}/inteligencia`;
  }

  /**
   * Consulta as capacidades habilitadas no Back-End (`ollama`/`gemini`/`disabled` e Neo4j)
   * degradando graciosamente quando desativado ou sem permissão.
   */
  loadStatus(force = false): Observable<StatusInteligenciaItem> {
    if (this.statusLoaded() && !force && this.status()) {
      return of(this.status() as StatusInteligenciaItem);
    }

    const context = new HttpContext().set(SKIP_ERROR_TOAST, true);
    return this.http
      .get<StatusInteligenciaItem>(`${this.baseUrl}/status`, { context })
      .pipe(
        tap((res) => {
          this.status.set(res);
          this.statusLoaded.set(true);
        }),
        catchError(() => {
          this.status.set(FALLBACK_STATUS);
          this.statusLoaded.set(true);
          return of(FALLBACK_STATUS);
        }),
      );
  }

  // ---- Radar de Anomalias CGE ----

  listarAlertas(filters?: {
    unidadeGestoraId?: number | null;
    severidade?: SeveridadeAlerta | '' | null;
    categoria?: CategoriaAlerta | '' | null;
  }): Observable<readonly AlertaAnomaliaItem[]> {
    let params = new HttpParams();
    if (filters?.unidadeGestoraId != null) {
      params = params.set('unidadeGestoraId', filters.unidadeGestoraId);
    }
    if (filters?.severidade) {
      params = params.set('severidade', filters.severidade);
    }
    if (filters?.categoria) {
      params = params.set('categoria', filters.categoria);
    }
    return this.http
      .get<HalCollection<AlertaAnomaliaItem>>(`${this.baseUrl}/alertas`, { params })
      .pipe(map((res) => extractHalList<AlertaAnomaliaItem>(res)));
  }

  // ---- Grafo de Vínculos (Neo4j) ----

  buscarSubgrafo(bemId: string, profundidade = 2): Observable<SubgrafoResultadoItem> {
    const params = new HttpParams()
      .set('bemId', bemId.trim())
      .set('profundidade', profundidade);
    return this.http.get<SubgrafoResultadoItem>(`${this.baseUrl}/grafo/subgrafo`, { params });
  }

  listarCiclosTransferencia(): Observable<readonly CicloTransferencia[]> {
    return this.http
      .get<HalCollection<CicloTransferencia>>(`${this.baseUrl}/grafo/ciclos-transferencia`)
      .pipe(map((res) => extractHalList<CicloTransferencia>(res)));
  }

  listarRedesBaixa(minimoBaixas = 3): Observable<readonly RedeBaixaFornecedor[]> {
    const params = new HttpParams().set('minimoBaixas', minimoBaixas);
    return this.http
      .get<HalCollection<RedeBaixaFornecedor>>(`${this.baseUrl}/grafo/redes-baixa`, { params })
      .pipe(map((res) => extractHalList<RedeBaixaFornecedor>(res)));
  }

  ressincronizarGrafo(): Observable<GrafoSyncResumoItem> {
    return this.http.post<GrafoSyncResumoItem>(`${this.baseUrl}/grafo/ressincronizar`, null);
  }

  // ---- Copiloto IA & Assistentes Human-in-the-Loop ----

  chat(payload: IaChatRequest): Observable<ChatResultadoItem> {
    return this.http.post<ChatResultadoItem>(`${this.baseUrl}/ia/chat`, payload);
  }

  classificarPcasp(
    payload: IaClassificarPcaspRequest,
  ): Observable<ClassificacaoPcaspResultadoItem> {
    return this.http.post<ClassificacaoPcaspResultadoItem>(
      `${this.baseUrl}/ia/classificar-pcasp`,
      payload,
    );
  }

  extrairNf(arquivo?: File | null, anexoId?: number | null): Observable<ExtracaoNfResultadoItem> {
    let params = new HttpParams();
    if (anexoId != null) {
      params = params.set('anexoId', anexoId);
    }
    const formData = new FormData();
    if (arquivo) {
      formData.append('arquivo', arquivo, arquivo.name);
    }
    return this.http.post<ExtracaoNfResultadoItem>(`${this.baseUrl}/ia/extrair-nf`, formData, {
      params,
    });
  }

  gerarMinuta(payload: IaMinutaRequest): Observable<MinutaResultadoItem> {
    return this.http.post<MinutaResultadoItem>(`${this.baseUrl}/ia/minuta`, payload);
  }
}
