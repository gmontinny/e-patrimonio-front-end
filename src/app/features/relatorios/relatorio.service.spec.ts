import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../core/config/app-config';
import { parseBlobHttpError } from '../../core/http/problem-detail.model';
import { RelatorioService } from './relatorio.service';

describe('RelatorioService (JasperReports 7.x)', () => {
  let service: RelatorioService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: '/api/v1' },
      ],
    });
    service = TestBed.inject(RelatorioService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('deve emitir relatório patrimonial com filtros, formato XLSX e extrair nome do Content-Disposition', () => {
    let filename = '';
    let size = 0;

    service
      .emitirPatrimonio(
        'analitico',
        {
          unidadeGestoraId: 10,
          secretariaId: 2,
          setorId: 5,
          localId: 12,
          situacao: 'ATIVO',
          contaPcasp: '1.2.3.1.1.01.02',
        },
        'XLSX',
        true,
      )
      .subscribe((res) => {
        filename = res.filename;
        size = res.blob.size;
      });

    const req = httpMock.expectOne(
      (r) =>
        r.url === '/api/v1/relatorios/patrimonio/analitico' &&
        r.params.get('unidadeGestoraId') === '10' &&
        r.params.get('secretariaId') === '2' &&
        r.params.get('setorId') === '5' &&
        r.params.get('localId') === '12' &&
        r.params.get('situacao') === 'ATIVO' &&
        r.params.get('contaPcasp') === '1.2.3.1.1.01.02' &&
        r.params.get('formato') === 'XLSX' &&
        r.params.get('download') === 'true',
    );
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob(['xlsx-bytes']), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="patrimonio-analitico-2026.xlsx"',
      },
    });

    expect(filename).toBe('patrimonio-analitico-2026.xlsx');
    expect(size).toBeGreaterThan(0);
  });

  it('deve emitir Termo de Responsabilidade, Termo de Transferência, Depreciação PCASP e Inventário Conclusivo', () => {
    service.emitirTermoResponsabilidade('MT-0001', 'PDF', false).subscribe();
    const termoReq = httpMock.expectOne(
      '/api/v1/relatorios/bens/MT-0001/termo-responsabilidade?formato=PDF&download=false',
    );
    termoReq.flush(new Blob(['%PDF-1.7'], { type: 'application/pdf' }));

    service.emitirTermoTransferencia(77, 'PDF', true).subscribe();
    const transfReq = httpMock.expectOne(
      '/api/v1/relatorios/transferencias/77/termo?formato=PDF&download=true',
    );
    transfReq.flush(new Blob(['%PDF-1.7'], { type: 'application/pdf' }));

    service
      .emitirDepreciacaoPcasp({ unidadeGestoraId: 3, competencia: '2026-12' }, 'PDF', false)
      .subscribe();
    const depReq = httpMock.expectOne(
      '/api/v1/relatorios/depreciacao/pcasp?unidadeGestoraId=3&competencia=2026-12&formato=PDF&download=false',
    );
    depReq.flush(new Blob(['%PDF-1.7'], { type: 'application/pdf' }));

    service.emitirInventarioConclusivo(9, 'XLSX', true).subscribe();
    const invReq = httpMock.expectOne(
      '/api/v1/relatorios/inventarios/9/conclusivo?formato=XLSX&download=true',
    );
    invReq.flush(new Blob(['xlsx']));

    service
      .emitirImoveisAnalitico({ tipoImovel: 'TERRENO', situacaoFundiaria: 'REGULARIZADO' }, 'PDF', false)
      .subscribe();
    const imvReq = httpMock.expectOne(
      '/api/v1/relatorios/imoveis/analitico?tipoImovel=TERRENO&situacaoFundiaria=REGULARIZADO&formato=PDF&download=false',
    );
    imvReq.flush(new Blob(['%PDF-1.7'], { type: 'application/pdf' }));
  });

  it('deve decodificar ProblemDetail RFC 9457 retornado dentro de um Blob de erro', async () => {
    const problemJson = JSON.stringify({
      type: 'https://epatrimonio.mt.gov.br/erros/dados-invalidos',
      title: 'Dados inválidos',
      status: 422,
      detail: 'Competência fora do padrão YYYY-MM',
      campos: 'competencia: Formato inválido',
    });
    const blobError = new HttpErrorResponse({
      status: 422,
      error: new Blob([problemJson], { type: 'application/problem+json' }),
    });

    const parsed = await parseBlobHttpError(blobError);
    expect(parsed.status).toBe(422);
    expect(parsed.detail).toBe('Competência fora do padrão YYYY-MM');
    expect(parsed.fields[0]).toEqual({ field: 'competencia', message: 'Formato inválido' });
  });
});
