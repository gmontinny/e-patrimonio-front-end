import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_URL } from '../../core/config/app-config';
import { HalCollection, extractHalList } from '../../core/http/hal.model';
import { SKIP_ERROR_TOAST } from '../../core/http/problem-detail.model';
import {
  BaixaItem,
  BaixarRequest,
  BemAlterarRequest,
  BemCadastrarRequest,
  BemItem,
  LancamentoDepreciacaoItem,
  ParametroDepreciacaoItem,
  ParametroDepreciacaoRequest,
  TermoEmitirRequest,
  TermoEncerrarRequest,
  TermoItem,
  TransferenciaItem,
  TransferirRequest,
} from './patrimonio.model';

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

  listBens(): Observable<readonly BemItem[]> {
    return this.http
      .get<HalCollection<BemItem>>(this.bensUrl)
      .pipe(map((res) => extractHalList<BemItem>(res)));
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
}
