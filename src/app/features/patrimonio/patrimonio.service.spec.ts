import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PatrimonioService } from './patrimonio.service';

describe('PatrimonioService', () => {
  let service: PatrimonioService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PatrimonioService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('deve cadastrar bem sem usuarioId e atualizar enviando version', () => {
    service
      .createBem({
        id: 'MT-2026-0001',
        serial: 'SN123',
        situacao: 'ATIVO',
        materialId: 1,
        modeloId: 2,
        fornecedorId: 3,
        localId: 4,
      })
      .subscribe();

    const createReq = httpMock.expectOne('/api/v1/patrimonio/bens');
    expect(createReq.request.method).toBe('POST');
    expect('usuarioId' in createReq.request.body).toBe(false);
    createReq.flush(null, { status: 201, statusText: 'Created' });

    service
      .updateBem('MT-2026-0001', { situacao: 'ATIVO', serial: 'SN123', version: 1 })
      .subscribe();
    const updateReq = httpMock.expectOne('/api/v1/patrimonio/bens/MT-2026-0001');
    expect(updateReq.request.method).toBe('PUT');
    expect(updateReq.request.body.version).toBe(1);
    updateReq.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('deve enviar PATCH receber/recusar transferência com query param version', () => {
    service.receberTransferencia('MT-2026-0001', 10, 2).subscribe();
    const recReq = httpMock.expectOne(
      '/api/v1/patrimonio/bens/MT-2026-0001/transferencias/10/receber?version=2',
    );
    expect(recReq.request.method).toBe('PATCH');
    recReq.flush({ id: 10, bemId: 'MT-2026-0001', situacao: 'RECEBIDA', version: 3 });

    service.recusarTransferencia('MT-2026-0001', 11, 0).subscribe();
    const rejReq = httpMock.expectOne(
      '/api/v1/patrimonio/bens/MT-2026-0001/transferencias/11/recusar?version=0',
    );
    expect(rejReq.request.method).toBe('PATCH');
    rejReq.flush({ id: 11, bemId: 'MT-2026-0001', situacao: 'RECUSADA', version: 1 });
  });

  it('deve configurar depreciação, apurar competência e registrar baixa sem usuarioId', () => {
    service
      .salvarParametrosDepreciacao('MT-2026-0001', {
        valorAquisicao: 5000,
        valorResidual: 500,
        vidaUtilMeses: 60,
        inicioDepreciacao: '2026-01-01',
      })
      .subscribe();
    const paramReq = httpMock.expectOne(
      '/api/v1/patrimonio/bens/MT-2026-0001/depreciacao/parametros',
    );
    expect(paramReq.request.method).toBe('PUT');
    paramReq.flush({ bemId: 'MT-2026-0001', valorAquisicao: 5000, valorResidual: 500, vidaUtilMeses: 60, inicioDepreciacao: '2026-01-01', version: 0 });

    service.apurarDepreciacao('MT-2026-0001', '2026-04').subscribe();
    const apurarReq = httpMock.expectOne('/api/v1/patrimonio/bens/MT-2026-0001/depreciacao/apurar');
    expect(apurarReq.request.body).toEqual({ competencia: '2026-04' });
    apurarReq.flush({ id: 1, competencia: '2026-04', valorDepreciadoPeriodo: 75, depreciacaoAcumulada: 75, valorContabilLiquido: 4925 });

    service
      .registrarBaixa('MT-2026-0001', {
        modalidade: 'INUTILIZACAO',
        processoAdministrativo: 'PROAD-2026/01',
        laudoAta: 'Bem inservível',
        valorContabilBaixado: 4925,
      })
      .subscribe();
    const baixaReq = httpMock.expectOne('/api/v1/patrimonio/bens/MT-2026-0001/baixa');
    expect(baixaReq.request.method).toBe('POST');
    expect('usuarioId' in baixaReq.request.body).toBe(false);
    baixaReq.flush({ id: 1, bemId: 'MT-2026-0001', modalidade: 'INUTILIZACAO', version: 0 });
  });

  it('deve enviar foto principal e anexos via multipart FormData (Silo S3), gerar dossiê PDF e executar lote/ajustes', () => {
    const photo = new File(['img-bytes'], 'bem.png', { type: 'image/png' });
    service.uploadBemImagem('MT-2026-0001', photo).subscribe();
    const photoReq = httpMock.expectOne('/api/v1/patrimonio/bens/MT-2026-0001/imagem');
    expect(photoReq.request.method).toBe('PUT');
    expect(photoReq.request.body instanceof FormData).toBe(true);
    photoReq.flush({ id: 'MT-2026-0001', imagem: 'silo/key.png', version: 2 });

    const pdf = new File(['%PDF'], 'nf.pdf', { type: 'application/pdf' });
    service.uploadAnexo('MT-2026-0001', 'NOTA_FISCAL', pdf, 'NF-e 123').subscribe();
    const anexoReq = httpMock.expectOne(
      (r) =>
        r.url === '/api/v1/patrimonio/bens/MT-2026-0001/anexos' &&
        r.params.get('tipoAnexo') === 'NOTA_FISCAL' &&
        r.params.get('descricao') === 'NF-e 123',
    );
    expect(anexoReq.request.method).toBe('POST');
    expect(anexoReq.request.body instanceof FormData).toBe(true);
    anexoReq.flush({ id: 5, bemId: 'MT-2026-0001', tipoAnexo: 'NOTA_FISCAL', nomeOriginal: 'nf.pdf', contentType: 'application/pdf', tamanhoBytes: 4, version: 0 });

    service.downloadDossiePdf('MT-2026-0001', false).subscribe();
    const dossieReq = httpMock.expectOne(
      '/api/v1/patrimonio/bens/MT-2026-0001/anexos/dossie-pdf?download=false',
    );
    expect(dossieReq.request.responseType).toBe('blob');
    dossieReq.flush(new Blob(['%PDF']));

    service
      .registrarAjusteValor('MT-2026-0001', {
        tipo: 'REAVALIACAO',
        dataEvento: '2026-12-01',
        valorNovo: 6200,
        processoAdministrativo: 'PROC-2026/99',
        laudoAvaliacao: 'Laudo 01',
        responsavelTecnico: 'Eng. Maria CREA-MT',
      })
      .subscribe();
    const ajReq = httpMock.expectOne('/api/v1/patrimonio/bens/MT-2026-0001/ajustes-valor');
    expect(ajReq.request.method).toBe('POST');
    expect('usuarioId' in ajReq.request.body).toBe(false);
    ajReq.flush({ id: 1, bemId: 'MT-2026-0001', tipo: 'REAVALIACAO', valorContabilAnterior: 5000, valorNovo: 6200, diferenca: 1200, version: 0 });

    service
      .apurarDepreciacaoLote({ unidadeGestoraId: 1, competencia: '2026-12' })
      .subscribe();
    const loteReq = httpMock.expectOne('/api/v1/patrimonio/depreciacao/lote');
    expect(loteReq.request.method).toBe('POST');
    loteReq.flush({ unidadeGestoraId: 1, competencia: '2026-12', totalElegiveis: 10, apurados: 8, jaApurados: 2, ignoradosNaoDepreciaveis: 0, ignoradosBaixados: 0, semParametro: 0, valorTotalDepreciado: 1500 });
  });
});
