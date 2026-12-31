import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../core/config/app-config';
import { resolveAlertaRoute } from './inteligencia.model';
import { InteligenciaService } from './inteligencia.service';

describe('InteligenciaService (Radar CGE, Neo4j e IA)', () => {
  let service: InteligenciaService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: '/api/v1' },
      ],
    });
    service = TestBed.inject(InteligenciaService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('deve detectar status da IA e Neo4j e degradar graciosamente quando indisponível', () => {
    service.loadStatus(true).subscribe();
    const req = httpMock.expectOne('/api/v1/inteligencia/status');
    req.flush({
      providerConfigurado: 'ollama',
      providerAtivo: 'ollama',
      modeloAtivo: 'qwen2.5:7b',
      iaDisponivel: true,
      neo4jAtivo: true,
      humanInTheLoopSomenteLeitura: true,
    });
    expect(service.iaDisponivel()).toBe(true);
    expect(service.neo4jAtivo()).toBe(true);
    expect(service.providerAtivo()).toBe('ollama');

    // Simula indisponibilidade (prefeitura sem módulo)
    service.loadStatus(true).subscribe();
    const errReq = httpMock.expectOne('/api/v1/inteligencia/status');
    errReq.flush('Indisponível', { status: 503, statusText: 'Service Unavailable' });
    expect(service.iaDisponivel()).toBe(false);
    expect(service.neo4jAtivo()).toBe(false);
  });

  it('deve consultar alertas, subgrafo Neo4j, classificar PCASP, extrair NF via FormData e gerar minuta', () => {
    service.listarAlertas({ severidade: 'CRITICA', categoria: 'BAIXA' }).subscribe();
    const alertReq = httpMock.expectOne(
      '/api/v1/inteligencia/alertas?severidade=CRITICA&categoria=BAIXA',
    );
    alertReq.flush({ _embedded: { alertaAnomaliaList: [] } });

    service.buscarSubgrafo('MT-2026-01', 2).subscribe();
    const subReq = httpMock.expectOne(
      '/api/v1/inteligencia/grafo/subgrafo?bemId=MT-2026-01&profundidade=2',
    );
    subReq.flush({ bemId: 'MT-2026-01', profundidade: 2, neo4jAtivo: true, nos: [], arestas: [] });

    service.classificarPcasp({ descricaoMaterial: 'Notebook Dell Latitude' }).subscribe();
    const pcaspReq = httpMock.expectOne('/api/v1/inteligencia/ia/classificar-pcasp');
    expect(pcaspReq.request.method).toBe('POST');
    pcaspReq.flush({
      contaPcaspSugerida: '1.2.3.1.1.02.01',
      vidaUtilMesesSugerida: 60,
      percentualResidualSugerido: 10,
      depreciavel: true,
    });

    const nfFile = new File(['%PDF'], 'nf.pdf', { type: 'application/pdf' });
    service.extrairNf(nfFile).subscribe();
    const nfReq = httpMock.expectOne('/api/v1/inteligencia/ia/extrair-nf');
    expect(nfReq.request.body instanceof FormData).toBe(true);
    nfReq.flush({ dadosExtraidosJson: '{"notaFiscal":"123"}', modoDegradado: false });

    service
      .gerarMinuta({ tipo: 'PARECER_BAIXA', referenciaId: 'MT-2026-01' })
      .subscribe();
    const minutaReq = httpMock.expectOne('/api/v1/inteligencia/ia/minuta');
    expect(minutaReq.request.body).toEqual({
      tipo: 'PARECER_BAIXA',
      referenciaId: 'MT-2026-01',
    });
    minutaReq.flush({
      tipo: 'PARECER_BAIXA',
      titulo: 'Minuta de Parecer',
      conteudoMarkdown: '# Parecer',
      modoDegradado: false,
    });

    expect(
      resolveAlertaRoute({
        id: '1',
        severidade: 'ALTA',
        categoria: 'BAIXA',
        titulo: 'Baixa precoce',
        descricao: 'Teste',
        bemId: 'MT-2026-01',
      }),
    ).toBe('/patrimonio/bens/MT-2026-01');
  });
});
