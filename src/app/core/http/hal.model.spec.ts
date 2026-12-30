import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { extractHalList, extractHalPage, getHalHref } from './hal.model';
import { parseHttpError, parseProblemFields } from './problem-detail.model';

describe('HAL & ProblemDetail helpers', () => {
  it('deve extrair itens de uma coleção HAL (_embedded)', () => {
    const response = {
      _embedded: {
        permissaoResponseList: [
          { recursoId: 1, recursoNome: 'patrimonio' },
          { recursoId: 2, recursoNome: 'catalogo' },
        ],
      },
      _links: { self: { href: '/api/v1/accounts/1/permissoes' } },
    };

    const list = extractHalList<{ recursoId: number; recursoNome: string }>(response);
    expect(list).toHaveLength(2);
    expect(list[0].recursoNome).toBe('patrimonio');
    expect(getHalHref(response, 'self')).toBe('/api/v1/accounts/1/permissoes');
  });

  it('deve retornar lista vazia quando _embedded estiver ausente', () => {
    expect(extractHalList({ _links: { self: { href: '/api/v1/roles' } } })).toEqual([]);
    expect(extractHalList(null)).toEqual([]);
  });

  it('deve interpretar string campos do GlobalExceptionHandler em erros 422', () => {
    const fields = parseProblemFields('cpf: não deve estar em branco, email: formato inválido');
    expect(fields).toEqual([
      { field: 'cpf', message: 'não deve estar em branco' },
      { field: 'email', message: 'formato inválido' },
    ]);
  });

  it('deve interpretar erro 409 de conflito de versão mesmo sem corpo ProblemDetail', () => {
    const error = new HttpErrorResponse({ status: 409, statusText: 'Conflict' });
    const parsed = parseHttpError(error);
    expect(parsed.status).toBe(409);
    expect(parsed.slug).toBe('conflito-versao');
    expect(parsed.detail).toContain('outro usuário');
  });

  it('deve interpretar cabeçalho Retry-After em erros 429', () => {
    const error = new HttpErrorResponse({
      status: 429,
      headers: new HttpHeaders({
        'Retry-After': '45',
        'X-Correlation-Id': 'corr-abc-999',
      }),
    });
    const parsed = parseHttpError(error);
    expect(parsed.status).toBe(429);
    expect(parsed.retryAfterSeconds).toBe(45);
    expect(parsed.correlationId).toBe('corr-abc-999');
    expect(parsed.detail).toContain('45s');
  });

  it('deve extrair metadados de paginação PagedModel com extractHalPage', () => {
    const paged = extractHalPage<{ id: string }>({
      _embedded: { bemResponseList: [{ id: 'MT-01' }] },
      page: { size: 10, totalElements: 42, totalPages: 5, number: 1 },
    });
    expect(paged.items).toHaveLength(1);
    expect(paged.page.totalElements).toBe(42);
    expect(paged.page.totalPages).toBe(5);
    expect(paged.page.number).toBe(1);
  });
});
