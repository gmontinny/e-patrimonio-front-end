import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guard';
import { permissionGuard } from './core/auth/permission.guard';
import { AuthenticationLayoutComponent } from './layout/authentication-layout/authentication-layout.component';
import { MainLayoutComponent } from './layout/main-layout/main-layout.component';

const loadCatalogoSimples = () =>
  import('./features/catalogo/simples/catalogo-simples.component').then(
    (m) => m.CatalogoSimplesComponent,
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
      {
        path: 'esqueci-senha',
        canActivate: [guestGuard],
        title: 'Recuperar Senha — e-Patrimônio',
        loadComponent: () =>
          import('./features/auth/forgot-password/forgot-password.component').then(
            (m) => m.ForgotPasswordComponent,
          ),
        data: { initialMode: 'request' },
      },
      {
        path: 'redefinir-senha',
        canActivate: [guestGuard],
        title: 'Redefinir Senha — e-Patrimônio',
        loadComponent: () =>
          import('./features/auth/forgot-password/forgot-password.component').then(
            (m) => m.ForgotPasswordComponent,
          ),
        data: { initialMode: 'reset' },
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

      // ---- Fase 5: Núcleo de Patrimônio ----
      {
        path: 'patrimonio/bens',
        canActivate: [permissionGuard],
        title: 'Bens Patrimoniais — e-Patrimônio',
        loadComponent: () =>
          import('./features/patrimonio/bens/bens-list.component').then((m) => m.BensListComponent),
        data: { permission: 'patrimonio:READ' },
      },
      {
        path: 'patrimonio/bens/:id',
        canActivate: [permissionGuard],
        title: 'Ficha do Bem — e-Patrimônio',
        loadComponent: () =>
          import('./features/patrimonio/bens/bem-detalhe.component').then(
            (m) => m.BemDetalheComponent,
          ),
        data: { permission: 'patrimonio:READ' },
      },
      {
        path: 'patrimonio/imoveis',
        canActivate: [permissionGuard],
        title: 'Bens Imóveis — e-Patrimônio',
        loadComponent: () =>
          import('./features/imoveis/imoveis.component').then((m) => m.ImoveisComponent),
        data: { permission: 'patrimonio:READ' },
      },
      {
        path: 'patrimonio/depreciacao-lote',
        canActivate: [permissionGuard],
        title: 'Fechamento de Depreciação em Lote — e-Patrimônio',
        loadComponent: () =>
          import('./features/patrimonio/depreciacao-lote/depreciacao-lote.component').then(
            (m) => m.DepreciacaoLoteComponent,
          ),
        data: { permission: 'patrimonio:READ' },
      },
      {
        path: 'patrimonio/transferencias',
        canActivate: [permissionGuard],
        title: 'Transferências — e-Patrimônio',
        loadComponent: () =>
          import('./features/patrimonio/ciclo-vida/ciclo-vida-hub.component').then(
            (m) => m.CicloVidaHubComponent,
          ),
        data: {
          title: 'Transferências Patrimoniais',
          subtitle: 'Selecione um bem para movimentar entre locais, acompanhar rota no mapa e registrar aceite/recusa',
          targetTab: 'transferencias',
          actionLabel: 'Gerenciar Transferências',
          permission: 'patrimonio:READ',
        },
      },
      {
        path: 'patrimonio/termos',
        canActivate: [permissionGuard],
        title: 'Termos de Responsabilidade — e-Patrimônio',
        loadComponent: () =>
          import('./features/patrimonio/ciclo-vida/ciclo-vida-hub.component').then(
            (m) => m.CicloVidaHubComponent,
          ),
        data: {
          title: 'Termos de Responsabilidade',
          subtitle: 'Selecione um bem para emitir, encerrar ou imprimir o Termo de Guarda e Responsabilidade',
          targetTab: 'termos',
          actionLabel: 'Gerenciar Termos',
          permission: 'patrimonio:READ',
        },
      },
      {
        path: 'patrimonio/depreciacao',
        canActivate: [permissionGuard],
        title: 'Depreciação Patrimonial — e-Patrimônio',
        loadComponent: () =>
          import('./features/patrimonio/ciclo-vida/ciclo-vida-hub.component').then(
            (m) => m.CicloVidaHubComponent,
          ),
        data: {
          title: 'Depreciação Patrimonial (NBC TSP 07)',
          subtitle: 'Selecione um bem para configurar parâmetros, visualizar curva simulada × apurada e lançar competências',
          targetTab: 'depreciacao',
          actionLabel: 'Gerenciar Depreciação',
          permission: 'patrimonio:READ',
        },
      },
      {
        path: 'patrimonio/baixas',
        canActivate: [permissionGuard],
        title: 'Baixas Patrimoniais — e-Patrimônio',
        loadComponent: () =>
          import('./features/patrimonio/ciclo-vida/ciclo-vida-hub.component').then(
            (m) => m.CicloVidaHubComponent,
          ),
        data: {
          title: 'Baixas Patrimoniais',
          subtitle: 'Selecione um bem para consultar ou formalizar a baixa patrimonial com processo e laudo',
          targetTab: 'baixa',
          actionLabel: 'Gerenciar Baixa',
          permission: 'patrimonio:READ',
        },
      },

      // ---- Fase 6 e 7: Inventário, Relatórios e TCE ----
      {
        path: 'inventario',
        canActivate: [permissionGuard],
        title: 'Inventário Anual — e-Patrimônio',
        loadComponent: () =>
          import('./features/inventario/inventario.component').then((m) => m.InventarioComponent),
        data: { permission: 'patrimonio:READ' },
      },
      {
        path: 'integracao-tce',
        canActivate: [permissionGuard],
        title: 'Prestação de Contas TCE — e-Patrimônio',
        loadComponent: () =>
          import('./features/integracao-tce/integracao-tce.component').then(
            (m) => m.IntegracaoTceComponent,
          ),
        data: { permission: 'integracao_tce:READ' },
      },
      {
        path: 'relatorios',
        canActivate: [permissionGuard],
        title: 'Relatórios — e-Patrimônio',
        loadComponent: () =>
          import('./features/relatorios/relatorios.component').then((m) => m.RelatoriosComponent),
        data: { permission: 'relatorios:READ' },
      },

      // ---- Fase 9: Inteligência Patrimonial (Radar CGE, Grafo Neo4j & IA) ----
      {
        path: 'inteligencia/radar',
        canActivate: [permissionGuard],
        title: 'Radar de Anomalias CGE — e-Patrimônio',
        loadComponent: () =>
          import('./features/inteligencia/radar-cge/radar-cge.component').then(
            (m) => m.RadarCgeComponent,
          ),
        data: { permission: 'inteligencia:READ' },
      },
      {
        path: 'inteligencia/grafo',
        canActivate: [permissionGuard],
        title: 'Grafo de Vínculos Neo4j — e-Patrimônio',
        loadComponent: () =>
          import('./features/inteligencia/grafo-neo4j/grafo-neo4j.component').then(
            (m) => m.GrafoNeo4jComponent,
          ),
        data: { permission: 'inteligencia:READ' },
      },

      // ---- Fase 4: Organização Pública (Multi-UF) ----
      {
        path: 'organizacao/entes',
        canActivate: [permissionGuard],
        title: 'Entes — e-Patrimônio',
        loadComponent: () =>
          import('./features/organizacao/entes/entes.component').then((m) => m.EntesComponent),
        data: { permission: 'patrimonio:READ' },
      },
      {
        path: 'organizacao/unidades-gestoras',
        canActivate: [permissionGuard],
        title: 'Unidades Gestoras — e-Patrimônio',
        loadComponent: () =>
          import('./features/organizacao/unidades-gestoras/unidades-gestoras.component').then(
            (m) => m.UnidadesGestorasComponent,
          ),
        data: { permission: 'patrimonio:READ' },
      },
      {
        path: 'organizacao/secretarias',
        canActivate: [permissionGuard],
        title: 'Secretarias — e-Patrimônio',
        loadComponent: () =>
          import('./features/organizacao/secretarias/secretarias.component').then(
            (m) => m.SecretariasComponent,
          ),
        data: { permission: 'catalogo:READ' },
      },
      {
        path: 'organizacao/setores',
        canActivate: [permissionGuard],
        title: 'Setores — e-Patrimônio',
        loadComponent: () =>
          import('./features/organizacao/setores/setores.component').then(
            (m) => m.SetoresComponent,
          ),
        data: { permission: 'catalogo:READ' },
      },
      {
        path: 'organizacao/locais',
        canActivate: [permissionGuard],
        title: 'Locais & Mapa — e-Patrimônio',
        loadComponent: () =>
          import('./features/organizacao/locais/locais.component').then((m) => m.LocaisComponent),
        data: { permission: 'catalogo:READ' },
      },

      // ---- Fase 4: Catálogos Auxiliares ----
      {
        path: 'catalogo/grupos',
        canActivate: [permissionGuard],
        title: 'Grupos — e-Patrimônio',
        loadComponent: loadCatalogoSimples,
        data: {
          endpoint: 'grupos',
          title: 'Grupos de Materiais',
          singular: 'Grupo',
          subtitle: 'Macrogrupos de classificação de materiais patrimoniais (ex.: Informática, Mobiliário)',
          permission: 'catalogo:READ',
        },
      },
      {
        path: 'catalogo/subgrupos',
        canActivate: [permissionGuard],
        title: 'Subgrupos — e-Patrimônio',
        loadComponent: loadCatalogoSimples,
        data: {
          endpoint: 'subgrupos',
          title: 'Subgrupos de Materiais',
          singular: 'Subgrupo',
          subtitle: 'Subdivisões técnicas de classificação de materiais',
          permission: 'catalogo:READ',
        },
      },
      {
        path: 'catalogo/materiais',
        canActivate: [permissionGuard],
        title: 'Materiais — e-Patrimônio',
        loadComponent: () =>
          import('./features/catalogo/materiais/materiais.component').then(
            (m) => m.MateriaisComponent,
          ),
        data: { permission: 'catalogo:READ' },
      },
      {
        path: 'catalogo/marcas',
        canActivate: [permissionGuard],
        title: 'Marcas — e-Patrimônio',
        loadComponent: loadCatalogoSimples,
        data: {
          endpoint: 'marcas',
          title: 'Marcas',
          singular: 'Marca',
          subtitle: 'Fabricantes e marcas de bens patrimoniais',
          permission: 'catalogo:READ',
        },
      },
      {
        path: 'catalogo/modelos',
        canActivate: [permissionGuard],
        title: 'Modelos — e-Patrimônio',
        loadComponent: () =>
          import('./features/catalogo/modelos/modelos.component').then((m) => m.ModelosComponent),
        data: { permission: 'catalogo:READ' },
      },
      {
        path: 'catalogo/fornecedores',
        canActivate: [permissionGuard],
        title: 'Fornecedores — e-Patrimônio',
        loadComponent: () =>
          import('./features/catalogo/fornecedores/fornecedores.component').then(
            (m) => m.FornecedoresComponent,
          ),
        data: { permission: 'catalogo:READ' },
      },

      // ---- Fase 4: Identidade & RBAC ----
      {
        path: 'identidade/usuarios',
        canActivate: [permissionGuard],
        title: 'Usuários — e-Patrimônio',
        loadComponent: () =>
          import('./features/identidade/usuarios/usuarios.component').then(
            (m) => m.UsuariosComponent,
          ),
        data: { permission: 'accounts:READ' },
      },
      {
        path: 'identidade/roles',
        canActivate: [permissionGuard],
        title: 'Perfis (Roles) — e-Patrimônio',
        loadComponent: () =>
          import('./features/identidade/roles/roles.component').then((m) => m.RolesComponent),
        data: { permission: 'roles:READ' },
      },
      {
        path: 'identidade/recursos',
        canActivate: [permissionGuard],
        title: 'Recursos & Permissões — e-Patrimônio',
        loadComponent: () =>
          import('./features/identidade/recursos/recursos.component').then(
            (m) => m.RecursosComponent,
          ),
        data: { permission: 'recursos:READ' },
      },
    ],
  },
  { path: '**', redirectTo: 'erro/404' },
];
