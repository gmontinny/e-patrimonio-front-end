import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  extractFilenameFromDisposition,
  resolveCorrectionRoute,
} from './integracao-tce.model';
import { IntegracaoTceService } from './integracao-tce.service';

describe('IntegracaoTceService & Helpers', () => {
  let service: IntegracaoTceService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(IntegracaoTceService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('deve listar layouts TCE dinamicamente via HAL e registrar protocolo com version', () => {
    let layouts: readonly { tceCodigo: string; layoutVersao: string }[] = [];
    service.listarLayouts().subscribe((res) => (layouts = res));

    const req = httpMock.expectOne('/api/v1/integracao/tce/layouts');
    req.flush({
      _embedded: {
        layoutResponseList: [
          { tceCodigo: 'MT_APLIC', layoutVersao: '2025' },
          { tceCodigo: 'NACIONAL_MCASP', layoutVersao: '2025' },
        ],
      },
    });
    expect(layouts).toHaveLength(2);
    expect(layouts[0].tceCodigo).toBe('MT_APLIC');

    service.registrarProtocolo(9, { protocolo: 'APLIC-2026-999', version: 1 }).subscribe();
    const protoReq = httpMock.expectOne('/api/v1/integracao/tce/remessas/9/protocolo');
    expect(protoReq.request.method).toBe('PATCH');
    expect(protoReq.request.body).toEqual({ protocolo: 'APLIC-2026-999', version: 1 });
    protoReq.flush({ id: 9, status: 'ACEITA', protocolo: 'APLIC-2026-999', version: 2 });
  });

  it('deve extrair nome do arquivo no download binário e mapear links HATEOAS de correção', () => {
    let downloadedName = '';
    service.downloadArquivo(7).subscribe((res) => {
      downloadedName = res?.filename ?? '';
    });

    const dlReq = httpMock.expectOne('/api/v1/integracao/tce/remessas/7/arquivo');
    dlReq.flush(new Blob(['<xml/>'], { type: 'application/zip' }), {
      status: 200,
      statusText: 'OK',
      headers: new HttpHeaders({
        'Content-Disposition': 'attachment; filename="aplic-mt-2026-12.zip"',
      }),
    });

    expect(downloadedName).toBe('aplic-mt-2026-12.zip');
    expect(extractFilenameFromDisposition('attachment; filename="teste.json"', 'fallback')).toBe(
      'teste.json',
    );
    expect(resolveCorrectionRoute('/api/v1/patrimonio/bens/MT-2026-0001')).toBe(
      '/patrimonio/bens/MT-2026-0001',
    );
    expect(resolveCorrectionRoute('http://localhost:8080/api/v1/catalogo/locais/12')).toBe(
      '/organizacao/locais',
    );
    expect(resolveCorrectionRoute('/api/v1/patrimonio/entes/1')).toBe('/organizacao/entes');
  });
});
