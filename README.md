# e-Patrimônio — Front-End Web (Angular 22)

<p align="left">
  <img src="public/assets/images/brand-logos/brasao-mt.png" alt="Brasão do Governo do Estado de Mato Grosso" width="76" />
</p>

Aplicação **Single Page Application (SPA)** do sistema **e-Patrimônio** para gestão patrimonial pública municipal e estadual, aderente às normas **NBC TSP 07**, **MCASP / PCASP** e prestação de contas plugável a Tribunais de Contas (**APLIC / TCE-MT** e padrão **NACIONAL_MCASP**).

O Front-End preserva a agilidade e os fluxos produtivos do sistema legado sobre a base visual moderna do template **Xintra** (migrado de forma limpa, sem demos ou dependências obsoletas), personalizado com a **identidade institucional do Governo do Estado de Mato Grosso (MT)** e pronto para operação **Multi-UF**.

---

## Sumário

1. [Arquitetura e Fluxo de Integração](#arquitetura-e-fluxo-de-integração)
2. [Stack Tecnológica e Dependências](#stack-tecnológica-e-dependências)
3. [Padrões de Engenharia (Angular Moderno)](#padrões-de-engenharia-angular-moderno)
4. [Estrutura de Diretórios](#estrutura-de-diretórios)
5. [Identidade Visual Institucional (Governo de MT)](#identidade-visual-institucional-governo-de-mt)
6. [Segurança, Autenticação JWT, RBAC e Contratos da API](#segurança-autenticação-jwt-rbac-e-contratos-da-api)
7. [Pré-requisitos e Configuração (`.env`)](#pré-requisitos-e-configuração-env)
8. [Como Executar (Desenvolvimento e Docker)](#como-executar-desenvolvimento-e-docker)
9. [Testes Automatizados e Qualidade](#testes-automatizados-e-qualidade)
10. [Roadmap e Status das Fases](#roadmap-e-status-das-fases)

---

## Arquitetura e Fluxo de Integração

O Front-End segue uma arquitetura **Feature-Based** desacoplada, consumindo exclusivamente a API RESTful Nível 3 (**HAL/HATEOAS**) do Back-End **Spring Boot 4.x / Java 25** via proxy reverso (`/api/v1`).

```mermaid
flowchart LR
    User["Usuário (Navegador)"] --> SPA["e-Patrimônio SPA<br/>Angular 22 (Zoneless + Signals)"]

    subgraph Frontend["Camadas do Front-End"]
        SPA --> Layout["Shell Xintra MT<br/>MainLayout / AuthLayout"]
        SPA --> Features["Features Lazy-Loaded<br/>Auth, Dashboard, Patrimônio, Catálogo, TCE"]
        Features --> CoreHTTP["Core HTTP Pipeline<br/>jwtInterceptor -> refreshTokenInterceptor -> problemDetailInterceptor"]
    end

    CoreHTTP --> Proxy["Dev Proxy (proxy.conf.json)<br/>ou Nginx Alpine (Docker)"]
    Proxy --> API["Back-End e-Patrimônio API<br/>Spring Boot 4.x / Java 25 (:8080)"]

    subgraph BackendInfra["Infraestrutura Back-End"]
        API --> PG["PostgreSQL + PostGIS<br/>(SRID 4326)"]
        API --> Redis["Redis 7.4<br/>(Cache, Rate Limit, Blacklist)"]
        API --> Mongo["MongoDB 8.0<br/>(Auditoria)"]
        API --> Vault["HashiCorp Vault<br/>(Segredos)"]
    end
```

---

## Stack Tecnológica e Dependências

| Categoria | Tecnologia | Versão | Função no Projeto |
| :--- | :--- | :--- | :--- |
| **Framework SPA** | Angular (`@angular/core`, `@angular/cli`) | `22.3.x` | SPA moderna **Zoneless**, 100% Standalone Components, Signals e Lazy Loading. |
| **Linguagem** | TypeScript | `~6.0.2` | Tipagem estrita (`strict: true`, `strictInjectionParameters`, `strictInputAccessModifiers`). |
| **Runtime / Build** | Node.js / `@angular/build` (esbuild) | `v24.15.0+` | Compilação ultrarrápida, code splitting por feature e bundling otimizado. |
| **UI & Layout** | Bootstrap + `@ng-bootstrap/ng-bootstrap` + Xintra SCSS | `5.3.9` / `21.0.0` | Layout responsivo institucional, modais, offcanvas, dropdowns, abas e tooltips sem jQuery. |
| **Ícones** | RemixIcons, Bootstrap Icons, Tabler Icons, Feather | Assets locais | Conjunto enxuto migrado do Xintra sem fontes/demos supérfluas. |
| **Mapas / GIS (Vetorial)** | MapLibre GL JS (`maplibre-gl` + `pmtiles`) + **Martin (Docker OSM MT)** | `6.x` / `4.x` | Mapas vetoriais 100% gratuitos (WebGL / BSD-3-Clause) com clusterização nativa GeoJSON (`cluster: true`), base local OpenStreetMap do Estado de MT no Docker Compose e fallback gratuito OpenFreeMap (SRID 4326 / WGS 84). |
| **Gráficos** | ApexCharts (`apexcharts`) | `8.10.2` | Indicadores do Dashboard, curvas de depreciação (simulado × apurado) e inventário. |
| **Grafo de Vínculos** | Cytoscape.js (`cytoscape`) | `3.x` | Explorador visual interativo do Grafo de Vínculos (**Neo4j**) na paleta oficial MT para auditoria CGE. |
| **Diálogos** | SweetAlert2 (`sweetalert2`) + Toasts próprios | `11.26.42` | Confirmações de operações críticas (baixa, encerramento de inventário/termo, recusa) e feedback RFC 9457. |
| **Reatividade HTTP** | RxJS | `~7.8.0` | Fluxos assíncronos HTTP, deduplicação concorrente de refresh token e debounce de pesquisas. |
| **Testes Unitários** | Vitest + jsdom (`@angular/build:unit-test`) | `5.x` / `31.x` | Execução rápida de testes de services, interceptors, guards, helpers HAL e componentes. |
| **Containerização** | Docker Multi-Stage + Nginx Alpine | Node `24.15.0-alpine` / Nginx Alpine | Build reproduzível, entrega estática com SPA fallback (`try_files`) e proxy `/api/`. |

---

## Padrões de Engenharia (Angular Moderno)

Este projeto adota rigorosamente as convenções do Angular moderno e diretrizes arquiteturais voltadas a segurança, tipagem forte e longevidade:

- **Sem downgrade de framework:** mantido sempre na linha **Angular 22.3+** (compatível com Node `>=24.15.0`). Bibliotecas antigas do template original (`@angular/fire`, wrappers legados de Leaflet/Editor, componentes de demo) foram eliminadas.
- **Zoneless + `OnPush`:** aplicação configurada sem `zone.js`, com `ChangeDetectionStrategy.OnPush` nos componentes e estado reativo via **Signals** (`signal`, `computed`, `effect`, `input()`, `output()`).
- **100% Standalone Components:** nenhum `NgModule` criado para telas, layouts ou diretivas.
- **Control Flow Nativo & Lazy Loading:** uso exclusivo de `@if`, `@for`, `@switch` e carregamento sob demanda (`loadComponent`) em todas as rotas de features.
- **Functional APIs:** `provideHttpClient(withInterceptors([...]))`, `CanActivateFn`, `provideAppInitializer(...)` e injeção via `inject()`.
- **Reactive Forms Tipados:** `NonNullableFormBuilder` espelhando as regras de Bean Validation do Back-End.
- **Regras de Domínio Críticas:**
  - Nunca enviar `usuarioId` manualmente em payloads autenticados (autoria extraída do JWT pelo Back-End).
  - Nunca oferecer exclusão física (`DELETE`) para bens patrimoniais tombados — utilizar exclusivamente o fluxo formal de **Baixa Patrimonial**.
  - Enviar sempre `version` em operações de atualização/exclusão para controle de concorrência otimista (`409 Conflict`).

---

## Estrutura de Diretórios

```text
e-patrimonio/
├── docker/
│   └── 40-epatrimonio-env.sh           # Geração em runtime de /usr/share/nginx/html/env.js no container Nginx
├── map-data/                           # Volume do serviço vetorial OpenStreetMap MT (Martin)
├── scripts/
│   └── build-mt-vector-tiles.ps1       # Geração gratuita de mato-grosso.pmtiles (Planetiler + Geofabrik)
├── public/
│   ├── env.js                          # Configuração injetável em runtime (window.__EPATRIMONIO_CONFIG__)
│   └── assets/
│       ├── css/                        # Estilos compilados do Xintra + icons.css enxuto
│       ├── icon-fonts/                 # RemixIcons, Bootstrap Icons, Tabler Icons, Feather
│       ├── map/                        # mt-local-style.json + maplibre-gl-worker.js
│       └── images/
│           ├── brand-logos/brasao-mt.png
│           └── menu-bg-images/
├── src/
│   ├── environments/                   # environment.model.ts, environment.ts, environment.development.ts
│   ├── styles/
│   │   └── _theme-mt.scss              # Sobrescrita das CSS Custom Properties com paleta oficial MT
│   ├── styles.scss                     # Estilos globais, lockup do brasão e regras @media print
│   └── app/
│       ├── core/
│       │   ├── auth/                   # AuthService (Signals), TokenStorageService, authGuard, guestGuard, permissionGuard
│       │   ├── config/                 # InjectionToken API_URL
│       │   ├── http/                   # hal.model.ts, problem-detail.model.ts, jwtInterceptor, refreshTokenInterceptor, problemDetailInterceptor
│       │   └── services/               # LayoutStateService, MapStyleService, NavigationService, ToastService
│       ├── layout/                     # Shell Xintra Standalone: MainLayout, AuthenticationLayout, Header, Sidebar, Footer, Switcher, TapToTop
│       ├── shared/
│       │   ├── components/             # PageHeader, DataTable, LookupField/Modal, MapPicker, MapViewer (WebGL Clustering), PolygonMapEditor, AuthenticatedMedia, ImageUpload, PdfPreviewModal, StatusBadge, ProblemAlert, ToastContainer
│       │   ├── directives/             # HasPermissionDirective (*appHasPermission), UppercaseDirective, CpfCnpjMaskDirective
│       │   ├── pipes/                  # CpfPipe, CnpjPipe, BrlCurrencyPipe, YearMonthPipe
│       │   ├── services/               # ConfirmDialogService (SweetAlert2)
│       │   └── validators/             # Validadores BR (CPF, CNPJ, SRID 4326, Valor Residual, YYYY-MM)
│       ├── features/
│       │   ├── auth/                   # Login, Recuperação/Redefinição de Senha, Meu Cadastro / Avatar Silo S3 / Troca de Senha / Permissões, Erro 403 e 404
│       │   ├── dashboard/              # Painel gerencial com KPIs reais, ApexCharts e mapa agregado por Local
│       │   ├── identidade/             # Usuários, Perfis (Roles), Recursos e Matriz de Permissões
│       │   ├── organizacao/            # Entes (Multi-UF + Importação SICONFI/IBGE), Unidades Gestoras, Secretarias (com Sigla), Setores e Locais com MapPicker arrastável
│       │   ├── catalogo/               # Grupos, Subgrupos, Materiais, Marcas, Modelos e Fornecedores
│       │   ├── patrimonio/             # Bens (ficha em 7 abas com Foto Silo S3, Anexos/Dossiê PDF, Transferências, Termos, Depreciação + Reavaliação/Impairment, Baixas), Fechamento em Lote + Tabela PCASP e Hub Ciclo de Vida
│       │   ├── imoveis/                # Patrimônio Imobiliário (Matrícula/CAR/SIGEF, editor GeoJSON MultiPolygon no MapLibre GL JS e detecção de sobreposição PostGIS)
│       │   ├── inventario/             # Campanhas anuais paginadas, conferência rápida por tombamento/código de barras, divergências e Ata assistida por IA
│       │   ├── relatorios/             # Central de Relatórios integrada ao JasperReports 7.x do Back-End (PDF inline + XLSX via Blob autenticado)
│       │   ├── inteligencia/           # Radar de Anomalias CGE, Explorador de Grafo Neo4j (Cytoscape.js) e Copiloto IA (Human-in-the-Loop)
│       │   └── integracao-tce/         # Prestação de Contas TCE (NACIONAL_MCASP / APLIC TCE-MT, críticas, histórico paginado de remessas, download, protocolo e Tabela De-Para)
│       ├── app.config.ts               # Providers globais (Router, HttpClient + Interceptors, AppInitializer, LOCALE_ID pt-BR)
│       └── app.routes.ts               # Rotas protegidas com authGuard + permissionGuard e Lazy Loading
├── .env / .env.example                 # Variáveis de ambiente locais e para Docker Compose
├── proxy.conf.json                     # Proxy local /api e /tiles -> localhost:8080 / localhost:3000
├── Dockerfile                          # Build multi-stage Node 24.15 Alpine -> Nginx Alpine com runtime env.js
├── docker-compose.yml                  # Orquestração Front-End (tiles-mt + frontend; Back-End externo via API_UPSTREAM)
└── nginx.conf                          # SPA fallback + proxy reverso /api/ e /tiles/
```

---

## Identidade Visual Institucional (Governo de MT)

A paleta padrão roxa/neon do template Xintra foi integralmente substituída em [`src/styles/_theme-mt.scss`](src/styles/_theme-mt.scss) por **CSS Custom Properties** baseadas no manual de identidade do Governo do Estado de Mato Grosso, com contraste mínimo **WCAG 2.1 AA** e preparação para personalização por `Ente` (Multi-UF):

| Papel Visual | Cor Institucional | Hex | Variável CSS |
| :--- | :--- | :--- | :--- |
| **Primária** | Azul Institucional MT | `#1B3281` | `--primary-rgb: 27, 50, 129` |
| **Secundária / Sucesso** | Verde Mato Grosso | `#008B47` | `--secondary-rgb: 0, 139, 71` / `--success-rgb: 0, 139, 71` |
| **Destaque / Alerta** | Amarelo / Dourado MT | `#F2C200` | `--warning-rgb: 242, 194, 0` *(sempre com texto `#231F20`)* |
| **Texto Principal** | Grafite Institucional | `#231F20` | `--default-text-color: #231f20` |
| **Superfícies** | Branco / Cinza Claro | `#FFFFFF` / `#F4F6FA` | `--body-bg-rgb: 244, 246, 250` |
| **Erro / Crítico** | Vermelho Semântico | `#C62828` | `--danger-rgb: 198, 40, 40` |

O **Brasão Oficial de Mato Grosso** ([`public/assets/images/brand-logos/brasao-mt.png`](public/assets/images/brand-logos/brasao-mt.png)) é exibido na barra lateral, cabeçalho responsivo, tela de login, favicon e cabeçalhos de impressão.

---

## Segurança, Autenticação JWT, RBAC e Contratos da API

### 1. Fluxo de Autenticação e Rotação de Refresh Token
- **Login (`POST /api/v1/auth/login`):** recebe CPF (máscara visual `000.000.000-00` convertida para 11 dígitos) e senha; persiste `accessToken` (JWT 15 min) e `refreshToken` (7 dias, uso único) via `TokenStorageService`.
- **Inicialização (`provideAppInitializer`):** ao recarregar a página, restaura a sessão, renova o `accessToken` expirado automaticamente se houver `refreshToken` válido e carrega perfil (`GET /api/v1/accounts/{id}`) + matriz de permissões (`GET /api/v1/accounts/{id}/permissoes`).
- **Renovação Concorrente (`refreshTokenInterceptor`):** ao interceptar `401 Unauthorized`, deduplica requisições simultâneas por meio de um fluxo compartilhado (`shareReplay(1)`), garantindo que o `refreshToken` de uso único nunca seja reutilizado em paralelo.
- **Logout (`POST /api/v1/auth/logout`):** revoga o refresh token no Back-End, limpa o estado local em Signals e redireciona para `/auth/login`.

### 2. Controle de Acesso Granular (RBAC)
O controle de rotas (`permissionGuard`), visibilidade do menu (`NavigationService`) e botões de ação (`*appHasPermission`) reflete diretamente os recursos cadastrados no Back-End (`auth_recurso` + `auth_permissao`):

| Recurso (`auth_recurso.nome`) | Domínio Protegido | Operações Suportadas |
| :--- | :--- | :--- |
| `patrimonio` | Bens Patrimoniais, Transferências, Termos, Depreciação, Baixas, Inventário, Relatórios, Entes e Unidades Gestoras | `CREATE`/`inserir`, `READ`/`consultar`, `UPDATE`/`alterar`, `DELETE`/`excluir` |
| `catalogo` | Grupos, Subgrupos, Materiais, Marcas, Modelos, Fornecedores, Secretarias, Setores e Locais | `CREATE`, `READ`, `UPDATE`, `DELETE` |
| `integracao_tce` | Prestação de Contas (NACIONAL_MCASP / APLIC TCE-MT) | `CREATE`, `READ`, `UPDATE`, `DELETE` |
| `relatorios` | Emissão de Relatórios Oficiais (JasperReports 7.x: PDF/XLSX, Termos e Inventário Conclusivo) | `READ` (`consultar`) |
| `inteligencia` | Radar de Anomalias CGE, Explorador de Grafo Neo4j e Copiloto / Assistentes IA (Human-in-the-Loop) | `CREATE`, `READ` |
| `accounts` | Gestão de Usuários e Dados Cadastrais | `CREATE`, `READ`, `UPDATE`, `DELETE` |
| `roles` | Perfis de Acesso (Roles) | `CREATE`, `READ`, `UPDATE`, `DELETE` |
| `recursos` | Recursos Protegidos do Sistema | `CREATE`, `READ`, `UPDATE`, `DELETE` |
| `permissoes` | Matriz de Permissões por Usuário × Recurso | `CREATE`, `READ`, `UPDATE`, `DELETE` |

Exemplo de uso da diretiva em templates:
```html
<button *appHasPermission="'patrimonio:CREATE'" class="btn btn-primary">
  Novo Bem Patrimonial
</button>
```

### 3. HATEOAS (HAL) e Erros RFC 9457 (`ProblemDetail`)
- **HAL (`src/app/core/http/hal.model.ts`):** `extractHalList<T>(response)` abstrai `_embedded.<lista>` e `getHalHref(resource, rel)` navega em `_links`.
- **RFC 9457 (`src/app/core/http/problem-detail.interceptor.ts`):**
  - `401` → renovação automática única via `refreshTokenInterceptor`; se falhar, redireciona para `/auth/login` preservando `returnUrl`.
  - `403` → toast de aviso sem encerrar a sessão do usuário.
  - `404` → feedback amigável de registro não encontrado.
  - `409` → tratamento de `conflito-versao` (concorrência otimista) com ação para recarregar os dados mais recentes.
  - `422` → interpretação automática de `campos` (Bean Validation) e `criticas` (pré-validação TCE).
  - `429` → leitura do cabeçalho `Retry-After` com aviso e contagem regressiva no login.

---

## Pré-requisitos e Configuração (`.env`)

- **Node.js:** `v24.15.0` ou superior (ou `^22.22.3` / `>=26.0.0`, requisito oficial do Angular CLI 22)
- **npm:** `11.x`
- **Back-End e-Patrimônio:** em execução na porta `8080` (`http://localhost:8080/swagger-ui/index.html`)
- **Docker Desktop** *(opcional, para execução containerizada)*

Crie ou ajuste o arquivo `.env` a partir do modelo [`.env.example`](.env.example):

```env
APP_NAME=e-Patrimônio
INSTITUTIONAL_NAME=Governo do Estado de Mato Grosso
DEFAULT_UF=MT

FRONTEND_PORT=4200
API_URL=/api/v1
API_PROXY_TARGET=http://localhost:8080
```

> O arquivo `.env` está listado no `.gitignore` para evitar versionamento acidental de configurações locais.

---

## Como Executar (Desenvolvimento e Docker)

### Desenvolvimento Local

```bash
# 1. Instalar dependências
npm install

# 2. Subir o servidor de desenvolvimento com proxy automático (/api -> http://localhost:8080)
npm start
```

Acesse: **http://localhost:4200**

- **Credenciais iniciais de desenvolvimento (seed do Back-End):**
  - **CPF:** `00000000000` (`000.000.000-00`)
  - **Senha:** `password`

### Build de Produção

```bash
npm run build
```

Os artefatos otimizados são gerados em `dist/e-patrimonio/browser`.

### Execução com Docker Compose

```bash
docker compose up --build -d
```

- O `Dockerfile` executa o build multi-stage em `node:24.15.0-alpine` e publica os arquivos estáticos em `nginx:alpine`.
- Na subida do container Nginx, o script [`docker/40-epatrimonio-env.sh`](docker/40-epatrimonio-env.sh) gera `/usr/share/nginx/html/env.js` em runtime a partir das variáveis de ambiente (`API_URL`, `MAP_STYLE_URL`, `MAP_FALLBACK_STYLE_URL`, `MAP_LOCAL_CATALOG_URL`, `MAP_DEFAULT_LNG`, `MAP_DEFAULT_LAT`, `MAP_DEFAULT_ZOOM`), sem necessidade de rebuild da imagem ao alterar parâmetros.
- O `nginx.conf` realiza o fallback da SPA (`try_files $uri $uri/ /index.html`), encaminha `/tiles/` para o servidor vetorial local `tiles-mt:3000` e encaminha `/api/` para o Back-End externo configurado em `API_UPSTREAM` (padrão `http://host.docker.internal:8080` no Docker Desktop).
- A porta exposta no host é configurada por `FRONTEND_PORT` no `.env` (padrão: `4200`).
- **Mapas Vetoriais sem Poluição Visual:** o `MapViewerComponent` utiliza **clusterização nativa WebGL (GeoJSON `cluster: true`)** do MapLibre GL JS com soma agregada de bens por região e zoom progressivo ao clicar no cluster; no Dashboard, os bens são agrupados por **Local georreferenciado** (1 ponto por prédio/sala com totalizador e clique direto para `/patrimonio/bens?localId=<id>`).

---

## Testes Automatizados e Qualidade

O projeto utiliza **Vitest 5** com **jsdom** integrado ao builder oficial do Angular 22 (`@angular/build:unit-test`):

```bash
# Modo watch (desenvolvimento)
npm test

# Execução única (CI / validação)
npx ng test --watch=false
```

### Cobertura Atual (52 testes / 21 suítes passando)
- `src/app/app.spec.ts` — bootstrap da aplicação
- `src/app/core/services/layout-state.service.spec.ts` — tema institucional MT, alternância claro/escuro e reset
- `src/app/core/services/map-style.service.spec.ts` — detecção do servidor vetorial local MT (`Martin`), fallback OpenFreeMap e resolução absoluta de URLs para o Web Worker
- `src/app/core/http/hal.model.spec.ts` — extração HAL (`_embedded`/`_links`), `PagedModel` (`extractHalPage`) e parser RFC 9457 (`campos`, `409`, `429 Retry-After`, `X-Correlation-Id`)
- `src/app/core/auth/auth.service.spec.ts` — login com normalização de CPF, recuperação/redefinição de senha (`forgot-password`/`reset-password`), carregamento de perfil/permissões, deduplicação de refresh concorrente e logout
- `src/app/core/http/interceptors.spec.ts` — `jwtInterceptor`, `refreshTokenInterceptor` (retry `401` e preservação de sessão em `403`) e `problemDetailInterceptor`
- `src/app/core/auth/guards.spec.ts` — `authGuard` (`returnUrl`) e `permissionGuard` (redirecionamento `/erro/403`)
- `src/app/shared/validators/br.validators.spec.ts` — validadores (`CPF`, `CNPJ`, coordenadas `SRID 4326`, `valorResidual < valorAquisicao`, `YYYY-MM`) e pipes BR
- `src/app/shared/components/data-table/data-table.component.spec.ts` — busca, filtragem RBAC de ações e renderização
- `src/app/shared/components/lookup/lookup-field.component.spec.ts` — `ControlValueAccessor`, exibição código+descrição e limpeza
- `src/app/shared/components/problem-alert/problem-alert.component.spec.ts` — exibição de `campos` RFC 9457 e ação de recarregar em `409`
- `src/app/features/identidade/identidade.service.spec.ts` — normalização de CPF, controle de `version` em exclusão de roles e permissões
- `src/app/features/organizacao/organizacao.service.spec.ts` — normalização de CNPJ/UF em Entes, `PATCH /coordenada` em Locais e cascata hierárquica (`UG → Secretaria com sigla → Setor → Local`)
- `src/app/features/catalogo/catalogo.service.spec.ts` — normalização de CNPJ em Fornecedores e extração HAL de Catálogos
- `src/app/features/patrimonio/patrimonio.service.spec.ts` — cadastro/edição de bens sem `usuarioId`, upload `FormData` (Silo S3), dossiê PDF, aceite/recusa de transferência com `version`, depreciação, reavaliação/impairment, fechamento em lote e baixa patrimonial
- `src/app/features/imoveis/imovel.service.spec.ts` — cadastro de bens imóveis, atualização de geometria `MultiPolygon`, sobreposições espaciais via HAL e normalização de GeoJSON
- `src/app/features/inventario/inventario.service.spec.ts` — criação de campanha, histórico recente, `iniciar` e `encerrar` com `version`
- `src/app/features/relatorios/csv-export.util.spec.ts` — exportação CSV UTF-8 com BOM, delimitador `;` e escape de aspas para Excel PT-BR
- `src/app/features/relatorios/relatorio.service.spec.ts` — emissão de relatórios JasperReports 7.x (`/api/v1/relatorios/**`) via `Blob` (PDF/XLSX), `Content-Disposition` e decodificação de `ProblemDetail` em erros `Blob`
- `src/app/features/integracao-tce/integracao-tce.service.spec.ts` — listagem dinâmica de layouts TCE via HAL, histórico paginado (`PagedModel`), manutenção da Tabela De-Para com `version`, registro de protocolo, extração de nome do arquivo binário e mapeamento de links HATEOAS de correção
- `src/app/features/inteligencia/inteligencia.service.spec.ts` — detecção dinâmica de capacidades IA/Neo4j com degradação graciosa, Radar CGE, subgrafo Neo4j, classificação PCASP, extração de NF (`FormData`) e minutas assistidas por IA

---

## Roadmap e Status das Fases

| Fase | Escopo | Status |
| :--- | :--- | :--- |
| **Fase 0** | Diagnóstico do ambiente, validação OpenAPI (`58` endpoints / `96` schemas) e referências | Concluída |
| **Fase 1** | Bootstrap Angular 22.3+, Shell Xintra Standalone + Signals, paleta Governo MT e Brasão oficial | Concluída |
| **Fase 2** | Core HTTP (HAL + RFC 9457), Autenticação JWT/Refresh, RBAC (`Guards` + `*appHasPermission`), Login real, Meu Cadastro/Senha, páginas 403/404 e `.env` | Concluída |
| **Fase 3** | Design System compartilhado (`PageHeader`, `DataTable`, `LookupField`/`LookupModal`, `MapPicker`/`MapViewer` vetorial **MapLibre GL JS**, serviço vetorial **OpenStreetMap MT** no Docker Compose, máscaras/pipes/validadores BR) | Concluída |
| **Fase 4** | Cadastros Base: Identidade & Matriz de Permissões, Organização Pública (Multi-UF + Mapa em Locais) e Catálogos Auxiliares | Concluída |
| **Fase 5** | Núcleo de Patrimônio: Bens (Ficha em 7 abas com Foto Silo S3 e Anexos/Dossiê PDF), Transferências (Mapa + Aceite/Recusa), Termos, Depreciação (ApexCharts + Reavaliação/Impairment + Fechamento Mensal em Lote + Tabela PCASP), Baixa Patrimonial, **Bens Imóveis** (`MultiPolygon` GeoJSON + Sobreposições PostGIS) e Avatar do Usuário (Silo S3) | Concluída |
| **Fase 6** | Inventário Físico-Financeiro Anual, Dashboard Gerencial com dados reais e Central de Relatórios integrada ao **JasperReports 7.x** do Back-End (PDF inline + XLSX + atalhos diretos em Bens, Transferências e Inventário) | Concluída |
| **Fase 7** | Prestação de Contas TCE (`NACIONAL_MCASP` + `APLIC TCE-MT`: pré-validação, histórico paginado de remessas, download XML/ZIP, protocolo e manutenção da **Tabela De-Para TCE**) | Concluída |
| **Fase 8** | Clusterização WebGL de mapas + agregação por Local no Dashboard, paginação server-side (`PagedModel`) em Bens/Imóveis/Usuários/Inventários/Remessas, recuperação de senha (`forgot/reset-password`), `X-Correlation-Id`, injeção de `env.js` em runtime no Docker e validação final | Concluída |
| **Fase 9** | **Inteligência Patrimonial (Radar CGE, Grafo Neo4j com Cytoscape.js e Copiloto IA Human-in-the-Loop)**, assistentes embutidos (PCASP, NF PDF, Parecer de Baixa, Ata de Inventário), `MapPicker` arrastável com confirmação explícita, importação de Entes SICONFI/IBGE, edição de Entes/UGs e `sigla` em Secretarias | Concluída |
