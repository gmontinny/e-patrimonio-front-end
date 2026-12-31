import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { OrganizacaoService } from './organizacao.service';

describe('OrganizacaoService', () => {
  let service: OrganizacaoService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(OrganizacaoService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('deve normalizar CNPJ e UF ao criar Ente e enviar PATCH /coordenada com version em Local', () => {
    service
      .createEnte({
        nome: 'Estado de Mato Grosso',
        uf: 'mt',
        codigoIbge: '51',
        esfera: 'ESTADUAL',
        cnpj: '03.507.415/0001-44',
      })
      .subscribe();

    const enteReq = httpMock.expectOne('/api/v1/patrimonio/entes');
    expect(enteReq.request.body.uf).toBe('MT');
    expect(enteReq.request.body.cnpj).toBe('03507415000144');
    enteReq.flush(null, { status: 201, statusText: 'Created' });

    service
      .updateLocalCoordenada(10, { latitude: -15.6014, longitude: -56.0979, version: 2 })
      .subscribe();

    const geoReq = httpMock.expectOne('/api/v1/catalogo/locais/10/coordenada');
    expect(geoReq.request.method).toBe('PATCH');
    expect(geoReq.request.body).toEqual({ latitude: -15.6014, longitude: -56.0979, version: 2 });
    geoReq.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('deve filtrar e enviar vínculos hierárquicos UG -> Secretaria (com sigla) -> Setor -> Local', () => {
    service.listSecretarias(7).subscribe();
    const secListReq = httpMock.expectOne('/api/v1/catalogo/secretarias?unidadeGestoraId=7');
    expect(secListReq.request.method).toBe('GET');
    secListReq.flush({ _embedded: { secretariaResponseList: [] } });

    service.createSecretaria('Secretaria de Educação', 'seduc', 7).subscribe();
    const secCreateReq = httpMock.expectOne('/api/v1/catalogo/secretarias');
    expect(secCreateReq.request.body).toEqual({
      descricao: 'Secretaria de Educação',
      sigla: 'SEDUC',
      unidadeGestoraId: 7,
    });
    secCreateReq.flush(null, { status: 201, statusText: 'Created' });

    service.listSetores(12).subscribe();
    const setorListReq = httpMock.expectOne('/api/v1/catalogo/setores?secretariaId=12');
    expect(setorListReq.request.method).toBe('GET');
    setorListReq.flush({ _embedded: { setorResponseList: [] } });

    service.createSetor('Patrimônio Central', 12).subscribe();
    const setorCreateReq = httpMock.expectOne('/api/v1/catalogo/setores');
    expect(setorCreateReq.request.body).toEqual({
      descricao: 'Patrimônio Central',
      secretariaId: 12,
    });
    setorCreateReq.flush(null, { status: 201, statusText: 'Created' });

    service.listLocais(25).subscribe();
    const localListReq = httpMock.expectOne('/api/v1/catalogo/locais?setorId=25');
    expect(localListReq.request.method).toBe('GET');
    localListReq.flush({ _embedded: { localResponseList: [] } });
  });
});
