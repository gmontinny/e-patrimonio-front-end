import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../core/config/app-config';
import { extractPolygonGeometry } from './imovel.model';
import { ImovelService } from './imovel.service';

describe('ImovelService & GeoJSON Helpers', () => {
  let service: ImovelService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: '/api/v1' },
      ],
    });
    service = TestBed.inject(ImovelService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('deve cadastrar imóvel, atualizar geometria MultiPolygon e consultar sobreposições via HAL', () => {
    service
      .cadastrarImovel({
        bemId: 'IMV-2026-01',
        tipoImovel: 'TERRENO',
        situacaoFundiaria: 'REGULARIZADO',
        enderecoCompleto: 'Av. Rubens de Mendonça, Cuiabá - MT',
      })
      .subscribe();

    const createReq = httpMock.expectOne('/api/v1/patrimonio/imoveis');
    expect(createReq.request.method).toBe('POST');
    createReq.flush({ bemId: 'IMV-2026-01', tipoImovel: 'TERRENO', situacaoFundiaria: 'REGULARIZADO', enderecoCompleto: 'Av. Rubens de Mendonça, Cuiabá - MT', version: 0 });

    const geom = {
      type: 'MultiPolygon' as const,
      coordinates: [
        [
          [
            [-56.1, -15.6],
            [-56.09, -15.6],
            [-56.09, -15.59],
            [-56.1, -15.6],
          ],
        ],
      ],
    };

    service.atualizarGeometria('IMV-2026-01', geom).subscribe();
    const geomReq = httpMock.expectOne('/api/v1/patrimonio/imoveis/IMV-2026-01/geometria');
    expect(geomReq.request.method).toBe('PUT');
    expect(geomReq.request.body).toEqual(geom);
    geomReq.flush({ bemId: 'IMV-2026-01', areaGeodesicaM2: 12500.5, version: 1 });

    let overlapsCount = 0;
    service.listarSobreposicoes('IMV-2026-01').subscribe((list) => {
      overlapsCount = list.length;
    });
    const ovReq = httpMock.expectOne('/api/v1/patrimonio/imoveis/IMV-2026-01/sobreposicoes');
    expect(ovReq.request.method).toBe('GET');
    ovReq.flush({
      _embedded: {
        sobreposicaoImovelResponseList: [
          { bemIdSobreposto: 'IMV-2026-02', areaIntersecaoM2: 240.75 },
        ],
      },
    });
    expect(overlapsCount).toBe(1);
  });

  it('deve extrair geometria Polygon/MultiPolygon de Feature e FeatureCollection', () => {
    const fc = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { nome: 'Gleba MT' },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [-56.1, -15.6],
                [-56.09, -15.6],
                [-56.09, -15.59],
                [-56.1, -15.6],
              ],
            ],
          },
        },
      ],
    };

    const extracted = extractPolygonGeometry(fc);
    expect(extracted?.type).toBe('Polygon');
    expect(extractPolygonGeometry({ type: 'Point', coordinates: [-56.1, -15.6] })).toBeNull();
  });
});
