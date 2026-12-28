import { buildCsvContent } from './csv-export.util';

describe('CSV Export Util', () => {
  it('deve gerar CSV com BOM UTF-8, delimitador ponto-e-vírgula e escape de aspas', () => {
    const csv = buildCsvContent(
      ['Tombamento', 'Descrição'],
      [['MT-2026-0001', 'Notebook "Pro"; 14 pol']],
    );

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Tombamento;Descrição\r\n');
    expect(csv).toContain('MT-2026-0001;"Notebook ""Pro""; 14 pol"');
  });
});
