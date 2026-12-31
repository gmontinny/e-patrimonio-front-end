import { Injectable, computed, inject, signal } from '@angular/core';
import { AuthService } from '../auth/auth.service';

export interface NavItem {
  readonly id: string;
  readonly title: string;
  readonly type: 'category' | 'link' | 'sub';
  readonly icon?: string;
  readonly path?: string;
  readonly recurso?: string;
  readonly children?: readonly NavItem[];
}

export interface SearchableNavItem {
  readonly title: string;
  readonly group: string;
  readonly path: string;
  readonly icon: string;
}

const INSTITUTIONAL_MENU: readonly NavItem[] = [
  { id: 'cat-principal', title: 'Principal', type: 'category' },
  {
    id: 'dashboard',
    title: 'Dashboard',
    type: 'link',
    icon: 'ri-dashboard-3-line',
    path: '/dashboard',
  },

  { id: 'cat-patrimonio', title: 'Gestão Patrimonial', type: 'category' },
  {
    id: 'bens',
    title: 'Bens Patrimoniais',
    type: 'link',
    icon: 'ri-archive-2-line',
    path: '/patrimonio/bens',
    recurso: 'patrimonio',
  },
  {
    id: 'imoveis',
    title: 'Bens Imóveis (GIS)',
    type: 'link',
    icon: 'ri-building-4-line',
    path: '/patrimonio/imoveis',
    recurso: 'patrimonio',
  },
  {
    id: 'movimentacoes',
    title: 'Ciclo de Vida',
    type: 'sub',
    icon: 'ri-exchange-line',
    children: [
      {
        id: 'transferencias',
        title: 'Transferências',
        type: 'link',
        path: '/patrimonio/transferencias',
        recurso: 'patrimonio',
      },
      {
        id: 'termos',
        title: 'Termos de Responsabilidade',
        type: 'link',
        path: '/patrimonio/termos',
        recurso: 'patrimonio',
      },
      {
        id: 'depreciacao',
        title: 'Depreciação Individual',
        type: 'link',
        path: '/patrimonio/depreciacao',
        recurso: 'patrimonio',
      },
      {
        id: 'depreciacao-lote',
        title: 'Fechamento em Lote',
        type: 'link',
        path: '/patrimonio/depreciacao-lote',
        recurso: 'patrimonio',
      },
      {
        id: 'baixas',
        title: 'Baixas Patrimoniais',
        type: 'link',
        path: '/patrimonio/baixas',
        recurso: 'patrimonio',
      },
    ],
  },
  {
    id: 'inventario',
    title: 'Inventário Anual',
    type: 'link',
    icon: 'ri-clipboard-line',
    path: '/inventario',
    recurso: 'patrimonio',
  },

  { id: 'cat-controle', title: 'Controle & Relatórios', type: 'category' },
  {
    id: 'integracao-tce',
    title: 'Prestação de Contas (TCE)',
    type: 'link',
    icon: 'ri-government-line',
    path: '/integracao-tce',
    recurso: 'integracao_tce',
  },
  {
    id: 'relatorios',
    title: 'Central de Relatórios',
    type: 'link',
    icon: 'ri-file-chart-line',
    path: '/relatorios',
    recurso: 'relatorios',
  },
  {
    id: 'inteligencia',
    title: 'Inteligência & IA',
    type: 'sub',
    icon: 'ri-sparkling-2-line',
    children: [
      {
        id: 'radar-cge',
        title: 'Radar de Anomalias CGE',
        type: 'link',
        path: '/inteligencia/radar',
        recurso: 'inteligencia',
      },
      {
        id: 'grafo-neo4j',
        title: 'Grafo de Vínculos (Neo4j)',
        type: 'link',
        path: '/inteligencia/grafo',
        recurso: 'inteligencia',
      },
    ],
  },

  { id: 'cat-cadastros', title: 'Cadastros Base', type: 'category' },
  {
    id: 'organizacao',
    title: 'Organização Pública',
    type: 'sub',
    icon: 'ri-building-2-line',
    children: [
      { id: 'entes', title: 'Entes (Multi-UF)', type: 'link', path: '/organizacao/entes', recurso: 'patrimonio' },
      {
        id: 'unidades-gestoras',
        title: 'Unidades Gestoras',
        type: 'link',
        path: '/organizacao/unidades-gestoras',
        recurso: 'patrimonio',
      },
      {
        id: 'secretarias',
        title: 'Secretarias',
        type: 'link',
        path: '/organizacao/secretarias',
        recurso: 'catalogo',
      },
      { id: 'setores', title: 'Setores', type: 'link', path: '/organizacao/setores', recurso: 'catalogo' },
      { id: 'locais', title: 'Locais & Mapa', type: 'link', path: '/organizacao/locais', recurso: 'catalogo' },
    ],
  },
  {
    id: 'catalogo',
    title: 'Catálogos Auxiliares',
    type: 'sub',
    icon: 'ri-book-open-line',
    children: [
      { id: 'grupos', title: 'Grupos', type: 'link', path: '/catalogo/grupos', recurso: 'catalogo' },
      { id: 'subgrupos', title: 'Subgrupos', type: 'link', path: '/catalogo/subgrupos', recurso: 'catalogo' },
      { id: 'materiais', title: 'Materiais', type: 'link', path: '/catalogo/materiais', recurso: 'catalogo' },
      { id: 'marcas', title: 'Marcas', type: 'link', path: '/catalogo/marcas', recurso: 'catalogo' },
      { id: 'modelos', title: 'Modelos', type: 'link', path: '/catalogo/modelos', recurso: 'catalogo' },
      {
        id: 'fornecedores',
        title: 'Fornecedores',
        type: 'link',
        path: '/catalogo/fornecedores',
        recurso: 'catalogo',
      },
    ],
  },

  { id: 'cat-admin', title: 'Administração', type: 'category' },
  {
    id: 'identidade',
    title: 'Identidade & Acesso',
    type: 'sub',
    icon: 'ri-shield-user-line',
    children: [
      { id: 'usuarios', title: 'Usuários', type: 'link', path: '/identidade/usuarios', recurso: 'accounts' },
      { id: 'roles', title: 'Perfis (Roles)', type: 'link', path: '/identidade/roles', recurso: 'roles' },
      {
        id: 'recursos',
        title: 'Recursos & Permissões',
        type: 'link',
        path: '/identidade/recursos',
        recurso: 'recursos',
      },
    ],
  },
];

@Injectable({
  providedIn: 'root',
})
export class NavigationService {
  private readonly authService = inject(AuthService);
  private readonly rawMenuItems = signal<readonly NavItem[]>(INSTITUTIONAL_MENU);

  /**
   * Menu filtrado dinamicamente pelas permissões do usuário autenticado,
   * removendo grupos vazios e categorias sem itens visíveis.
   */
  readonly menuItems = computed<readonly NavItem[]>(() => {
    this.authService.isAuthenticated();
    this.authService.permissions();
    this.authService.permissionsLoaded();

    const filtered: NavItem[] = [];

    for (const item of this.rawMenuItems()) {
      if (item.type === 'category') {
        filtered.push(item);
        continue;
      }

      if (item.type === 'link') {
        if (!item.recurso || this.authService.hasPermission(item.recurso, 'READ')) {
          filtered.push(item);
        }
        continue;
      }

      if (item.type === 'sub' && item.children) {
        const visibleChildren = item.children.filter(
          (child) => !child.recurso || this.authService.hasPermission(child.recurso, 'READ'),
        );
        if (visibleChildren.length > 0) {
          filtered.push({ ...item, children: visibleChildren });
        }
      }
    }

    // Remove categorias vazias (sem nenhum item subsequente antes da próxima categoria)
    return filtered.filter((item, index, arr) => {
      if (item.type !== 'category') {
        return true;
      }
      const next = arr[index + 1];
      return Boolean(next && next.type !== 'category');
    });
  });

  readonly searchableItems = computed<readonly SearchableNavItem[]>(() => {
    const result: SearchableNavItem[] = [];
    for (const item of this.menuItems()) {
      if (item.type === 'link' && item.path) {
        result.push({
          title: item.title,
          group: 'Principal',
          path: item.path,
          icon: item.icon ?? 'ri-arrow-right-s-line',
        });
      }
      if (item.type === 'sub' && item.children) {
        for (const child of item.children) {
          if (child.path) {
            result.push({
              title: child.title,
              group: item.title,
              path: child.path,
              icon: item.icon ?? 'ri-arrow-right-s-line',
            });
          }
        }
      }
    }
    return result;
  });
}
