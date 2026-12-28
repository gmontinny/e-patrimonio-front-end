import { Injectable, computed, signal } from '@angular/core';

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
    recurso: 'bem',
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
        recurso: 'transferencia',
      },
      {
        id: 'termos',
        title: 'Termos de Responsabilidade',
        type: 'link',
        path: '/patrimonio/termos',
        recurso: 'termo',
      },
      {
        id: 'depreciacao',
        title: 'Depreciação Patrimonial',
        type: 'link',
        path: '/patrimonio/depreciacao',
        recurso: 'depreciacao',
      },
      {
        id: 'baixas',
        title: 'Baixas Patrimoniais',
        type: 'link',
        path: '/patrimonio/baixas',
        recurso: 'baixa',
      },
    ],
  },
  {
    id: 'inventario',
    title: 'Inventário Anual',
    type: 'link',
    icon: 'ri-clipboard-line',
    path: '/inventario',
    recurso: 'inventario',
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
    recurso: 'relatorio',
  },

  { id: 'cat-cadastros', title: 'Cadastros Base', type: 'category' },
  {
    id: 'organizacao',
    title: 'Organização Pública',
    type: 'sub',
    icon: 'ri-building-2-line',
    children: [
      { id: 'entes', title: 'Entes (Multi-UF)', type: 'link', path: '/organizacao/entes', recurso: 'ente' },
      {
        id: 'unidades-gestoras',
        title: 'Unidades Gestoras',
        type: 'link',
        path: '/organizacao/unidades-gestoras',
        recurso: 'unidade_gestora',
      },
      {
        id: 'secretarias',
        title: 'Secretarias',
        type: 'link',
        path: '/organizacao/secretarias',
        recurso: 'secretaria',
      },
      { id: 'setores', title: 'Setores', type: 'link', path: '/organizacao/setores', recurso: 'setor' },
      { id: 'locais', title: 'Locais & Mapa', type: 'link', path: '/organizacao/locais', recurso: 'local' },
    ],
  },
  {
    id: 'catalogo',
    title: 'Catálogos Auxiliares',
    type: 'sub',
    icon: 'ri-book-open-line',
    children: [
      { id: 'grupos', title: 'Grupos', type: 'link', path: '/catalogo/grupos', recurso: 'grupo' },
      { id: 'subgrupos', title: 'Subgrupos', type: 'link', path: '/catalogo/subgrupos', recurso: 'subgrupo' },
      { id: 'materiais', title: 'Materiais', type: 'link', path: '/catalogo/materiais', recurso: 'material' },
      { id: 'marcas', title: 'Marcas', type: 'link', path: '/catalogo/marcas', recurso: 'marca' },
      { id: 'modelos', title: 'Modelos', type: 'link', path: '/catalogo/modelos', recurso: 'modelo' },
      {
        id: 'fornecedores',
        title: 'Fornecedores',
        type: 'link',
        path: '/catalogo/fornecedores',
        recurso: 'fornecedor',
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
      { id: 'usuarios', title: 'Usuários', type: 'link', path: '/identidade/usuarios', recurso: 'usuario' },
      { id: 'roles', title: 'Perfis (Roles)', type: 'link', path: '/identidade/roles', recurso: 'role' },
      {
        id: 'recursos',
        title: 'Recursos & Permissões',
        type: 'link',
        path: '/identidade/recursos',
        recurso: 'recurso',
      },
    ],
  },
];

@Injectable({
  providedIn: 'root',
})
export class NavigationService {
  readonly menuItems = signal<readonly NavItem[]>(INSTITUTIONAL_MENU);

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
