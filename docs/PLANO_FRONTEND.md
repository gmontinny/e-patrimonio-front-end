# Plano de Desenvolvimento Front-End — Sistema e-Patrimônio (Angular)

## 1. Contexto e Objetivo
Construir o **Front-End Web** do sistema **e-Patrimônio** na pasta `C:\projeto-angular\e-patrimonio`, integrando-se integralmente ao Back-End RESTful (Spring Boot 4.x / Java 25) localizado em `C:\projeto-spring\e-patrimonio\gmontinny`, preservando a **lógica de navegação, produtividade e telas do sistema legado** (`C:\projeto-eclipse\patrimonio`) sobre a **estrutura de layout do template Xintra** (`C:\projeto-angular\templates`), personalizado com a **paleta institucional do Governo do Estado de Mato Grosso (MT)** e atualizado para a **versão mais recente do Angular**.

- **Escopo:** Exclusivamente Front-End SPA (Angular moderno, responsivo, tipado, seguro, integrado ao Back-End HATEOAS/JWT/ProblemDetail e pronto para mapas vetoriais PostGIS/MapLibre GL JS com base OpenStreetMap de MT em Docker, depreciação, inventário e prestação de contas TCE).
- **Referências Obrigatórias para o Agente de IA:**
  - **Back-End (Contratos reais e Swagger):** `C:\projeto-spring\e-patrimonio\gmontinny` (Documentação arquitetural em `docs\PLANO_MIGRACAO.md` e Swagger em `/swagger-ui.html`).
  - **Layout e Fluxos do Sistema Legado:** `C:\projeto-eclipse\patrimonio\src\main\webapp\WEB-INF\jsp\` e `C:\projeto-eclipse\patrimonio\src\main\webapp\includes\navAdmin.jsp`.
  - **Template Visual de Referência:** `C:\projeto-angular\templates\Xintra-Starterkit` (base limpa) e `C:\projeto-angular\templates\Xintra` (referência de páginas, componentes, dashboards, tabelas e mapas).

---

## 2. Regras Inegociáveis para Agentes de IA (Guardrails)

1. **ANGULAR MAIS RECENTE & PROIBIÇÃO ABSOLUTA DE DOWNGRADE:**
   - O projeto DEVE ser criado com a **versão estável mais recente do Angular** (`@angular/cli@latest` / **Angular 22.x** ou superior vigente no npm no momento da criação).
   - **Nunca** fazer downgrade do Angular para a versão 18 do template `Xintra-Starterkit` (`package.json` original do template usa Angular 18.1.0).
   - **Nunca** realizar downgrade de versões de pacotes core sem **autorização explícita do programador responsável**. Caso alguma biblioteca legada do template (ex.: `@asymmetrik/ngx-leaflet`, `@angular/fire`, `ngx-editor`, wrappers antigos) seja incompatível com o Angular mais recente, **não fazer downgrade do Angular**: remover a lib desnecessária ou substituir por alternativa nativa/compatível (ex.: **MapLibre GL JS** direto em componente Standalone + Signals).
2. **Migração Limpa do Template Xintra (Sem Lixo de Demo):**
   - Portar do `Xintra-Starterkit` **apenas** o sistema visual (SCSS/CSS, ícones, fontes, imagens, `main-layout`, `authentication-layout`, `header`, `sidebar`, `footer`, `switcher` e componentes de UI realmente necessários).
   - **Remover obrigatoriamente:** `@angular/fire` / Firebase, `prismData`, componentes de demo (`crypto`, `e-commerce`, `crm`, `sales`, `hrm`) e dependências não utilizadas.
3. **Angular Moderno (Boas Práticas Obrigatórias):**
   - 100% **Standalone Components** (sem `NgModule` para novas telas).
   - Uso de **Signals** (`signal`, `computed`, `effect`, `input()`, `output()`) para estado reativo de UI e sessão.
   - Nova sintaxe de control flow (`@if`, `@for`, `@switch`, `@defer`) e **Lazy Loading** por feature nas rotas.
   - `HttpClient` com **Functional Interceptors** (`provideHttpClient(withInterceptors([...]))`) e **Functional Route Guards** (`CanActivateFn`).
   - **Reactive Forms** fortemente tipados (`FormGroup`, `FormControl`, `NonNullableFormBuilder`) espelhando todas as regras de Bean Validation do Back-End.
4. **Fidelidade aos Contratos do Back-End:**
   - Consumir payloads **HATEOAS (HAL)** (`_embedded`, `_links`), tratar erros **RFC 9457 (`ProblemDetail`)** e respeitar estritamente o controle de concorrência otimista (`version`).
   - **Nunca** enviar `usuarioId` manualmente em operações autenticadas (o Back-End extrai a autoria do JWT).
   - **Nunca** oferecer botão de exclusão física (`DELETE`) para bens patrimoniais tombados (usar apenas fluxo formal de **Baixa**).
5. **Segurança e Permissões:**
   - Menu, rotas e botões de ação (`Inserir`, `Consultar`, `Alterar`, `Excluir`) devem obedecer rigorosamente às permissões do usuário autenticado (`auth_recurso` + `auth_permissao`).
6. **Mapas Vetoriais 100% Gratuitos (MapLibre GL JS) + Base Vetorial OpenStreetMap de MT no Docker Compose:**
   - **Proibido** utilizar SDKs pagos, com billing ou proprietários (Google Maps, Mapbox GL proprietário com token) ou wrappers Angular legados.
   - Utilizar exclusivamente **MapLibre GL JS (`maplibre-gl`)** em componentes **Standalone + Signals** para renderização vetorial acelerada por GPU (WebGL), aderente a **SRID 4326 / WGS 84 (PostGIS)**.
   - Provisionar no **`docker-compose.yml`** um serviço dedicado de **tiles vetoriais OpenStreetMap do Estado de Mato Grosso** (ex.: **`ghcr.io/maplibre/martin`** servindo pacote `.pmtiles`/`.mbtiles` recortado gratuitamente do OpenStreetMap/Geofabrik para o bounding box de MT `[-61.64, -18.04, -50.22, -7.35]` via `scripts/build-mt-vector-tiles.ps1`, com `public/assets/map/mt-local-style.json` local e proxy reverso `/tiles/` no Nginx).
   - **Requisitos técnicos obrigatórios do estilo local (`mt-local-style.json` + MapLibre GL JS):**
     - Incluir `glyphs` (fontes PBF servidas localmente pelo Martin ou em `/assets/map/fonts/{fontstack}/{range}.pbf`) e camadas `symbol` para **nomes de cidades, bairros e ruas** (`place` e `transportation_name`), garantindo legibilidade operacional em campo.
     - Resolver URLs relativas de tiles (`/tiles/...`) para **URLs absolutas** (`${window.location.origin}/tiles/...`) antes de inicializar o `maplibregl.Map` (ou via `transformRequest`), evitando erro `Failed to construct 'URL'` no Web Worker do MapLibre GL JS.
   - Externalizar `MAP_STYLE_URL` / `localStyleUrl` / `fallbackStyleUrl`, centro padrão (`[-56.0979, -15.6014]` — Cuiabá/MT) e zoom inicial no **`.env`** / **`public/env.js`**, permitindo operação 100% local/intranet governamental e fallback automático gratuito para **OpenFreeMap** (`https://tiles.openfreemap.org/styles/liberty`) via verificação de `/tiles/catalog` caso o pacote vetorial local de MT ainda não tenha sido gerado.

---

## 3. Stack Tecnológica Alvo (Front-End)

| Tecnologia | Papel na Arquitetura |
| :--- | :--- |
| **Angular (Latest — v22+)** | Framework SPA principal (Standalone Components, Signals, Control Flow, Lazy Routes). |
| **TypeScript (Latest compatível)** | Tipagem estrita (`strict: true`) para DTOs, modelos HAL e formulários. |
| **Template Xintra (SCSS + Bootstrap 5)** | Identidade visual, layout `main-layout` / `authentication-layout`, sidebar, topbar, tema claro/escuro e ícones (`Bootstrap Icons` / `Remix Icons` / `Tabler Icons`). |
| **@ng-bootstrap/ng-bootstrap** *(ou Bootstrap 5 nativo compatível com Angular 22+)* | Modais (lookups/pesquisa), abas, dropdowns, paginação, offcanvas e tooltips. *(Validar versão compatível com Angular latest; não fazer downgrade do Angular.)* |
| **MapLibre GL JS (`maplibre-gl` + `pmtiles`)** | Mapas **vetoriais** 100% gratuitos (BSD-3-Clause / WebGL) em componente Standalone nativo (sem wrapper antigo) para georreferenciamento de `Locais`, `Bens Alocados` e trajetórias de `Transferências` (SRID 4326 / WGS 84). |
| **Servidor Vetorial OSM MT (`Martin` em Docker)** | Serviço no `docker-compose.yml` servindo tiles vetoriais OpenStreetMap do Estado de Mato Grosso (`.pmtiles`/`.mbtiles`, bbox MT `[-61.64, -18.04, -50.22, -7.35]`) com autonomia em intranet e fallback gratuito OpenFreeMap. |
| **ApexCharts (`apexcharts`)** | Gráficos do Dashboard (bens por secretaria/situação, curva de depreciação acumulada, progresso de inventário). |
| **Cytoscape.js (`cytoscape`)** *(ou ECharts Graph)* | Visualização interativa do **Grafo de Vínculos (Neo4j)** na tela de Inteligência CGE-MT (redes Fornecedor × Bem × Servidor × Baixa e ciclos de transferência), 100% open-source e compatível com Angular 22+. |
| **SweetAlert2 (`sweetalert2`) + Toasts Bootstrap** | Confirmações críticas (baixa, encerramento de inventário/termo, aceite/recusa de transferência) e feedback visual de sucesso/erro. |
| **RxJS** | Fluxos HTTP, controle de refresh token concorrente, debounce de buscas/filtros. |
| **Vitest / Karma-Jasmine** *(conforme padrão da CLI do Angular mais recente)* | Testes unitários de services, interceptors, guards, validadores e componentes críticos. |
| **Docker + Nginx Alpine** | Build multi-stage e entrega SPA com variáveis de ambiente externalizadas em runtime. |

---

## 4. Mapeamento: Layout Legado + Template Xintra + Contratos do Back-End

### 4.1 Padrão Visual (Xintra) × Produtividade do Legado (`C:\projeto-eclipse\patrimonio`)
O sistema legado utilizava uma interface corporativa direta e ágil. O novo Front-End deve manter essa **ergonomia familiar** dentro da estética moderna do **Xintra**:

| Aspecto no Legado (`C:\projeto-eclipse\patrimonio`) | Adaptação Moderna no Xintra (`e-patrimonio`) |
| :--- | :--- |
| `index/login.jsp` (CPF + Senha + Esqueceu Senha) | `authentication-layout` do Xintra com formulário CPF (com máscara `000.000.000-00` enviando valor compatível com o Back-End) + Senha + toggle mostrar senha + tratamento de `401` e `429`. |
| `includes/navAdmin.jsp` (Menu dinâmico por perfil/tabela + dropdown de usuário "Meu Cadastro" e "Logout") | `app-sidebar` + `app-header` do Xintra: menu lateral dinâmico organizado por domínio e filtrado pelas permissões do usuário; menu do usuário no header com avatar, nome, **Meu Cadastro**, **Alterar Senha** e **Logout**. |
| `patrimonio/cadastro.jsp` (Painel com barra de botões flutuantes: Grid, Salvar, Limpar, Imprimir, Cadastrar + alertas de sucesso/erro) | Header da página (`page-header-breadcrumb`) com barra de ações padronizada (**Listagem/Grid**, **Novo**, **Salvar**, **Limpar**, **Exportar/Imprimir**) + Banner/Toast RFC 9457. |
| `patrimonio/dados.jsp` (Seleção hierárquica `Secretaria → Setor → Local`, `Grupo → Subgrupo → Material`, `Marca → Modelo`, `Fornecedor` via código + botão de busca em modal) | Componente reutilizável **`app-lookup-select`** com busca digitável (autocomplete) + botão de lupa que abre **Modal de Pesquisa** paginado/filtrável, mantendo seleção em cascata (`Ente → UG → Secretaria → Setor → Local` e `Grupo → Subgrupo → Material`). |
| Botão **Gerar** no Nº Patrimônio (`btnGeraUUID`) + Serial em uppercase + Upload de foto/anexos | Input group com botão **Gerar Código/UUID**, transformação automática para uppercase no Serial, preview de imagem/anexos e componente de mapa para coordenadas. |
| Relatórios Jasper (`patrimonio_analitico`, `sintetico`, `simplificado`, `transferencia_*`, `baixa_*`) | Central de Relatórios integrada aos endpoints **JasperReports 7.x** do Back-End (`/api/v1/relatorios/**`) com preview de PDF autenticado (via `Blob` + modal/nova aba) e download em **PDF / XLSX** com layout institucional do Governo de MT (além de atalhos diretos nas fichas de Bem, Transferência, Termo de Responsabilidade e Inventário). |

### 4.2 Identidade Visual — Cores Institucionais do Governo do Estado de Mato Grosso (MT)
Substituir integralmente a paleta padrão roxa/índigo do template Xintra (`--primary-rgb: 92, 103, 247`) pelas **cores oficiais do Governo do Estado de Mato Grosso**, aplicando-as via arquivo dedicado de sobrescrita de variáveis CSS (`src/styles/_theme-mt.scss`) sobre o `:root` de `_variables.scss`:

| Papel Visual | Cor / Referência MT | Hexadecimal | Variável CSS no Xintra | Uso Recomendado |
| :--- | :--- | :--- | :--- | :--- |
| **Primária (Institucional)** | **Azul Institucional MT** *(Manual GCOM / Pantone 2758C)* | `#1B3281` | `--primary-rgb: 27, 50, 129` | Sidebar/Cabeçalho institucional, botões primários, links ativos, ícones de destaque, cabeçalho do Login. |
| **Secundária / Sucesso** | **Verde Mato Grosso** *(Bandeira MT)* | `#008B47` | `--secondary-rgb: 0, 139, 71`<br>`--success-rgb: 0, 139, 71` | Ações secundárias, badges de bem `ATIVO` / validado, confirmações de gravação e sucesso. |
| **Destaque / Alerta** | **Amarelo / Dourado MT** *(Estrela da Bandeira MT)* | `#F2C200` | `--warning-rgb: 242, 194, 0` | Alertas, transferências `EM_TRANSITO`, pendências/divergências de inventário e frisos sutis *(sempre com texto escuro `#231F20` para contraste WCAG AA)*. |
| **Texto Principal / Neutro** | **Grafite Institucional MT** *(Manual GCOM)* | `#231F20` | `--default-text-color: #231f20` | Tipografia principal, títulos de formulários, tabelas e documentos/termos imprimíveis. |
| **Fundos e Superfícies** | **Branco e Cinza Claro Institucional** | `#FFFFFF` / `#F4F6FA` | `--body-bg-rgb: 244, 246, 250`<br>`--header-bg: #ffffff` | Fundo de página sóbrio e cards brancos de alta legibilidade; sidebar padrão em Azul Institucional (`#1B3281` com texto/ícones brancos) ou tema claro com destaque em `#1B3281`. |
| **Erro / Crítico** | **Vermelho Semântico** | `#C62828` | `--danger-rgb: 198, 40, 40` | Erros `ProblemDetail`, validações inválidas, baixas, recusas e críticas bloqueantes do APLIC. |

- **Diretriz de Sobriedade Governamental, Brasão Oficial e Acessibilidade:**
  - Utilizar o **Brasão Oficial do Estado de Mato Grosso** (`docs/brasao.png` → copiado/otimizado em `public/assets/images/`) na tela de **Login**, no cabeçalho da **Sidebar/Header** e no timbrado de impressão de **Termos de Responsabilidade e Relatórios**, respeitando proporção e área de respiro (sem distorção).
  - Evitar gradientes neon/roxo do tema original do Xintra (`--primary-tint1-rgb` / `--primary-tint2-rgb` devem ser harmonizados com variações de azul institucional `#2A48A8`, verde `#00A859` e dourado `#F2C200`).
  - Garantir relação de contraste mínima **WCAG 2.1 AA** em botões, badges, sidebar, tabelas e gráficos (ApexCharts configurado com a mesma paleta institucional).
  - Centralizar todas as cores em **CSS Custom Properties** para manter **Governo de MT** como tema padrão e permitir troca dinâmica por `Ente` em implantações Multi-UF sem alterar componentes.

---

### 4.3 Estrutura de Arquitetura do Projeto Angular (Feature-Based)

```text
C:\projeto-angular\e-patrimonio\
├── docs/
│   ├── PLANO_FRONTEND.md        # Esta especificação
│   └── brasao.png               # Brasão Oficial do Estado de Mato Grosso
├── map-data/                    # Pacote vetorial local gerado (mato-grosso.pmtiles)
├── scripts/
│   └── build-mt-vector-tiles.ps1 # Extração gratuita OSM -> PMTiles (Planetiler / bbox MT)
├── public/
│   ├── env.js                   # Configuração runtime (apiUrl, map local/fallback, centro MT)
│   └── assets/                  # Assets migrados do Xintra (scss, css, images, icon-fonts) + map/mt-local-style.json
├── src/
│   ├── app/
│   │   ├── core/
│   │   │   ├── auth/            # AuthService (Signals), TokenStorage, authGuard, permissionGuard
│   │   │   ├── http/            # jwtInterceptor, refreshTokenInterceptor, problemDetailInterceptor, hal.model.ts
│   │   │   ├── config/          # Runtime config (API_URL, MAP_CONFIG), environment
│   │   │   └── services/        # ToastService, ConfirmDialogService, NavigationService (menu dinâmico)
│   │   ├── layout/              # Shell portado do Xintra (main-layout, auth-layout, header, sidebar, footer, switcher)
│   │   ├── shared/
│   │   │   ├── components/      # PageHeader, DataTable, LookupModal, MapPicker (MapLibre GL Vetorial), StatusBadge, ProblemAlert
│   │   │   ├── directives/      # HasPermissionDirective (*appHasPermission), UppercaseDirective, CpfCnpjMask
│   │   │   ├── pipes/           # CpfPipe, CnpjPipe, BrlCurrencyPipe, YearMonthPipe
│   │   │   └── validators/      # cpfValidator, cnpjValidator, coordenadaValidator, valorResidualValidator
│   │   └── features/
│   │       ├── auth/            # Login, Meu Cadastro, Troca de Senha, Erro 403/404
│   │       ├── dashboard/       # Visão gerencial (KPIs, gráficos ApexCharts, mapa vetorial resumo MapLibre GL)
│   │       ├── identidade/      # Usuários, Roles, Recursos e Matriz de Permissões
│   │       ├── organizacao/     # Entes (Multi-UF), Unidades Gestoras, Secretarias, Setores, Locais (com Mapa)
│   │       ├── catalogo/        # Grupos, Subgrupos, Materiais, Marcas, Modelos, Fornecedores
│   │       ├── patrimonio/      # Bens Patrimoniais (Grid + Ficha em Abas), Transferências (Mapa + Aceite), Termos, Depreciação, Baixa
│   │       ├── inventario/      # Inventário Físico-Financeiro Anual (Campanhas, Conferência, Divergências)
│   │       ├── integracao-tce/  # Prestação de Contas (NACIONAL_MCASP + APLIC TCE-MT: Pré-validação, Remessas, XSD, Protocolo)
│   │       ├── inteligencia/    # Radar de Anomalias CGE, Grafo de Vínculos (Neo4j), Copiloto IA (Ollama/Gemini), OCR NF & Classificador PCASP
│   │       └── relatorios/      # Relatórios Analíticos/Sintéticos e Impressão de Termos
│   ├── environments/
│   ├── styles/_theme-mt.scss
│   └── styles.scss
├── proxy.conf.json              # Proxy /api -> :8080 e /tiles -> :3000 (Martin) em desenvolvimento
├── nginx.conf                   # SPA fallback + proxy /api/ (via env -> Back-End externo) e /tiles/ (Martin)
├── docker-compose.yml           # Orquestração independente do Front-End: apenas tiles-mt (Martin) + frontend (Nginx), sem serviço de Back-End
└── Dockerfile                   # Multi-stage Build Angular -> Nginx Alpine não-root
```

---

### 4.4 Mapa Completo de Integração com o Back-End (`/api/v1`)

> **Nota sobre HAL/HATEOAS:** Coleções retornadas pelo Spring HATEOAS (`CollectionModel`) chegam no formato `{ "_embedded": { "<nomeLista>": [...] }, "_links": { "self": { "href": "..." } } }`. Criar um adaptador central `extractHalList<T>(response)` em `core/http/hal.model.ts` para nunca duplicar parsing nas features.

| Módulo / Feature | Endpoints Back-End Já Disponíveis | Observações de Contrato e UI |
| :--- | :--- | :--- |
| **Autenticação** | `POST /api/v1/auth/login`<br>`POST /api/v1/auth/refresh`<br>`POST /api/v1/auth/logout`<br>`POST /api/v1/auth/forgot-password` e `reset-password` *(Fase 16)* | Login com `{ cpf, password }`; retorna `{ accessToken, refreshToken, _links }`. Renovação automática em `401` com fila para requisições concorrentes. Integrar link **"Esqueceu senha?"** do Login ao fluxo `forgot-password` / `reset-password`. |
| **Identidade & RBAC** | `GET/POST /api/v1/accounts`, `GET/PUT /api/v1/accounts/{id}`<br>`PUT /api/v1/accounts/{id}/password`, `PUT /api/v1/accounts/{id}/status`<br>`GET/POST/PUT/DELETE /api/v1/roles`<br>`GET/POST/PUT/DELETE /api/v1/recursos`<br>`GET/PUT/DELETE /api/v1/accounts/{userId}/permissoes/{recursoId}` | Matriz visual de permissões (`inserir`, `consultar`, `alterar`, `excluir`) por usuário × recurso. Enviar sempre `version` em atualizações/remoções. |
| **Organização Pública (Multi-UF)** | `GET/POST/PUT /api/v1/patrimonio/entes`, `GET /api/v1/patrimonio/entes/{id}`, `POST /api/v1/patrimonio/entes/importar?uf=`<br>`GET/POST/PUT /api/v1/patrimonio/entes/{enteId}/unidades-gestoras`<br>`GET/POST/PUT/DELETE /api/v1/catalogo/secretarias` *(com `sigla`)*<br>`GET/POST/PUT/DELETE /api/v1/catalogo/setores`<br>`GET/POST/PUT/DELETE /api/v1/catalogo/locais`<br>`PATCH /api/v1/catalogo/locais/{id}/coordenada` | Em **Entes**, incluir edição (`PUT` com `version`) e botão **"Importar Entes (SICONFI/IBGE)"** por UF (`MT` ou `ALL`). Em **Unidades Gestoras**, exibir aviso com atalho para `/organizacao/entes` quando não houver Entes, sincronizar o Ente selecionado no `<app-lookup-field>` e permitir edição (`PUT`). Em **Locais**, integrar componente vetorial **MapLibre GL JS (`MapPicker`)** com **pino arrastável (`Marker({ draggable: true })`)** e clique no mapa: ao soltar o pino, exibir barra/popup de confirmação com a nova `latitude`/`longitude` (`[-90,90]` / `[-180,180]`) e botões **"Confirmar Localização"** (disparando `PATCH /{id}/coordenada` com `version`) ou **"Cancelar/Restaurar"**, mantendo sincronização bidirecional com os campos numéricos. |
| **Catálogos Auxiliares** | `GET/POST/PUT/DELETE /api/v1/catalogo/grupos`<br>`GET/POST/PUT/DELETE /api/v1/catalogo/subgrupos`<br>`GET/POST/PUT/DELETE /api/v1/catalogo/materiais`<br>`GET/POST/PUT/DELETE /api/v1/catalogo/marcas`<br>`GET/POST/PUT/DELETE /api/v1/catalogo/modelos`<br>`GET/POST/PUT/DELETE /api/v1/catalogo/fornecedores` | Fornecedor exige `cnpj` com 14 dígitos numéricos (`\d{14}` — aplicar máscara visual na UI e enviar apenas dígitos). Manter cascata `Grupo → Subgrupo → Material` e `Marca → Modelo`. |
| **Bens Patrimoniais** | `GET/POST /api/v1/patrimonio/bens`<br>`GET/PUT /api/v1/patrimonio/bens/{id}` | Ficha do Bem estruturada em **Abas**: *Dados Gerais*, *Mapa / Localização*, *Transferências*, *Termos de Responsabilidade*, *Depreciação* e *Baixa*. **Não** expor botão de exclusão física para bens tombados. |
| **Transferências (Mapa + Aceite)** | `GET/POST /api/v1/patrimonio/bens/{bemId}/transferencias`<br>`PATCH /api/v1/patrimonio/bens/{bemId}/transferencias/{transferenciaId}/receber?version=`<br>`PATCH /api/v1/patrimonio/bens/{bemId}/transferencias/{transferenciaId}/recusar?version=` | Exibir linha do tempo + mapa vetorial MapLibre GL JS traçando **Origem → Destino** com camadas GeoJSON e pinos diferenciados. Botões de **Aceitar/Receber** e **Recusar** visíveis quando `situacao === 'EM_TRANSITO'`. |
| **Termos de Responsabilidade** | `GET/POST /api/v1/patrimonio/bens/{bemId}/termos`<br>`PATCH /api/v1/patrimonio/bens/{bemId}/termos/vigente/encerrar` | Vincular `guardiaoUserId` (lookup de usuários), exibir termo vigente em destaque, histórico de guardiões e layout imprimível do Termo de Responsabilidade. |
| **Depreciação Patrimonial** | `GET/PUT /api/v1/patrimonio/bens/{bemId}/depreciacao/parametros`<br>`POST /api/v1/patrimonio/bens/{bemId}/depreciacao/apurar`<br>`GET /api/v1/patrimonio/bens/{bemId}/depreciacao/historico`<br>`GET /api/v1/patrimonio/bens/{bemId}/depreciacao/simulacao` | Validar na UI `valorResidual < valorAquisicao` e formato `YYYY-MM`. Exibir KPIs (Valor Aquisição, Depreciação Acumulada, Valor Contábil Líquido), tabela de lançamentos e gráfico ApexCharts da curva de depreciação (simulado × apurado). |
| **Baixa Patrimonial** | `GET/POST /api/v1/patrimonio/bens/{bemId}/baixa` | Formulário modal/aba com confirmação forte (SweetAlert2): `modalidade`, `processoAdministrativo`, `laudoAta` e `valorContabilBaixado`. Bloquear edição/transferência/depreciação na UI quando `statusBaixa === true`. |
| **Inventário Anual** | `POST /api/v1/patrimonio/inventarios`, `GET /api/v1/patrimonio/inventarios/{id}`<br>`PATCH /api/v1/patrimonio/inventarios/{id}/iniciar?version=`<br>`PATCH /api/v1/patrimonio/inventarios/{id}/encerrar`<br>`GET/POST /api/v1/patrimonio/inventarios/{id}/itens` | Tela de campanha com status (`PLANEJADO` → `EM_ANDAMENTO` → `ENCERRADO`), barra de progresso de conferência, lançamento rápido por número de patrimônio/leitor de código de barras e filtro de divergências. |
| **Consultas Espaciais & TCE (Evolução Fases 7–9)** | Mapa global de bens por raio/área (Fase 7) + `/api/v1/integracao/tce/*` (`layouts`, `remessas/pre-validar`, `remessas`, `arquivo`, `protocolo` — Fase 9) | Preparar rotas e interfaces tipadas para ativar automaticamente conforme endpoints forem publicados no Swagger do Back-End (incluindo links `_links` das críticas do **APLIC TCE-MT**). |
| **Relatórios Oficiais (JasperReports 7.x — Fase 13 Back-End)** | `GET /api/v1/relatorios/patrimonio/{analitico\|sintetico\|simplificado}`<br>`GET /api/v1/relatorios/transferencias/{analitico\|sintetico}` e `/{id}/termo`<br>`GET /api/v1/relatorios/baixas/{analitico\|sintetico}`<br>`GET /api/v1/relatorios/bens/{bemId}/termo-responsabilidade`<br>`GET /api/v1/relatorios/depreciacao/pcasp`<br>`GET /api/v1/relatorios/inventarios/{inventarioId}/conclusivo` | Consumir binários com `responseType: 'blob'` autenticados via Bearer JWT (`?formato=PDF\|XLSX&download=false\|true`). Oferecer visualização inline em modal/nova aba (`URL.createObjectURL`) e download nomeado respeitando `Content-Disposition`, além de feedback de carregamento e tratamento de erro `ProblemDetail` quando o `Blob` retornar JSON de erro (`403`/`422`/`429`). |
| **Mídia, Fotos e Anexos (Silo S3 — Fase 14 Back-End)** | `PUT / GET / DELETE /api/v1/patrimonio/bens/{id}/imagem`<br>`POST / GET / DELETE /api/v1/patrimonio/bens/{id}/anexos`<br>`GET /api/v1/patrimonio/bens/{id}/anexos/{anexoId}/download`<br>`GET /api/v1/patrimonio/bens/{id}/anexos/dossie-pdf`<br>`PUT / GET /api/v1/accounts/{id}/imagem` | Upload via `FormData` (`multipart/form-data`, sem Base64 no JSON): fotos `JPEG/PNG/WEBP` ≤ **2 MB**, anexos `PDF`/imagens ≤ **10 MB**. Renderizar fotos autenticadas via helper/pipe `Blob` (`URL.createObjectURL` com `revokeObjectURL` no `DestroyRef`) — nunca usar `<img [src]>` direto em URL protegida por JWT. Bloquear botão de exclusão para anexos probatórios (`LAUDO_BAIXA`, `BOLETIM_OCORRENCIA`, `TERMO_ASSINADO`) e bens baixados, e oferecer botão **"Gerar Dossiê PDF Unificado"**. |
| **Depreciação em Lote, Reavaliação/Impairment & Imóveis (Fase 15 Back-End)** | `POST /api/v1/patrimonio/depreciacao/lote`<br>`GET / POST /api/v1/patrimonio/bens/{bemId}/ajustes-valor`<br>`GET / POST / PUT /api/v1/patrimonio/imoveis`<br>`PUT /api/v1/patrimonio/imoveis/{bemId}/geometria`<br>`GET /api/v1/patrimonio/imoveis/{bemId}/sobreposicoes`<br>`GET /api/v1/patrimonio/imoveis/geojson`<br>`GET /api/v1/relatorios/imoveis/analitico` | Tela de **Fechamento Mensal em Lote** por UG/competência com resumo de apurados/ignorados; aba **Reavaliação & Impairment** na ficha do bem (com laudo técnico + histórico prospectivo); módulo **Bens Imóveis** com matrícula/CAR/SIGEF, desenho/importação de polígono GeoJSON no **MapLibre GL JS** (`MultiPolygon`), exibição da área geodésica e alerta visual de **sobreposição espacial** no mapa de MT. |
| **Produção: Paginação, De-Para TCE & Rastreamento (Fase 16 Back-End)** | `PagedModel` (`?page=&size=&sort=`) em `/bens`, `/imoveis`, `/accounts`, `/remessas`<br>`GET /api/v1/patrimonio/inventarios?unidadeGestoraId=`<br>`GET /api/v1/integracao/tce/remessas?enteId=`<br>`GET / POST / PUT /api/v1/integracao/tce/mapeamentos` | Suportar `page { size, totalElements, totalPages, number }` + links `first/prev/next/last` no `DataTableComponent`; adicionar tela de manutenção do **De-Para TCE** na feature `integracao-tce`; exibir `X-Correlation-Id` em mensagens de erro técnicas para facilitar suporte. |
| **Inteligência Patrimonial, Grafo Neo4j & Agente IA (Fase 18 Back-End)** | `GET /api/v1/inteligencia/status`<br>`GET /api/v1/inteligencia/alertas`<br>`GET /api/v1/inteligencia/grafo/{subgrafo,ciclos-transferencia,redes-baixa}`<br>`POST /api/v1/inteligencia/grafo/ressincronizar`<br>`POST /api/v1/inteligencia/ia/{chat,classificar-pcasp,extrair-nf,minuta}` | Consultar `/status` para degradar graciosamente quando `AI_PROVIDER=disabled` ou `NEO4J_ENABLED=false` (prefeituras leves). Exibir **Radar de Anomalias CGE** com links HATEOAS, **Explorador Visual de Grafo (Cytoscape)** com nós coloridos na paleta MT, **Copiloto IA lateral** (drawer) e botões assistidos de **"Extrair dados da NF (IA)"**, **"Sugerir Conta PCASP (IA)"** e **"Gerar Minuta (IA)"** — sempre com revisão/confirmação humana obrigatória. |

---

### 4.5 Tratamento Padronizado de Erros (`ProblemDetail` — RFC 9457)
O interceptor `problemDetailInterceptor` deve traduzir automaticamente todas as respostas de erro do Back-End:
- **`401 Unauthorized`:** Tentar `refresh` silencioso uma única vez; se falhar, encerrar sessão e redirecionar para `/auth/login` preservando `returnUrl`.
- **`403 Forbidden`:** Exibir toast "Você não possui permissão para esta operação" (sem deslogar o usuário).
- **`404 Not Found`:** Exibir estado vazio amigável ou redirecionar com feedback claro.
- **`409 Conflict` (`conflito-versao` ou `ja-cadastrado`):** Exibir modal/alerta claro; em `conflito-versao`, oferecer ação **"Recarregar dados mais recentes"**.
- **`422 Unprocessable Entity` (`dados-invalidos` ou `operacao-invalida`):** Exibir `detail` e destacar os campos retornados na propriedade `campos` diretamente no formulário.
- **`429 Too Many Requests`:** Ler cabeçalho `Retry-After` e exibir aviso de limite de requisições com contagem regressiva.

---

## 5. Etapas Ordenadas de Execução (Roadmap para Agentes)

> **Instrução ao Agente:** Execute as fases em ordem. Valide `ng build` e testes ao final de cada fase. Nunca faça downgrade da versão mais recente do Angular. Sempre confira os DTOs exatos no Swagger ou nos controllers de `C:\projeto-spring\e-patrimonio\gmontinny\src\main\java\br\com\gmontinny\ports\http\`.

### Fase 0 — Diagnóstico do Ambiente e Validação da Versão Mais Recente do Angular
- **Ações:**
  1. Verificar versões instaladas de Node.js, npm e Angular CLI; confirmar que o ambiente suporta a versão estável mais recente do Angular (**Angular 22.x+**).
  2. Inspecionar os assets e componentes de layout de `C:\projeto-angular\templates\Xintra-Starterkit` e as telas de referência em `C:\projeto-eclipse\patrimonio\src\main\webapp\WEB-INF\jsp\`.
  3. Validar a conectividade e o schema OpenAPI do Back-End (`http://localhost:8080/v3/api-docs`).
- **Checkpoint:** Versão mais recente do Angular confirmada; plano de migração limpa de assets do Xintra definido sem libs obsoletas.

### Fase 1 — Bootstrap do Projeto Angular Latest + Shell Visual Xintra
- **Ações:**
  1. Criar o projeto Angular na versão mais recente em `C:\projeto-angular\e-patrimonio` (SCSS, Routing, Standalone, strict TypeScript).
  2. Configurar `proxy.conf.json` redirecionando `/api` para o Back-End local (`http://localhost:8080`) e `environments/` (`environment.ts` / `environment.development.ts`).
  3. Portar do `Xintra-Starterkit` apenas os estilos (`public/assets/scss`, ícones, imagens, variáveis de tema), aplicar a **paleta oficial do Governo do Estado de Mato Grosso** em `src/styles/_theme-mt.scss` (sobrescrevendo `--primary-rgb`, `--secondary-rgb`, `--warning-rgb`, `--success-rgb`, `--danger-rgb` e `--default-text-color` do Xintra, removendo os tons roxos/neon padrão) e reconstruir o shell em **Standalone Components + Signals**:
     - `MainLayoutComponent` (`Header`, `Sidebar`, `Footer`, `Switcher`, `TapToTop`).
     - `AuthenticationLayoutComponent` (para Login e páginas de erro 403/404).
  4. Instalar e validar compatibilidade com Angular latest: Bootstrap 5 / `@ng-bootstrap/ng-bootstrap` (ou componentes Bootstrap 5 compatíveis), `maplibre-gl` (vetorial gratuito), `apexcharts`, `sweetalert2`.
- **Checkpoint:** `ng serve` e `ng build` compilando sem erros e sem warnings críticos, exibindo o shell Xintra limpo (sem Firebase e sem páginas demo).

### Fase 2 — Core HTTP, Autenticação JWT/Refresh, RBAC e Tratamento RFC 9457
- **Ações:**
  1. Implementar `hal.model.ts` (`HalResource<T>`, `HalCollection<T>`, `extractHalList`) e `problem-detail.model.ts`.
  2. Implementar `AuthService` com **Signals** (`isAuthenticated`, `currentUser`, `permissions`, `hasPermission(recurso, operacao)`), integrando `/api/v1/auth/login`, `/refresh` e `/logout`.
  3. Implementar Functional Interceptors:
     - `jwtInterceptor` (anexa Bearer token).
     - `refreshTokenInterceptor` (trata `401` com fila concorrente para refresh único).
     - `problemDetailInterceptor` (tratamento global de `403`, `409`, `422`, `429` + `Retry-After`).
  4. Implementar `authGuard`, `permissionGuard` e diretiva `*appHasPermission="'patrimonio:CREATE'"`.
  5. Criar tela de **Login** (fiel ao legado: CPF + Senha, no `authentication-layout` do Xintra), página **Meu Cadastro / Alterar Senha**, páginas **403 / 404** e **Sidebar Dinâmica** alimentada pelas permissões do usuário.
- **Checkpoint:** Login real com CPF+senha, refresh automático ao expirar token, logout revogando token no Back-End e bloqueio de rotas/botões sem permissão validados.

### Fase 3 — Biblioteca de Componentes Compartilhados (Design System e-Patrimônio)
- **Ações:**
  1. Criar `PageHeaderComponent` (título, breadcrumb, barra de botões estilo legado: Grid/Novo/Salvar/Limpar/Imprimir).
  2. Criar `DataTableComponent` reutilizável (busca, ordenação, paginação client/server, estado vazio, loading skeleton, ações por linha condicionadas por permissão).
  3. Criar `LookupFieldComponent` + `LookupModalComponent` (código + descrição + modal de pesquisa, preservando a agilidade do legado).
  4. Criar `MapPickerComponent` e `MapViewerComponent` usando **MapLibre GL JS (`maplibre-gl`)** vetorial nativo:
     - **Pino arrastável com confirmação explícita:** `new maplibregl.Marker({ draggable: true })` (também reposicionável por clique no mapa e sincronizado bidirecionalmente com os inputs `latitude`/`longitude`); ao soltar (`dragend`), destacar o pino em estado "pendente" (Dourado MT `#F2C200`) e exibir barra/popup com as coordenadas (6 casas decimais, SRID 4326) pedindo **"Confirmar Localização"** (atribuindo ao `Local`/`Bem`/`Transferência`) ou **"Cancelar / Restaurar"** (devolvendo à posição anterior), além de botão **"Usar minha localização"**.
     - Exibição de múltiplos marcadores/clusters GeoJSON e linha Origem → Destino para transferências, integrando no **`docker-compose.yml`** o serviço vetorial **OpenStreetMap do Estado de Mato Grosso** (`Martin` + script `scripts/build-mt-vector-tiles.ps1` + proxy `/tiles/` no Nginx + `public/env.js` com detecção via `/tiles/catalog` e fallback gratuito OpenFreeMap). Garantir no `mt-local-style.json` a presença de `glyphs` e camadas `symbol` (nomes de cidades, bairros e ruas) e conversão de URLs relativas `/tiles/...` para absolutas (`window.location.origin`) no carregamento do MapLibre.
  5. Criar máscaras/pipes/validadores BR (`CPF`, `CNPJ`, moeda `R$`, `YearMonth`, coordenadas `SRID 4326`, `valorResidual < valorAquisicao`).
  6. Criar `ImageUploadComponent` (drag-and-drop / seleção com preview, validação de tipo `JPEG/PNG/WEBP` e limite ≤ 2 MB, envio `multipart/form-data`) e componente/diretiva `AuthenticatedMedia` (carregamento de imagens protegidas por JWT via `Blob` + `URL.createObjectURL` com limpeza automática via `DestroyRef` e placeholder institucional quando sem foto).
- **Checkpoint:** Componentes compartilhados testados unitariamente e prontos para reuso em todas as features.

### Fase 4 — Identidade, Organização Pública (Multi-UF) e Catálogos Auxiliares
- **Ações:**
  1. **Identidade:** CRUD completo de Usuários (`/accounts`, status, troca de senha), Roles (`/roles`), Recursos (`/recursos`) e **Matriz de Permissões** (`/accounts/{userId}/permissoes`).
  2. **Organização Multi-Ente:** CRUD completo (`GET/POST/PUT`) de Entes (`/patrimonio/entes` com botão **"Importar Entes SICONFI/IBGE"** selecionando `MT` ou qualquer UF), Unidades Gestoras (`/entes/{id}/unidades-gestoras` com edição `PUT`, aviso orientativo com atalho para Entes quando a lista estiver vazia e vínculo visual do `selectedEnte()` ao `<app-lookup-field>`), Secretarias (vinculadas à **Unidade Gestora** via `unidadeGestoraId`, com filtro `GET /secretarias?unidadeGestoraId=` e campo **`sigla`** em uppercase até 20 caracteres, ex.: `SEPLAG`, `SEFAZ`, `SES`, `SEDUC`, exibido como badge no grid, nos lookups `SIGLA — Descrição`, nos rótulos do Dashboard ApexCharts e nos popups do Mapa), Setores (vinculados à `Secretaria` via `secretariaId` com cascata `Ente → UG → Secretaria`) e **Locais com Georreferenciamento no Mapa (`MapPicker` + `PATCH /coordenada`, vinculados ao `Setor` via `setorId`)**.
  3. **Catálogos:** CRUD de Grupos, Subgrupos (vinculado a Grupo), Materiais (vinculado a Subgrupo), Marcas, Modelos (vinculado a Marca) e Fornecedores (com validação de CNPJ e endereço).
- **Checkpoint:** Todos os cadastros base operando com `version` (concorrência otimista), validações reativas, mensagens `ProblemDetail` e controle de permissão.

### Fase 5 — Núcleo de Patrimônio (Bens, Mapa, Transferências, Termos, Depreciação e Baixa)
- **Ações:**
  1. **Bens Patrimoniais:** Grid filtrável + Formulário completo (com botão **Gerar Código**, Serial uppercase, seletores em cascata `Ente → UG → Secretaria → Setor → Local`, `Grupo → Subgrupo → Material`, `Marca → Modelo`, `Fornecedor`, imagem e mapa).
  2. **Ficha Detalhada do Bem (Abas no padrão Xintra):**
     - *Aba Dados Gerais* (edição com `version`, bloqueada se `statusBaixa === true`, incluindo **Foto do Bem** via `PUT/GET/DELETE /api/v1/patrimonio/bens/{id}/imagem` armazenada no **Silo**, sem Base64).
     - *Aba Anexos / Documentos* (fiel à seção Uploads do legado `dados.jsp`: upload `multipart/form-data` para `POST /api/v1/patrimonio/bens/{id}/anexos` com seleção de `tipoAnexo` — Nota Fiscal PDF, Laudo de Baixa, B.O., Termo Assinado, Foto Adicional — listagem com tamanho/data/SHA-256, visualização/download autenticado via `Blob`, botão **"Gerar Dossiê PDF Unificado"** consumindo `/anexos/dossie-pdf` sem excluir originais e ocultação/bloqueio de exclusão para anexos probatórios oficiais ou bens baixados).
     - *Aba Mapa / Localização* (visualização vetorial no MapLibre GL JS + coordenadas atuais).
     - *Aba Transferências* (nova transferência com destino + ponto no mapa, histórico visual com rota Origem → Destino e botões **Receber** / **Recusar** para transferências `EM_TRANSITO`).
     - *Aba Termos de Responsabilidade* (emissão para guardião, termo vigente, encerramento e botão **Imprimir Termo**).
     - *Aba Depreciação* (configuração de parâmetros, cards de resumo financeiro, gráfico ApexCharts de simulação × apurado, tabela de histórico, botão **Apurar Competência**, além da seção **Reavaliação & Impairment NBC TSP 07** com registro de laudo técnico, processo administrativo e visualização do recálculo prospectivo).
     - *Aba Baixa Patrimonial* (registro formal com modalidade, processo administrativo, laudo/ata, valor contábil baixado e confirmação via SweetAlert2).
  3. **Fechamento Mensal de Depreciação em Lote (`/patrimonio/depreciacao-lote`):** Tela operacional por Unidade Gestora/Secretaria e competência (`YYYY-MM`) acionando `POST /api/v1/patrimonio/depreciacao/lote` com painel de resumo (apurados, já apurados, não depreciáveis, baixados, sem parâmetro e valor total depreciado) e consulta à tabela padrão de vida útil por `Ente + contaPcasp`.
  4. **Patrimônio Imobiliário (`/patrimonio/imoveis` — PostGIS `MultiPolygon` + MapLibre GL JS):**
     - Grid e formulário dedicado para imóveis (matrícula cartorária, cartório, comarca, inscrição imobiliária, CAR, SIGEF, tipo `TERRENO/EDIFICACAO/GLEBA/...`, situação fundiária, áreas de terreno/construída e área geodésica calculada pelo PostGIS).
     - Editor/Visualizador de polígonos **GeoJSON (`Polygon`/`MultiPolygon`)** sobre a base vetorial **MapLibre GL JS (Martin MT)** com suporte a importar arquivo `.geojson`, desenhar/ajustar vértices e **painel de alerta de sobreposição espacial** (`/imoveis/{bemId}/sobreposicoes`) destacando em vermelho no mapa eventuais áreas sobrepostas, além da emissão de relatório PDF (`imoveis/analitico`).
  5. **Avatar do Usuário (`Meu Cadastro`):** Integrar upload e visualização autenticada da foto de perfil via `PUT/GET /api/v1/accounts/{id}/imagem` (armazenada no **Silo**).
- **Checkpoint:** Ciclo de vida completo do bem patrimonial executável na interface sem erros de contrato ou inconsistência de estado.

### Fase 6 — Inventário Anual, Dashboard Gerencial e Relatórios
- **Ações:**
  1. **Inventário Físico-Financeiro:** Criação de campanha por UG/exercício/portaria, iniciar/encerrar, tela ágil de conferência *in loco* de itens (`ENCONTRADO`, `NAO_LOCALIZADO`, `OUTRO_SETOR`, `SEM_TOMBAMENTO`), painel de divergências e resumo de conciliação.
  2. **Dashboard Principal (Xintra):** KPIs (total de bens ativos/baixados, valor contábil líquido, depreciação acumulada, transferências pendentes de aceite, inventários abertos), gráficos ApexCharts e mapa vetorial geral dos bens alocados em MapLibre GL JS (base OSM MT).
  3. **Central de Relatórios (Integrada ao JasperReports 7.x do Back-End):**
     - Tela `/relatorios` com cards no padrão Xintra + filtros dinâmicos (UG, Secretaria, Setor, Local, Período, Competência, Situação, Modalidade, Formato `PDF`/`XLSX`) para emitir todos os relatórios oficiais (`/api/v1/relatorios/**`): Patrimônio (Analítico, Sintético, Simplificado), Transferências (Analítico, Sintético), Baixas (Analítico, Sintético), Demonstrativo de Depreciação PCASP e Inventário Conclusivo.
     - Criar `RelatorioService` com helper de `Blob` autenticado (visualização PDF inline em modal/nova aba + download com nome do `Content-Disposition` + decodificação de `ProblemDetail` em respostas de erro `Blob`).
     - Adicionar botões diretos **"Emitir Termo de Responsabilidade (PDF)"** na ficha do bem, **"Imprimir Termo de Transferência (PDF)"** nas transferências e **"Relatório Conclusivo (PDF/XLSX)"** no módulo de Inventário.
- **Checkpoint:** Dashboard, inventário e relatórios renderizando dados reais da API e responsivos em desktop e tablet.

### Fase 7 — Módulo de Prestação de Contas (TCEs — Padrão Nacional MCASP + APLIC TCE-MT)
- **Ações:**
  1. Criar feature `integracao-tce` pronta para consumir os endpoints da Fase 9 do Back-End (`/api/v1/integracao/tce/*`):
     - Seletor de Ente/UG, competência, tipo de carga e layout (`MT_APLIC`, `NACIONAL_MCASP`).
     - Painel de **Pré-Validação** listando erros/alertas com navegação direta para o bem/movimentação inconsistente via `_links` HATEOAS.
     - Geração e download seguro de pacote XML/ZIP (exibindo status de validação XSD e hash SHA-256).
     - Registro de protocolo de envio/aceite e histórico de remessas/retificadoras.
- **Checkpoint:** Fluxo de pré-validação, geração, download e protocolo integrado ao Back-End sem regras estaduais hardcoded no Front-End.

### Fase 8 — Qualidade, Performance, Docker e Entrega Final
- **Ações:**
  1. Consolidar `Dockerfile` multi-stage (Node LTS build → Nginx Alpine) e `docker-compose.yml` **exclusivo do Front-End** (contendo apenas `tiles-mt` e `frontend`, **sem** adicionar serviço ou rede de Back-End, pois o Back-End já roda de forma independente no Docker Desktop). Configurar `nginx.conf` com SPA fallback (`try_files $uri $uri/ /index.html`), proxy `/tiles/` para `tiles-mt`, proxy `/api/` apontando para a URL externa do Back-End via variável de ambiente (ex.: `http://host.docker.internal:8080` no Docker Desktop, evitando upstream hardcoded `backend:8080`) e injeção de `API_URL` / `MAP_STYLE_URL` via `.env` e `env.js`.
  2. Revisar acessibilidade (labels, contraste, foco, navegação por teclado), responsividade (desktop/tablet/mobile), bundle size (lazy loading e remoção total de código não utilizado do Xintra).
  3. Executar suíte completa de testes unitários e validação end-to-end contra o Back-End rodando via Docker Compose.
  4. Confirmar que **nenhum downgrade** foi realizado na versão do Angular ou do ecossistema.

### Fase 9 — Módulo de Inteligência Patrimonial (Radar CGE, Grafo de Vínculos Neo4j e Copiloto IA) ⏳
- **Ações:**
  1. **Detecção Dinâmica de Capacidades (`/api/v1/inteligencia/status`):** Criar `InteligenciaService` consultando o provedor ativo (`ollama` / `gemini` / `disabled`) e se o **Neo4j** está habilitado, ocultando ou sinalizando graciosamente os recursos indisponíveis em prefeituras sem GPU/Neo4j (sem quebrar telas existentes).
  2. **Radar de Anomalias CGE (`/inteligencia/radar`):** Painel executivo com filtros por `Ente/UG/Secretaria/Severidade`, cards de risco (baixas precoces, ciclos de transferência, divergência GPS × Local, sobreposição de imóveis, outliers de fornecedor) e navegação direta via `_links` HATEOAS para o bem/processo auditado + botão **"Gerar Nota Técnica (IA)"**.
  3. **Explorador Visual de Grafo de Vínculos (`/inteligencia/grafo` — Neo4j + Cytoscape.js):**
     - Busca por **Bem**, **Fornecedor (CNPJ)**, **Servidor** ou **Empenho** para renderizar o subgrafo interativo (`Fornecedor → Bem → Local / Servidor / Transferência / Baixa / Inventário`) com legenda na paleta institucional do Governo de MT (`#1B3281`, `#008B47`, `#F2C200`, `#C62828`), clique para expandir vizinhos, destaque de ciclos suspeitos e botão administrativo de ressincronização.
  4. **Copiloto IA & Assistentes Embutidos (Human-in-the-Loop):**
     - Drawer/painel lateral **"Assistente Patrimonial IA"** (chat em linguagem natural sobre patrimônio, conformidade APLIC/TCE-MT e normas NBC TSP 07/Decreto 194/2015, exibindo provedor ativo e citações/links clicáveis).
     - **No cadastro de Bem:** botão **"Sugerir Classificação PCASP / Vida Útil (IA)"** e botão **"Ler Nota Fiscal PDF (IA)"** (pré-preenchendo campos para revisão humana + alerta de divergência).
     - **No Inventário / Baixa:** botão **"Gerar Rascunho de Ata / Parecer (IA)"** editável antes de exportar/salvar.
- **Checkpoint:** Radar CGE, Grafo interativo Neo4j e Copiloto IA funcionando com Ollama ou Gemini, degradação limpa quando desabilitados, 100% protegidos por permissão `inteligencia` e sem mutações automáticas sem confirmação humana.

---

## 6. Checklist de Aceite por Tela / Feature (Autoavaliação do Agente)
Antes de considerar qualquer tela ou feature concluída, o agente deve verificar:
- [ ] Usa **Angular mais recente** (Standalone Components, Signals, `@if`/`@for`, Lazy Loading) sem downgrade?
- [ ] Segue fielmente o layout visual do **Xintra** personalizado com as **cores do Governo do Estado de MT** (`#1B3281`, `#008B47`, `#F2C200`, `#231F20`, contraste WCAG AA) e preserva a produtividade/fluxos do sistema legado?
- [ ] Consome os endpoints reais do Back-End tratando respostas **HAL/HATEOAS** (`_embedded` / `_links`)?
- [ ] Envia `version` corretamente em `PUT`/`PATCH`/`DELETE` e trata conflito `409` com opção de recarregar?
- [ ] Valida todos os campos via **Reactive Forms** e exibe erros `422` (`ProblemDetail.campos`) de forma clara?
- [ ] Respeita as permissões do usuário (`*appHasPermission` e `permissionGuard`) ocultando/bloqueando ações não autorizadas?
- [ ] Não envia `usuarioId` forjado no payload e não oferece exclusão física de bem patrimonial tombado?
- [ ] Para telas com mapa, utiliza **MapLibre GL JS (vetorial gratuito)** conectado ao servidor vetorial **OpenStreetMap de MT (Docker)** / fallback OpenFreeMap (com nomes de ruas/cidades via `glyphs` + camadas `symbol` e resolução de URL absoluta no Web Worker), validando coordenadas `SRID 4326`?
- [ ] `docker-compose.yml` do Front-End mantém apenas `tiles-mt` + `frontend` (sem incluir Back-End) e `nginx.conf` faz proxy `/api/` para o Back-End externo (ex.: `host.docker.internal:8080` via env) sem erro de upstream?
- [ ] Para emissão de **relatórios**, consome os endpoints `/api/v1/relatorios/**` (JasperReports 7.x) via `Blob` autenticado (PDF/XLSX) com preview/download seguro e tratamento de `ProblemDetail`?
- [ ] Para **fotos de bens, avatares e anexos**, envia via `multipart/form-data` (Silo S3 no Back-End, sem Base64), valida tipo/tamanho na UI e carrega mídia protegida por JWT via `Blob` com limpeza de `ObjectURL`?
- [ ] Para **depreciação em lote, reavaliação/impairment e bens imóveis**, consome os endpoints da Fase 15, renderiza polígonos GeoJSON (`MultiPolygon`) no MapLibre GL JS e exibe alertas de sobreposição espacial?
- [ ] Para **Inteligência Patrimonial (Fase 9 — Radar CGE, Grafo Neo4j e Copiloto IA)**, degrada graciosamente quando IA/Neo4j estão desabilitados, exige revisão humana em todas as sugestões de IA e respeita a permissão `inteligencia`?
- [ ] Responsivo, acessível e compilando sem erros (`ng build` + testes passando)?
