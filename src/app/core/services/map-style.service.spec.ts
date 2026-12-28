import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { MapStyleService } from './map-style.service';

describe('MapStyleService', () => {
  let service: MapStyleService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(MapStyleService);
    service.resetCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('deve selecionar a base vetorial local de MT quando Martin retornar a fonte mato-grosso', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ tiles: { 'mato-grosso': { content_type: 'application/x-protobuf' } } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const resolved = await service.resolveStyle();
    expect(resolved.sourceMode).toBe('local-mt');
    expect(resolved.styleUrl).toBe('/assets/map/mt-local-style.json');
  });

  it('deve alternar automaticamente para o estilo vetorial gratuito OpenFreeMap quando o container local não responder', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('ECONNREFUSED'));

    const resolved = await service.resolveStyle();
    expect(resolved.sourceMode).toBe('openfreemap');
    expect(resolved.styleUrl).toContain('openfreemap.org');
  });

  it('deve converter URLs relativas de tiles em absolutas para o Web Worker do MapLibre', () => {
    const abs = service.toAbsoluteUrl('/tiles/mato-grosso/{z}/{x}/{y}');
    expect(abs.endsWith('/tiles/mato-grosso/{z}/{x}/{y}')).toBe(true);
    expect(abs.startsWith('http')).toBe(true);
    expect(service.toAbsoluteUrl('https://tiles.openfreemap.org/styles/liberty')).toBe(
      'https://tiles.openfreemap.org/styles/liberty',
    );
  });
});
