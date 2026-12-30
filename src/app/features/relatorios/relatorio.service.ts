import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { Observable, map } from 'rxjs';
import { API_URL } from '../../core/config/app-config';
import { PdfPreviewModalComponent } from '../../shared/components/pdf-preview-modal/pdf-preview-modal.component';
import {
  FormatoRelatorio,
  RelatorioBaixasFilter,
  RelatorioDepreciacaoPcaspFilter,
  RelatorioFileResult,
  RelatorioImoveisFilter,
  RelatorioPatrimonioFilter,
  RelatorioTransferenciasFilter,
  TipoRelatorioMovimentacao,
  TipoRelatorioPatrimonio,
  extractRelatorioFilename,
} from './relatorio.model';

@Injectable({
  providedIn: 'root',
})
export class RelatorioService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(API_URL);
  private readonly modalService = inject(NgbModal);

  private get baseUrl(): string {
    return `${this.apiUrl}/relatorios`;
  }

  emitirPatrimonio(
    tipo: TipoRelatorioPatrimonio,
    filter: RelatorioPatrimonioFilter = {},
    formato: FormatoRelatorio = 'PDF',
    download = false,
  ): Observable<RelatorioFileResult> {
    const params = this.buildParams({
      unidadeGestoraId: filter.unidadeGestoraId,
      secretariaId: filter.secretariaId,
      setorId: filter.setorId,
      localId: filter.localId,
      situacao: filter.situacao,
      contaPcasp: filter.contaPcasp,
      formato,
      download,
    });
    const ext = formato.toLowerCase();
    return this.fetchBlob(
      `${this.baseUrl}/patrimonio/${tipo}`,
      params,
      formato,
      `patrimonio-${tipo}.${ext}`,
    );
  }

  emitirTransferencias(
    tipo: TipoRelatorioMovimentacao,
    filter: RelatorioTransferenciasFilter = {},
    formato: FormatoRelatorio = 'PDF',
    download = false,
  ): Observable<RelatorioFileResult> {
    const params = this.buildParams({
      dataInicio: filter.dataInicio,
      dataFim: filter.dataFim,
      bemId: filter.bemId,
      localId: filter.localId,
      formato,
      download,
    });
    const ext = formato.toLowerCase();
    return this.fetchBlob(
      `${this.baseUrl}/transferencias/${tipo}`,
      params,
      formato,
      `transferencias-${tipo}.${ext}`,
    );
  }

  emitirTermoTransferencia(
    transferenciaId: number,
    formato: FormatoRelatorio = 'PDF',
    download = false,
  ): Observable<RelatorioFileResult> {
    const params = this.buildParams({ formato, download });
    const ext = formato.toLowerCase();
    return this.fetchBlob(
      `${this.baseUrl}/transferencias/${transferenciaId}/termo`,
      params,
      formato,
      `termo-transferencia-${transferenciaId}.${ext}`,
    );
  }

  emitirBaixas(
    tipo: TipoRelatorioMovimentacao,
    filter: RelatorioBaixasFilter = {},
    formato: FormatoRelatorio = 'PDF',
    download = false,
  ): Observable<RelatorioFileResult> {
    const params = this.buildParams({
      dataInicio: filter.dataInicio,
      dataFim: filter.dataFim,
      modalidade: filter.modalidade,
      formato,
      download,
    });
    const ext = formato.toLowerCase();
    return this.fetchBlob(
      `${this.baseUrl}/baixas/${tipo}`,
      params,
      formato,
      `baixas-${tipo}.${ext}`,
    );
  }

  emitirTermoResponsabilidade(
    bemId: string,
    formato: FormatoRelatorio = 'PDF',
    download = false,
  ): Observable<RelatorioFileResult> {
    const params = this.buildParams({ formato, download });
    const ext = formato.toLowerCase();
    return this.fetchBlob(
      `${this.baseUrl}/bens/${encodeURIComponent(bemId)}/termo-responsabilidade`,
      params,
      formato,
      `termo-responsabilidade-${bemId}.${ext}`,
    );
  }

  emitirDepreciacaoPcasp(
    filter: RelatorioDepreciacaoPcaspFilter = {},
    formato: FormatoRelatorio = 'PDF',
    download = false,
  ): Observable<RelatorioFileResult> {
    const params = this.buildParams({
      unidadeGestoraId: filter.unidadeGestoraId,
      competencia: filter.competencia,
      formato,
      download,
    });
    const ext = formato.toLowerCase();
    return this.fetchBlob(
      `${this.baseUrl}/depreciacao/pcasp`,
      params,
      formato,
      `depreciacao-pcasp.${ext}`,
    );
  }

  emitirInventarioConclusivo(
    inventarioId: number,
    formato: FormatoRelatorio = 'PDF',
    download = false,
  ): Observable<RelatorioFileResult> {
    const params = this.buildParams({ formato, download });
    const ext = formato.toLowerCase();
    return this.fetchBlob(
      `${this.baseUrl}/inventarios/${inventarioId}/conclusivo`,
      params,
      formato,
      `inventario-conclusivo-${inventarioId}.${ext}`,
    );
  }

  emitirImoveisAnalitico(
    filter: RelatorioImoveisFilter = {},
    formato: FormatoRelatorio = 'PDF',
    download = false,
  ): Observable<RelatorioFileResult> {
    const params = this.buildParams({
      tipoImovel: filter.tipoImovel,
      situacaoFundiaria: filter.situacaoFundiaria,
      formato,
      download,
    });
    const ext = formato.toLowerCase();
    return this.fetchBlob(
      `${this.baseUrl}/imoveis/analitico`,
      params,
      formato,
      `imoveis-analitico.${ext}`,
    );
  }

  /**
   * Exibe o PDF autenticado em modal inline (com opções de nova aba e download).
   * Para XLSX ou download direto, aciona o salvamento do arquivo automaticamente.
   */
  presentFile(file: RelatorioFileResult, title: string, inlinePreview = true): void {
    if (inlinePreview && file.formato === 'PDF') {
      this.openPdfPreview(file, title);
      return;
    }
    this.triggerDownload(file);
  }

  openPdfPreview(file: RelatorioFileResult, title: string): void {
    const modalRef = this.modalService.open(PdfPreviewModalComponent, {
      size: 'xl',
      centered: true,
      scrollable: false,
    });
    const instance = modalRef.componentInstance as PdfPreviewModalComponent;
    instance.initialize(file.blob, file.filename, title);
  }

  triggerDownload(file: RelatorioFileResult): void {
    const url = URL.createObjectURL(file.blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private fetchBlob(
    url: string,
    params: HttpParams,
    formato: FormatoRelatorio,
    fallbackFilename: string,
  ): Observable<RelatorioFileResult> {
    return this.http
      .get(url, {
        params,
        observe: 'response',
        responseType: 'blob',
      })
      .pipe(
        map((resp) => {
          const contentType =
            resp.headers.get('Content-Type') ??
            (formato === 'PDF'
              ? 'application/pdf'
              : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
          const blob = resp.body ?? new Blob([], { type: contentType });
          const filename = extractRelatorioFilename(
            resp.headers.get('Content-Disposition'),
            fallbackFilename,
          );
          return { blob, filename, contentType, formato };
        }),
      );
  }

  private buildParams(
    entries: Record<string, string | number | boolean | null | undefined>,
  ): HttpParams {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(entries)) {
      if (value === null || value === undefined) {
        continue;
      }
      const text = typeof value === 'string' ? value.trim() : String(value);
      if (text !== '') {
        params = params.set(key, text);
      }
    }
    return params;
  }
}
