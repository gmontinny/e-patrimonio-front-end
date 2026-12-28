import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CatalogoService } from './catalogo.service';

describe('CatalogoService', () => {
  let service: CatalogoService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CatalogoService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('deve enviar apenas os 14 dígitos do CNPJ ao criar fornecedor e extrair listas HAL', () => {
    service
      .createFornecedor({
        razaoSocial: 'Empresa Exemplo LTDA',
        nomeFantasia: 'Exemplo Tech',
        cnpj: '03.507.415/0001-44',
        email: 'contato@exemplo.com.br',
        endereco: 'Av. Historiador Rubens de Mendonça, 1000',
        bairro: 'CPA',
      })
      .subscribe();

    const postReq = httpMock.expectOne('/api/v1/catalogo/fornecedores');
    expect(postReq.request.body.cnpj).toBe('03507415000144');
    postReq.flush(null, { status: 201, statusText: 'Created' });

    let items: readonly { id: number; descricao: string }[] = [];
    service.listGrupos().subscribe((res) => (items = res));

    const getReq = httpMock.expectOne('/api/v1/catalogo/grupos');
    getReq.flush({
      _embedded: {
        grupoResponseList: [{ id: 1, descricao: 'Equipamentos de Informática', version: 0 }],
      },
    });

    expect(items).toHaveLength(1);
    expect(items[0].descricao).toBe('Equipamentos de Informática');
  });
});
