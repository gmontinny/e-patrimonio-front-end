import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guard';
import { permissionGuard } from './core/auth/permission.guard';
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
        canActivate: [guestGuard],
        title: 'Login — e-Patrimônio',
        loadComponent: () =>
          import('./features/auth/login/login.component').then((m) => m.LoginComponent),
      },
      { path: '', redirectTo: 'login', pathMatch: 'full' },
    ],
  },
  {
    path: 'erro',
    component: AuthenticationLayoutComponent,
    children: [
      {
        path: '403',
        title: 'Acesso Negado — e-Patrimônio',
        loadComponent: () =>
          import('./features/auth/errors/forbidden.component').then((m) => m.ForbiddenComponent),
      },
      {
        path: '404',
        title: 'Página Não Encontrada — e-Patrimônio',
        loadComponent: () =>
          import('./features/auth/errors/not-found.component').then((m) => m.NotFoundComponent),
      },
    ],
  },
  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        title: 'Dashboard — e-Patrimônio',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'minha-conta',
        title: 'Meu Cadastro — e-Patrimônio',
        loadComponent: () =>
          import('./features/auth/my-account/my-account.component').then(
            (m) => m.MyAccountComponent,
          ),
        data: { initialTab: 'profile' },
      },
      {
        path: 'minha-conta/senha',
        title: 'Alterar Senha — e-Patrimônio',
        loadComponent: () =>
          import('./features/auth/my-account/my-account.component').then(
            (m) => m.MyAccountComponent,
          ),
        data: { initialTab: 'password' },
      },
      {
        path: 'patrimonio/bens',
        canActivate: [permissionGuard],
        title: 'Bens Patrimoniais — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Bens Patrimoniais', phase: 'Fase 5', permission: 'patrimonio:READ' },
      },
      {
        path: 'patrimonio/transferencias',
        canActivate: [permissionGuard],
        title: 'Transferências — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: {
          title: 'Transferências Patrimoniais',
          phase: 'Fase 5',
          permission: 'patrimonio:READ',
        },
      },
      {
        path: 'patrimonio/termos',
        canActivate: [permissionGuard],
        title: 'Termos de Responsabilidade — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: {
          title: 'Termos de Responsabilidade',
          phase: 'Fase 5',
          permission: 'patrimonio:READ',
        },
      },
      {
        path: 'patrimonio/depreciacao',
        canActivate: [permissionGuard],
        title: 'Depreciação Patrimonial — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: {
          title: 'Depreciação Patrimonial',
          phase: 'Fase 5',
          permission: 'patrimonio:READ',
        },
      },
      {
        path: 'patrimonio/baixas',
        canActivate: [permissionGuard],
        title: 'Baixas Patrimoniais — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Baixas Patrimoniais', phase: 'Fase 5', permission: 'patrimonio:READ' },
      },
      {
        path: 'inventario',
        canActivate: [permissionGuard],
        title: 'Inventário Anual — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: {
          title: 'Inventário Físico-Financeiro Anual',
          phase: 'Fase 6',
          permission: 'patrimonio:READ',
        },
      },
      {
        path: 'integracao-tce',
        canActivate: [permissionGuard],
        title: 'Prestação de Contas TCE — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: {
          title: 'Prestação de Contas (TCE / MCASP)',
          phase: 'Fase 7',
          permission: 'integracao_tce:READ',
        },
      },
      {
        path: 'relatorios',
        canActivate: [permissionGuard],
        title: 'Relatórios — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Central de Relatórios', phase: 'Fase 6', permission: 'patrimonio:READ' },
      },
      {
        path: 'organizacao/entes',
        canActivate: [permissionGuard],
        title: 'Entes — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Entes (Multi-UF)', phase: 'Fase 4', permission: 'patrimonio:READ' },
      },
      {
        path: 'organizacao/unidades-gestoras',
        canActivate: [permissionGuard],
        title: 'Unidades Gestoras — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Unidades Gestoras', phase: 'Fase 4', permission: 'patrimonio:READ' },
      },
      {
        path: 'organizacao/secretarias',
        canActivate: [permissionGuard],
        title: 'Secretarias — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Secretarias', phase: 'Fase 4', permission: 'catalogo:READ' },
      },
      {
        path: 'organizacao/setores',
        canActivate: [permissionGuard],
        title: 'Setores — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Setores', phase: 'Fase 4', permission: 'catalogo:READ' },
      },
      {
        path: 'organizacao/locais',
        canActivate: [permissionGuard],
        title: 'Locais & Mapa — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: {
          title: 'Locais & Georreferenciamento',
          phase: 'Fase 4',
          permission: 'catalogo:READ',
        },
      },
      {
        path: 'catalogo/grupos',
        canActivate: [permissionGuard],
        title: 'Grupos — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Grupos de Materiais', phase: 'Fase 4', permission: 'catalogo:READ' },
      },
      {
        path: 'catalogo/subgrupos',
        canActivate: [permissionGuard],
        title: 'Subgrupos — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Subgrupos de Materiais', phase: 'Fase 4', permission: 'catalogo:READ' },
      },
      {
        path: 'catalogo/materiais',
        canActivate: [permissionGuard],
        title: 'Materiais — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Materiais Patrimoniais', phase: 'Fase 4', permission: 'catalogo:READ' },
      },
      {
        path: 'catalogo/marcas',
        canActivate: [permissionGuard],
        title: 'Marcas — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Marcas', phase: 'Fase 4', permission: 'catalogo:READ' },
      },
      {
        path: 'catalogo/modelos',
        canActivate: [permissionGuard],
        title: 'Modelos — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Modelos', phase: 'Fase 4', permission: 'catalogo:READ' },
      },
      {
        path: 'catalogo/fornecedores',
        canActivate: [permissionGuard],
        title: 'Fornecedores — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Fornecedores', phase: 'Fase 4', permission: 'catalogo:READ' },
      },
      {
        path: 'identidade/usuarios',
        canActivate: [permissionGuard],
        title: 'Usuários — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Gestão de Usuários', phase: 'Fase 4', permission: 'accounts:READ' },
      },
      {
        path: 'identidade/roles',
        canActivate: [permissionGuard],
        title: 'Perfis (Roles) — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: { title: 'Perfis de Acesso (Roles)', phase: 'Fase 4', permission: 'roles:READ' },
      },
      {
        path: 'identidade/recursos',
        canActivate: [permissionGuard],
        title: 'Recursos & Permissões — e-Patrimônio',
        loadComponent: loadPlaceholder,
        data: {
          title: 'Recursos & Matriz de Permissões',
          phase: 'Fase 4',
          permission: 'recursos:READ',
        },
      },
    ],
  },
  { path: '**', redirectTo: 'erro/404' },
];
