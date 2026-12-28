import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { DataTableAction, DataTableColumn, DataTableComponent } from './data-table.component';

interface SampleItem {
  id: number;
  nome: string;
  codigo: string;
}

describe('DataTableComponent', () => {
  const columns: readonly DataTableColumn<SampleItem>[] = [
    { key: 'codigo', label: 'Código' },
    { key: 'nome', label: 'Nome' },
  ];

  const rows: readonly SampleItem[] = [
    { id: 1, codigo: '002', nome: 'Mobiliário' },
    { id: 2, codigo: '001', nome: 'Informática' },
    { id: 3, codigo: '003', nome: 'Veículos' },
  ];

  const actions: readonly DataTableAction<SampleItem>[] = [
    { id: 'edit', label: 'Editar', icon: 'ri-edit-line', permission: 'catalogo:UPDATE' },
    { id: 'delete', label: 'Excluir', icon: 'ri-delete-bin-line', permission: 'catalogo:DELETE' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DataTableComponent],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();
  });

  it('deve filtrar registros pela busca e ocultar ações sem permissão RBAC', () => {
    const authService = TestBed.inject(AuthService);
    authService.accessToken.set('token');
    authService.permissionsLoaded.set(true);
    authService.permissions.set([
      {
        recursoId: 5,
        recursoNome: 'catalogo',
        inserir: false,
        consultar: true,
        alterar: true,
        excluir: false,
        version: 0,
      },
    ]);

    const fixture = TestBed.createComponent(DataTableComponent<SampleItem>);
    fixture.componentRef.setInput('columns', columns);
    fixture.componentRef.setInput('data', rows);
    fixture.componentRef.setInput('actions', actions);
    fixture.detectChanges();

    const initialRows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(initialRows.length).toBe(3);

    // Apenas o botão Editar deve aparecer (DELETE não autorizado)
    const actionButtons = fixture.nativeElement.querySelectorAll('tbody tr:first-child button');
    expect(actionButtons.length).toBe(1);
    expect(actionButtons[0].getAttribute('aria-label')).toBe('Editar');

    // Filtra por "Informática"
    const searchInput = fixture.nativeElement.querySelector('input[type="search"]') as HTMLInputElement;
    searchInput.value = 'informática';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const filteredRows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(filteredRows.length).toBe(1);
    expect(filteredRows[0].textContent).toContain('Informática');
  });
});
