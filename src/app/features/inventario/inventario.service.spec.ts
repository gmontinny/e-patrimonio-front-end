import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { InventarioService } from './inventario.service';

describe('InventarioService', () => {
  let service: InventarioService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(InventarioService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('deve criar campanha, memorizar ID recente e enviar version em iniciar/encerrar', () => {
    let createdId: number | null = null;
    service
      .criar({
        unidadeGestoraId: 1,
        exercicio: 2026,
        numeroPortaria: 'PORT-01/2026',
        dataInicio: '2026-01-10',
      })
      .subscribe((res) => (createdId = res.id));

    const postReq = httpMock.expectOne('/api/v1/patrimonio/inventarios');
    postReq.flush(
      { id: 42, unidadeGestoraId: 1, exercicio: 2026, numeroPortaria: 'PORT-01/2026', situacao: 'ABERTO', version: 0 },
      { status: 201, statusText: 'Created' },
    );

    expect(createdId).toBe(42);
    expect(service.getRecentIds()).toEqual([42]);

    service.iniciar(42, 0).subscribe();
    const iniciarReq = httpMock.expectOne('/api/v1/patrimonio/inventarios/42/iniciar?version=0');
    expect(iniciarReq.request.method).toBe('PATCH');
    iniciarReq.flush({ id: 42, situacao: 'EM_ANDAMENTO', version: 1 });

    service.encerrar(42, { dataEncerramento: '2026-12-20', version: 1 }).subscribe();
    const encerrarReq = httpMock.expectOne('/api/v1/patrimonio/inventarios/42/encerrar');
    expect(encerrarReq.request.method).toBe('PATCH');
    expect(encerrarReq.request.body).toEqual({ dataEncerramento: '2026-12-20', version: 1 });
    encerrarReq.flush({ id: 42, situacao: 'ENCERRADO', version: 2 });
  });
});
