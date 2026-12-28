import { Routes } from '@angular/router';
import { AuthenticationLayoutComponent } from './layout/authentication-layout/authentication-layout.component';
import { MainLayoutComponent } from './layout/main-layout/main-layout.component';

const loadPlaceholder = () =>
  import('./shared/components/module-placeholder/module-placeholder.component').then(
    (m) => m.ModulePlaceholderComponent,
  );

export const routes: Routes = [
  {
    path: 'auth',
    component: AuthenticationLayoutComponent,
    children: [
      {
        path: 'login',
        title: 'Login — e-Patrimônio',
        loadComponent: () =>
          import('./features/auth/login/login.component').then((m) => m.LoginComponent),
      },
      { path: '', redirectTo: 'login', pathMatch: 'full' },
    ],
  },
  {
    path: '',
    component: MainLayoutComponent,
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        title: 'Dashboard — e-Patrimônio',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'patrimonio/bens',
        title: 'Bens Patrimoniais — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Bens Patrimoniais', phase: 'Fase 5' },
      },
      {
        path: 'patrimonio/transferencias',
        title: 'Transferências — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Transferências Patrimoniais', phase: 'Fase 5' },
      },
      {
        path: 'patrimonio/termos',
        title: 'Termos de Responsabilidade — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Termos de Responsabilidade', phase: 'Fase 5' },
      },
      {
        path: 'patrimonio/depreciacao',
        title: 'Depreciação Patrimonial — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Depreciação Patrimonial', phase: 'Fase 5' },
      },
      {
        path: 'patrimonio/baixas',
        title: 'Baixas Patrimoniais — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Baixas Patrimoniais', phase: 'Fase 5' },
      },
      {
        path: 'inventario',
        title: 'Inventário Anual — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Inventário Físico-Financeiro Anual', phase: 'Fase 6' },
      },
      {
        path: 'integracao-tce',
        title: 'Prestação de Contas TCE — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Prestação de Contas (TCE / MCASP)', phase: 'Fase 7' },
      },
      {
        path: 'relatorios',
        title: 'Relatórios — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Central de Relatórios', phase: 'Fase 6' },
      },
      {
        path: 'organizacao/entes',
        title: 'Entes — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Entes (Multi-UF)', phase: 'Fase 4' },
      },
      {
        path: 'organizacao/unidades-gestoras',
        title: 'Unidades Gestoras — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Unidades Gestoras', phase: 'Fase 4' },
      },
      {
        path: 'organizacao/secretarias',
        title: 'Secretarias — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Secretarias', phase: 'Fase 4' },
      },
      {
        path: 'organizacao/setores',
        title: 'Setores — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Setores', phase: 'Fase 4' },
      },
      {
        path: 'organizacao/locais',
        title: 'Locais & Mapa — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Locais & Georreferenciamento', phase: 'Fase 4' },
      },
      {
        path: 'catalogo/grupos',
        title: 'Grupos — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Grupos de Materiais', phase: 'Fase 4' },
      },
      {
        path: 'catalogo/subgrupos',
        title: 'Subgrupos — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Subgrupos de Materiais', phase: 'Fase 4' },
      },
      {
        path: 'catalogo/materiais',
        title: 'Materiais — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Materiais Patrimoniais', phase: 'Fase 4' },
      },
      {
        path: 'catalogo/marcas',
        title: 'Marcas — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Marcas', phase: 'Fase 4' },
      },
      {
        path: 'catalogo/modelos',
        title: 'Modelos — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Modelos', phase: 'Fase 4' },
      },
      {
        path: 'catalogo/fornecedores',
        title: 'Fornecedores — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Fornecedores', phase: 'Fase 4' },
      },
      {
        path: 'identidade/usuarios',
        title: 'Usuários — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Gestão de Usuários', phase: 'Fase 4' },
      },
      {
        path: 'identidade/roles',
        title: 'Perfis (Roles) — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Perfis de Acesso (Roles)', phase: 'Fase 4' },
      },
      {
        path: 'identidade/recursos',
        title: 'Recursos & Permissões — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Recursos & Matriz de Permissões', phase: 'Fase 4' },
      },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
