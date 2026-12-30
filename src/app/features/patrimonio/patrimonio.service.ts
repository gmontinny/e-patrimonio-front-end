import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_URL } from '../../core/config/app-config';
import {
  HalCollection,
  HalPageResult,
  HalPagedCollection,
  PageQueryParams,
  extractHalList,
  extractHalPage,
} from '../../core/http/hal.model';
import { SKIP_ERROR_TOAST } from '../../core/http/problem-detail.model';
import {
  AjusteValorContabilItem,
  AnexoItem,
  ApurarLoteRequest,
  BaixaItem,
  BaixarRequest,
  BemAlterarRequest,
  BemCadastrarRequest,
  BemItem,
  LancamentoDepreciacaoItem,
  ParametroDepreciacaoItem,
  ParametroDepreciacaoRequest,
  RegistrarAjusteValorRequest,
  ResumoDepreciacaoLoteItem,
  TabelaDepreciacaoPadraoItem,
  TabelaDepreciacaoPadraoRequest,
  TermoEmitirRequest,
  TermoEncerrarRequest,
  TermoItem,
  TipoAnexo,
  TransferenciaItem,
  TransferirRequest,
} from './patrimonio.model';
import { extractRelatorioFilename } from '../relatorios/relatorio.model';

export interface DownloadedBemMedia {
  readonly blob: Blob;
  readonly filename: string;
  readonly contentType: string;
}

export interface BensQueryParams extends PageQueryParams {
  readonly unidadeGestoraId?: number | null;
  readonly secretariaId?: number | null;
  readonly setorId?: number | null;
  readonly localId?: number | null;
  readonly situacao?: string | null;
  readonly contaPcasp?: string | null;
  readonly busca?: string | null;
}

@Injectable({
  providedIn: 'root',
})
export class PatrimonioService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(API_URL);

  private get bensUrl(): string {
    return `${this.apiUrl}/patrimonio/bens`;
  }

  // ---- Bens Patrimoniais (SEM exclusão física: usar apenas Baixa) ----

  listBens(size = 500): Observable<readonly BemItem[]> {
    const params = new HttpParams().set('size', size);
    return this.http
      .get<HalPagedCollection<BemItem>>(this.bensUrl, { params })
      .pipe(map((res) => extractHalList<BemItem>(res)));
  }

  listBensPaged(query: BensQueryParams = {}): Observable<HalPageResult<BemItem>> {
    let params = new HttpParams();
    if (query.unidadeGestoraId != null) params = params.set('unidadeGestoraId', query.unidadeGestoraId);
    if (query.secretariaId != null) params = params.set('secretariaId', query.secretariaId);
    if (query.setorId != null) params = params.set('setorId', query.setorId);
    if (query.localId != null) params = params.set('localId', query.localId);
    if (query.situacao?.trim()) params = params.set('situacao', query.situacao.trim());
    if (query.contaPcasp?.trim()) params = params.set('contaPcasp', query.contaPcasp.trim());
    if (query.busca?.trim()) params = params.set('busca', query.busca.trim());
    if (query.page != null) params = params.set('page', query.page);
    if (query.size != null) params = params.set('size', query.size);
    if (query.sort?.trim()) params = params.set('sort', query.sort.trim());

    return this.http
      .get<HalPagedCollection<BemItem>>(this.bensUrl, { params })
      .pipe(map((res) => extractHalPage<BemItem>(res)));
  }

  getBem(id: string): Observable<BemItem> {
    return this.http.get<BemItem>(`${this.bensUrl}/${encodeURIComponent(id)}`);
  }

  createBem(payload: BemCadastrarRequest): Observable<void> {
    return this.http.post<void>(this.bensUrl, payload);
  }

  updateBem(id: string, payload: BemAlterarRequest): Observable<void> {
    return this.http.put<void>(`${this.bensUrl}/${encodeURIComponent(id)}`, payload);
  }

  // ---- Transferências ----

  listTransferencias(bemId: string): Observable<readonly TransferenciaItem[]> {
    return this.http
      .get<HalCollection<TransferenciaItem>>(
        `${this.bensUrl}/${encodeURIComponent(bemId)}/transferencias`,
      )
      .pipe(map((res) => extractHalList<TransferenciaItem>(res)));
  }

  transferir(bemId: string, payload: TransferirRequest): Observable<TransferenciaItem> {
    return this.http.post<TransferenciaItem>(
      `${this.bensUrl}/${encodeURIComponent(bemId)}/transferencias`,
      payload,
    );
  }

  receberTransferencia(
    bemId: string,
    transferenciaId: number,
    version: number,
  ): Observable<TransferenciaItem> {
    const params = new HttpParams().set('version', version);
    return this.http.patch<TransferenciaItem>(
      `${this.bensUrl}/${encodeURIComponent(bemId)}/transferencias/${transferenciaId}/receber`,
      null,
      { params },
    );
  }

  recusarTransferencia(
    bemId: string,
    transferenciaId: number,
    version: number,
    motivo?: string,
  ): Observable<TransferenciaItem> {
    let params = new HttpParams().set('version', version);
    if (motivo?.trim()) {
      params = params.set('motivo', motivo.trim());
    }
    return this.http.patch<TransferenciaItem>(
      `${this.bensUrl}/${encodeURIComponent(bemId)}/transferencias/${transferenciaId}/recusar`,
      null,
      { params },
    );
  }

  // ---- Termos de Responsabilidade ----

  listTermos(bemId: string): Observable<readonly TermoItem[]> {
    return this.http
      .get<HalCollection<TermoItem>>(`${this.bensUrl}/${encodeURIComponent(bemId)}/termos`)
      .pipe(map((res) => extractHalList<TermoItem>(res)));
  }

  emitirTermo(bemId: string, payload: TermoEmitirRequest): Observable<TermoItem> {
    return this.http.post<TermoItem>(
      `${this.bensUrl}/${encodeURIComponent(bemId)}/termos`,
      payload,
    );
  }

  encerrarTermoVigente(bemId: string, payload: TermoEncerrarRequest): Observable<TermoItem> {
    return this.http.patch<TermoItem>(
      `${this.bensUrl}/${encodeURIComponent(bemId)}/termos/vigente/encerrar`,
      payload,
    );
  }

  // ---- Depreciação Patrimonial (NBC TSP 07) ----

  getParametrosDepreciacao(bemId: string): Observable<ParametroDepreciacaoItem> {
    const context = new HttpContext().set(SKIP_ERROR_TOAST, true);
    return this.http.get<ParametroDepreciacaoItem>(
      `${this.bensUrl}/${encodeURIComponent(bemId)}/depreciacao/parametros`,
      { context },
    );
  }

  salvarParametrosDepreciacao(
    bemId: string,
    payload: ParametroDepreciacaoRequest,
  ): Observable<ParametroDepreciacaoItem> {
    return this.http.put<ParametroDepreciacaoItem>(
      `${this.bensUrl}/${encodeURIComponent(bemId)}/depreciacao/parametros`,
      payload,
    );
  }

  apurarDepreciacao(bemId: string, competencia: string): Observable<LancamentoDepreciacaoItem> {
    return this.http.post<LancamentoDepreciacaoItem>(
      `${this.bensUrl}/${encodeURIComponent(bemId)}/depreciacao/apurar`,
      { competencia },
    );
  }

  listHistoricoDepreciacao(bemId: string): Observable<readonly LancamentoDepreciacaoItem[]> {
    const context = new HttpContext().set(SKIP_ERROR_TOAST, true);
    return this.http
      .get<HalCollection<LancamentoDepreciacaoItem>>(
        `${this.bensUrl}/${encodeURIComponent(bemId)}/depreciacao/historico`,
        { context },
      )
      .pipe(map((res) => extractHalList<LancamentoDepreciacaoItem>(res)));
  }

  listSimulacaoDepreciacao(bemId: string): Observable<readonly LancamentoDepreciacaoItem[]> {
    const context = new HttpContext().set(SKIP_ERROR_TOAST, true);
    return this.http
      .get<HalCollection<LancamentoDepreciacaoItem>>(
        `${this.bensUrl}/${encodeURIComponent(bemId)}/depreciacao/simulacao`,
        { context },
      )
      .pipe(map((res) => extractHalList<LancamentoDepreciacaoItem>(res)));
  }

  // ---- Baixa Patrimonial ----

  getBaixa(bemId: string): Observable<BaixaItem> {
    const context = new HttpContext().set(SKIP_ERROR_TOAST, true);
    return this.http.get<BaixaItem>(`${this.bensUrl}/${encodeURIComponent(bemId)}/baixa`, {
      context,
    });
  }

  registrarBaixa(bemId: string, payload: BaixarRequest): Observable<BaixaItem> {
    return this.http.post<BaixaItem>(
      `${this.bensUrl}/${encodeURIComponent(bemId)}/baixa`,
      payload,
    );
  }

  // ---- Mídia, Foto Principal & Anexos (Silo S3 — Fase 14) ----

  getBemImagemUrl(bemId: string): string {
    return `${this.bensUrl}/${encodeURIComponent(bemId)}/imagem`;
  }

  uploadBemImagem(bemId: string, file: File): Observable<BemItem> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.put<BemItem>(`${this.bensUrl}/${encodeURIComponent(bemId)}/imagem`, formData);
  }

  removeBemImagem(bemId: string): Observable<void> {
    return this.http.delete<void>(`${this.bensUrl}/${encodeURIComponent(bemId)}/imagem`);
  }

  listAnexos(bemId: string): Observable<readonly AnexoItem[]> {
    return this.http
      .get<HalCollection<AnexoItem>>(`${this.bensUrl}/${encodeURIComponent(bemId)}/anexos`)
      .pipe(map((res) => extractHalList<AnexoItem>(res)));
  }

  uploadAnexo(
    bemId: string,
    tipoAnexo: TipoAnexo,
    file: File,
    descricao?: string | null,
  ): Observable<AnexoItem> {
    let params = new HttpParams().set('tipoAnexo', tipoAnexo);
    if (descricao?.trim()) {
      params = params.set('descricao', descricao.trim());
    }
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.post<AnexoItem>(
      `${this.bensUrl}/${encodeURIComponent(bemId)}/anexos`,
      formData,
      { params },
    );
  }

  removeAnexo(bemId: string, anexoId: number, version: number): Observable<void> {
    const params = new HttpParams().set('version', version);
    return this.http.delete<void>(
      `${this.bensUrl}/${encodeURIComponent(bemId)}/anexos/${anexoId}`,
      { params },
    );
  }

  downloadAnexo(
    bemId: string,
    anexoId: number,
    download = false,
    fallbackName = `anexo-${anexoId}`,
  ): Observable<DownloadedBemMedia> {
    const params = new HttpParams().set('download', String(download));
    return this.http
      .get(`${this.bensUrl}/${encodeURIComponent(bemId)}/anexos/${anexoId}/download`, {
        params,
        observe: 'response',
        responseType: 'blob',
      })
      .pipe(
        map((resp) => {
          const contentType = resp.headers.get('Content-Type') ?? 'application/octet-stream';
          const blob = resp.body ?? new Blob([], { type: contentType });
          const filename = extractRelatorioFilename(
            resp.headers.get('Content-Disposition'),
            fallbackName,
          );
          return { blob, filename, contentType };
        }),
      );
  }

  downloadDossiePdf(bemId: string, download = false): Observable<DownloadedBemMedia> {
    const params = new HttpParams().set('download', String(download));
    return this.http
      .get(`${this.bensUrl}/${encodeURIComponent(bemId)}/anexos/dossie-pdf`, {
        params,
        observe: 'response',
        responseType: 'blob',
      })
      .pipe(
        map((resp) => {
          const contentType = resp.headers.get('Content-Type') ?? 'application/pdf';
          const blob = resp.body ?? new Blob([], { type: contentType });
          const filename = extractRelatorioFilename(
            resp.headers.get('Content-Disposition'),
            `dossie-bem-${bemId}.pdf`,
          );
          return { blob, filename, contentType };
        }),
      );
  }

  // ---- Reavaliação & Impairment (NBC TSP 07 — Fase 15) ----

  listAjustesValor(bemId: string): Observable<readonly AjusteValorContabilItem[]> {
    const context = new HttpContext().set(SKIP_ERROR_TOAST, true);
    return this.http
      .get<HalCollection<AjusteValorContabilItem>>(
        `${this.bensUrl}/${encodeURIComponent(bemId)}/ajustes-valor`,
        { context },
      )
      .pipe(map((res) => extractHalList<AjusteValorContabilItem>(res)));
  }

  registrarAjusteValor(
    bemId: string,
    payload: RegistrarAjusteValorRequest,
  ): Observable<AjusteValorContabilItem> {
    return this.http.post<AjusteValorContabilItem>(
      `${this.bensUrl}/${encodeURIComponent(bemId)}/ajustes-valor`,
      payload,
    );
  }

  // ---- Depreciação em Lote & Tabela Padrão (Fase 15) ----

  apurarDepreciacaoLote(payload: ApurarLoteRequest): Observable<ResumoDepreciacaoLoteItem> {
    return this.http.post<ResumoDepreciacaoLoteItem>(
      `${this.apiUrl}/patrimonio/depreciacao/lote`,
      payload,
    );
  }

  listTabelasDepreciacaoPadrao(enteId?: number | null): Observable<readonly TabelaDepreciacaoPadraoItem[]> {
    let params = new HttpParams();
    if (enteId !== null && enteId !== undefined) {
      params = params.set('enteId', enteId);
    }
    return this.http
      .get<HalCollection<TabelaDepreciacaoPadraoItem>>(
        `${this.apiUrl}/patrimonio/depreciacao/tabelas-padrao`,
        { params },
      )
      .pipe(map((res) => extractHalList<TabelaDepreciacaoPadraoItem>(res)));
  }

  salvarTabelaDepreciacaoPadrao(
    payload: TabelaDepreciacaoPadraoRequest,
  ): Observable<TabelaDepreciacaoPadraoItem> {
    return this.http.put<TabelaDepreciacaoPadraoItem>(
      `${this.apiUrl}/patrimonio/depreciacao/tabelas-padrao`,
      payload,
    );
  }

  // ---- Consultas Espaciais ----

  buscarBensProximos(
    lat: number,
    lon: number,
    raioMetros = 1000,
  ): Observable<readonly BemItem[]> {
    const params = new HttpParams()
      .set('lat', lat)
      .set('lon', lon)
      .set('raioMetros', raioMetros);
    return this.http
      .get<HalCollection<BemItem> | readonly BemItem[]>(`${this.bensUrl}/proximos`, { params })
      .pipe(map((res) => extractHalList<BemItem>(res)));
  }
}
