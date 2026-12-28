import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { IdentidadeService } from './identidade.service';

describe('IdentidadeService', () => {
  let service: IdentidadeService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(IdentidadeService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('deve remover pontuação do CPF ao criar conta e enviar version ao excluir role', () => {
    service
      .createAccount({
        cpf: '529.982.247-25',
        nome: 'Maria da Silva',
        email: 'maria@mt.gov.br',
        password: 'Password@123',
        roleId: 1,
      })
      .subscribe();

    const createReq = httpMock.expectOne('/api/v1/accounts');
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body.cpf).toBe('52998224725');
    createReq.flush(null, { status: 201, statusText: 'Created' });

    service.deleteRole(2, 4).subscribe();
    const deleteReq = httpMock.expectOne('/api/v1/roles/2?version=4');
    expect(deleteReq.request.method).toBe('DELETE');
    deleteReq.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('deve salvar permissão via PUT com version para controle otimista', () => {
    service
      .setPermissao('user-1', 6, {
        consultar: true,
        inserir: true,
        alterar: false,
        excluir: false,
        version: 1,
      })
      .subscribe();

    const req = httpMock.expectOne('/api/v1/accounts/user-1/permissoes/6');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.version).toBe(1);
    req.flush(null, { status: 204, statusText: 'No Content' });
  });
});
