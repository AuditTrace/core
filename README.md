<div align="center">

<h1 align="center">
  <img src="docs/images/header-audittrace.png" alt="AuditTrace — Procurement Risk & Compliance" width="900">
</h1>

_Governança em cada decisão._

Apoio à decisão para riscos e conformidade em compras corporativas B2B: políticas, fornecedores, alertas e trilha de auditoria em um único fluxo.

Projeto Integrador da formação **Ada DiverseDEV**, desenvolvido em parceria com o **Mercado Eletrônico**.

### Explore o AuditTrace na prática

Conheça o ambiente demonstrativo e acompanhe como políticas, fornecedores, alertas e evidências se conectam em uma experiência integrada de governança de compras.

[![Acessar demonstração online](https://img.shields.io/badge/Acessar_demonstra%C3%A7%C3%A3o_online-140C87?style=for-the-badge&logo=githubpages&logoColor=B8E34B)](https://audittrace.github.io/)

_Ambiente acadêmico compartilhado, com dados fictícios e identidades simuladas. A primeira abertura pode exigir a inicialização da API, com espera de até 75 segundos ([saiba mais](#demonstração-online-e-publicação))._

![React](https://img.shields.io/badge/React-19-140C87?style=flat-square&logo=react&logoColor=43BCCF)
![Vite](https://img.shields.io/badge/Vite-8-140C87?style=flat-square&logo=vite&logoColor=B8E34B)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-140C87?style=flat-square&logo=tailwindcss&logoColor=43BCCF)
![Node.js](https://img.shields.io/badge/Node.js-24.19.0-140C87?style=flat-square&logo=nodedotjs&logoColor=B8E34B)
![Express](https://img.shields.io/badge/Express-5-140C87?style=flat-square&logo=express&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-140C87?style=flat-square&logo=supabase&logoColor=B8E34B)

[Interface](#conheça-o-audittrace-na-prática) ·
[Sobre](#sobre-o-audittrace) ·
[Funcionalidades](#funcionalidades) ·
[Regras](#regras-de-controle) ·
[Início rápido](#início-rápido) ·
[Arquitetura](#arquitetura) ·
[Tecnologias](#tecnologias) ·
[Publicação](#demonstração-online-e-publicação) ·
[Estruturas de dados](#estruturas-de-dados-e-algoritmos) ·
[Como executar](#como-clonar-e-instanciar-o-projeto) ·
[Roadmap](#roadmap) ·
[Documentação](#documentação-técnica) ·
[Equipe](#equipe-e-contribuições)

</div>

> [!NOTE]
> Protótipo acadêmico. O AuditTrace não é um ERP, não é um sistema de certificação oficial e não implementa autenticação ou autorização real: a identidade é demonstrativa e o `actorId` é simulado.

---

## Conheça o AuditTrace na prática

A interface integra Dashboard, Compras, Fornecedores, Central de Alertas, Auditoria e Políticas em uma única experiência, com a identidade simulada escolhida no acesso. As capturas seguem a jornada de uso: entrada, visão geral, operação e governança. Foram feitas na aplicação em execução, com os [cenários demonstrativos iniciais](#base-demonstrativa-inicial) e a identidade Rafael Almeida (`USR-003`); os dados são fictícios.

|                                     Landing page                                     |                                   Acesso demonstrativo                                   |
| :----------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------: |
| ![Landing page institucional do AuditTrace](docs/images/screenshots/01-landing.webp) | ![Seleção de identidade demonstrativa no acesso](docs/images/screenshots/02-acesso.webp) |

<div align="center">

<img src="docs/images/screenshots/03-dashboard-panorama.webp" alt="Dashboard, aba Panorama: banner da Trace, indicadores de compras, alertas e fornecedores e cabeça da fila" width="900">

**Dashboard: Panorama.** Resumo executivo com a Trace, indicadores e a cabeça da fila de revisão.

</div>

|                                                           Dashboard: Atividade operacional                                                            |                                                     Dashboard: Riscos e controles                                                      |
| :---------------------------------------------------------------------------------------------------------------------------------------------------: | :------------------------------------------------------------------------------------------------------------------------------------: |
| ![Dashboard, aba Atividade operacional: ocorrências recentes, fila FIFO e timeline de auditoria](docs/images/screenshots/04-dashboard-atividade.webp) | ![Dashboard, aba Riscos e controles: severidade, política e cobertura de evidências](docs/images/screenshots/05-dashboard-riscos.webp) |

|                                                  Compras                                                  |                                                  Fornecedores                                                  |
| :-------------------------------------------------------------------------------------------------------: | :------------------------------------------------------------------------------------------------------------: |
| ![Compras: pedidos, situação de aprovação e políticas acionadas](docs/images/screenshots/06-compras.webp) | ![Fornecedores: dependências e achados consultivos de R03 e R04](docs/images/screenshots/07-fornecedores.webp) |

|                                  Central de Alertas                                  |                                             Auditoria                                              |
| :----------------------------------------------------------------------------------: | :------------------------------------------------------------------------------------------------: |
| ![Central de Alertas: fila FIFO de revisão](docs/images/screenshots/08-alertas.webp) | ![Auditoria: trilha de eventos encadeados e evidências](docs/images/screenshots/09-auditoria.webp) |

<div align="center">

<img src="docs/images/screenshots/10-politicas.webp" alt="Políticas e padrões: regras de controle R01 a R04 e referências" width="900">

**Políticas e padrões.** Regras de controle R01 a R04 e a ligação com a ISO/IEC 27001:2022.

</div>

---

## Sobre o AuditTrace

### O problema

Em compras corporativas, a conformidade costuma depender de informações dispersas: quem aprovou, por qual valor, se o fornecedor foi avaliado e se há dependências de risco ao longo da cadeia. Quando um valor muda depois da aprovação, quando uma pessoa aprova a própria solicitação ou quando um fornecedor crítico não tem avaliação atual, a falha só é percebida tarde e raramente deixa evidência organizada.

### A solução proposta

O **AuditTrace** é uma camada didática de apoio à decisão para riscos e conformidade (GRC) em compras corporativas B2B. Destina-se a públicos simulados de **analistas de compras, GRC, segurança da informação e revisores**, conectando políticas internas, segurança de fornecedores, riscos indiretos na cadeia de suprimentos e evidências de auditoria em um único fluxo:

- **Antes da contratação:** avalia critérios de segurança e dependências diretas e indiretas do fornecedor.
- **Durante a compra:** aplica regras determinísticas de aprovação e segregação de funções.
- **Após a detecção:** organiza alertas em fila para revisão, vincula evidências à trilha de auditoria e registra decisões; os campos e a obrigatoriedade de justificativa seguem as pendências documentadas.

### Valor para a governança de compras

Cada controle é explícito, determinístico e testável; alertas e decisões geram eventos encadeados em uma trilha de auditoria append-only, e a fila FIFO preserva a ordem justa de revisão. As estruturas de dados, a complexidade e as justificativas de escolha estão registradas neste repositório.

As políticas simuladas são inspiradas em controles selecionados da ISO/IEC 27001:2022 (`A.5.3`, `A.5.19`, `A.5.21`, `A.8.15`). O projeto não representa certificação nem conformidade oficial com a norma.

### Escopo do MVP

- **P0 (Base):** pedidos e atores simulados, aprovação e alteração de valor, regras R01/R02, lista ligada, fila FIFO, evidências e revisão. Campos/estados e exigência de justificativa seguem os contratos e pendências documentados.
- **P1 (Diferencial):** fornecedores fictícios, critérios inspirados na ISO, regras R03/R04, DFS recursiva e recomendação explicável.
- **P2 (Acabamento):** interface React com dashboard, timeline de auditoria, visualização de dependências e filtros.

---

## Funcionalidades

Cada módulo pertence a uma feature própria, com rota em português na interface. A coluna **Dados** indica a origem das informações exibidas.

| Módulo                              | Rota                   | O que oferece                                                                                                                       | Dados                                                                       |
| :---------------------------------- | :--------------------- | :---------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------- |
| **Dashboard**                       | `/dashboard`           | Panorama executivo com banner contextual da Trace, atividade operacional (ocorrências, fila e trilha recente) e riscos e controles. | Resumo da API demonstrativa integrada; prévia ilustrativa em `?fonte=demo`. |
| **Compras**                         | `/compras`             | Cadastro com fornecedor do catálogo, consulta, aprovação, alteração de valor, filtros e regras R01/R02.                             | API demonstrativa integrada, em memória.                                    |
| **Fornecedores e gestão de riscos** | `/fornecedores`        | Cadastro, avaliação de segurança, dependências, análise de riscos (R03 e R04) e visualização das dependências.                      | API (repositório em memória).                                               |
| **Central de Alertas**              | `/alertas`             | Revisão de alertas com filtros e ordenação visuais, preservando a ordem da fila FIFO.                                               | API demonstrativa integrada, em memória; modo demonstração na tela.         |
| **Auditoria e Evidências**          | `/auditoria`           | Trilha de eventos encadeados, evidências, filtros e timeline.                                                                       | API sobre Supabase, ou em memória no modo integrado; fonte selecionável.    |
| **Políticas e padrões**             | `/politicas-e-padroes` | Regras de controle R01–R04 e referências e padrões, com a ligação à ISO/IEC 27001:2022.                                             | Catálogo em memória servido por `GET /api/policies`.                        |

A área pública inclui a landing institucional (`/`) e o acesso demonstrativo (`/acesso`), em que se escolhe uma identidade simulada antes de abrir o dashboard. As capturas de cada módulo estão em [Conheça o AuditTrace na prática](#conheça-o-audittrace-na-prática).

### Módulos em detalhe

- **Dashboard.** Três abas: **Panorama** (banner contextual com a Trace, que cumprimenta a identidade ativa e resume aprovações pendentes e fila de revisão, seguido do resumo executivo de compras, alertas, fornecedores e cabeça da fila), **Atividade operacional** (ocorrências recentes, fila de revisão e trilha de auditoria recente) e **Riscos e controles** (distribuição por severidade e situação, matriz por política com cobertura de evidências e exposição por fornecedor, com links para a Central de Alertas já filtrada). A cobertura mede apenas os alertas com evidência vinculada.
- **Compras e controles R01/R02.** Cadastro com fornecedor do catálogo, aprovação e alteração de valor. Alterar o valor aprovado aciona a R01 (invalida a aprovação, exige nova aprovação e registra alerta e evento); aprovar a própria compra aciona a R02 (HTTP `409`, compra pendente, alerta e evento). A aprovação vale para o valor analisado: a aprovação invalidada permanece no histórico da compra, e os IDs de alertas e eventos levam aos respectivos módulos.
- **Fornecedores.** Cadastro, avaliação de segurança com cinco critérios e dependências entre fornecedores. R03 e R04 são análises **consultivas**: retornam achados, caminhos e ciclos, mas não geram alertas nem eventos persistidos.
- **Central de Alertas e fila FIFO.** Filtros e ordenação são apenas visuais; a revisão respeita a cabeça da fila FIFO, que preserva a ordem de chegada. O detalhe do alerta mostra as evidências vinculadas.
- **Auditoria, evidências e lista ligada.** Os eventos formam uma cadeia append-only (cada evento referencia o anterior), mantida na lista ligada própria. As evidências são registros com vínculo direto ao alerta correspondente, e os eventos podem ser consultados por compra ou fornecedor.
- **Políticas e padrões.** As abas **Regras de controle** e **Referências e padrões** apresentam R01–R04 (objetivo, condição, comportamento e evidência esperada) e a ligação com a ISO/IEC 27001:2022.

### Identidades demonstrativas

Quatro pessoas fictícias permitem exercitar a segregação de funções. Não há login: a identidade escolhe o `actorId` simulado, que **não é autenticação nem autorização**.

| Identidade | Nome           | Perfil                                                                 |
| :--------- | :------------- | :--------------------------------------------------------------------- |
| `USR-001`  | Camila Ribeiro | Auditora: consulta, sem solicitar nem aprovar.                         |
| `USR-002`  | Mariana Costa  | Solicitante: cria e edita compras.                                     |
| `USR-003`  | Rafael Almeida | Aprovador: aprova ou rejeita.                                          |
| `USR-004`  | Joana Martins  | Solicitante e aprovadora: usada para demonstrar a R02 (autoaprovação). |

O acesso demonstrativo e o menu do cabeçalho oferecem as quatro identidades, e a escolhida é a mesma em todos os módulos: Compras, Alertas e Fornecedores usam a identidade ativa do cabeçalho. A API valida o ator no diretório demonstrativo e as capacidades dele (por exemplo, quem solicita ou aprova). Os links dos históricos de Compras, Alertas, Auditoria e Dashboard levam diretamente aos registros relacionados.

### Base demonstrativa inicial

`npm run dev:backend:demo` inicializa, antes de abrir a porta, uma composição única em memória compartilhada por todos os módulos. Os registros nascem dos próprios casos de uso de Compras e Fornecedores, não de dados soltos.

| Entidade                    | Quantidade | Composição                                                                 |
| :-------------------------- | :--------- | :------------------------------------------------------------------------- |
| **Compras**                 | 12         | 4 aprovadas, 2 rejeitadas e 6 pendentes (2 com aprovação invalidada).      |
| **Fornecedores**            | 8          | 3 de criticidade `critical`, 3 `high`, 1 `medium` e 1 `low`.               |
| **Avaliações de segurança** | 7          | 5 vigentes e 2 vencidas; há fornecedores sem avaliação.                    |
| **Dependências**            | 9          | Arestas direcionadas, com convergências, um ciclo e um fornecedor isolado. |
| **Alertas**                 | 3          | 2 da R01 e 1 da R02.                                                       |
| **Eventos de auditoria**    | 5          | 2 rejeições, 2 da R01 e 1 da R02.                                          |
| **Evidências**              | 3          | Vinculadas aos alertas e aos eventos correspondentes.                      |

Os dados são fictícios e vivem apenas na memória do processo: **reiniciar o backend demonstrativo restaura os cenários iniciais** e descarta o que foi criado na sessão. Os identificadores das compras são gerados a cada sessão. R03 e R04 permanecem consultivas, então não há alertas nem eventos delas na base.

### Design System e interface

A interface usa Tailwind CSS v4 e componentes shadcn/ui sobre a identidade do projeto (azul `#140C87`, ciano e lima; Manrope e Inter). Cabeçalho de página, cartões de indicador, abas, selos de severidade, risco e situação e estados de carregamento e vazio vêm de componentes compartilhados, e as cinco poses da Trace são usadas com assets oficiais. A padronização visual dos módulos usa esse mesmo conjunto de componentes (cabeçalho de página, cartões de indicador, abas e selos) em todas as telas.

### Fluxo entre Compras, Alertas e Auditoria

Compras coordena R01 e R02 e usa as interfaces públicas de Alertas e Auditoria. Alerta e evento são registrados antes de a API responder; na composição demonstrativa, em memória.

```mermaid
flowchart TB
    A([Alteração de valor<br/>ou aprovação]) --> B{Compras}
    B -->|R01| C[Invalida a aprovação<br/>e exige nova aprovação]
    B -->|R02| D[Bloqueia a autoaprovação<br/>e responde HTTP 409]
    C --> E[Registra alerta<br/>e evento]
    D --> E
    E --> F[Alertas<br/>fila FIFO]
    E --> G[Auditoria<br/>lista ligada]
    F --> H[Revisão do alerta]
    H --> G
```

### Limitações conhecidas

- **Persistência parcial.** Auditoria e Evidências têm repositories Supabase e são usadas pela API padrão. Alertas também possui um repository Supabase implementado, incluindo a reidratação da fila FIFO, mas ele **ainda não está montado na API**. Compras, Fornecedores e Políticas operam em memória, sem transações de banco; reiniciar o processo restaura os dados iniciais. A API sinaliza esse estado pelo cabeçalho `X-AuditTrace-Persistence: memory-demo`.
- **Dois modos de API.** `npm run dev:backend:demo` monta todos os módulos em memória, inclusive Compras e Alertas; `npm run dev:backend` usa o Supabase na Auditoria e monta apenas Fornecedores e Políticas além dela. Consulte [Modos de execução](#modos-de-execução).
- **Dashboard.** O resumo (`GET /api/dashboard/summary`) existe apenas na composição demonstrativa; a API padrão responde `503 DASHBOARD_UNAVAILABLE`, e a interface oferece a nova tentativa. A prévia `?fonte=demo` usa dados ilustrativos.
- **Identidade demonstrativa.** Não há autenticação nem autorização: a identidade é uma escolha na interface, enviada como `actorId` simulado, e qualquer visitante pode trocá-la.
- **Achados sem registro.** R03 e R04 retornam achados pela API e não geram alertas nem eventos de auditoria persistidos.

---

## Regras de controle

As regras são determinísticas e vivem nas features responsáveis; não há motor centralizado de políticas.

| Regra   | Prioridade | Propósito                                                                  | Comportamento                                                                                                                                       | Referência       | Natureza    |
| :------ | :--------- | :------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------- | :---------- |
| **R01** | P0         | Impedir que um valor alterado herde uma aprovação feita sobre outro valor. | Alterar o valor aprovado invalida a aprovação anterior (o histórico é mantido), exige nova aprovação e registra um alerta e um evento de auditoria. | Política interna | Operacional |
| **R02** | P0         | Segregação de funções: quem solicita não aprova a própria compra.          | Bloqueia a autoaprovação e mantém a compra pendente; persiste alerta e evento de auditoria antes de responder HTTP `409`.                           | `A.5.3`          | Operacional |
| **R03** | P1         | Sinalizar fornecedores críticos sem avaliação de segurança vigente.        | Retorna um achado quando um fornecedor de criticidade `critical` não tem avaliação vigente (ausente ou vencida).                                    | `A.5.19`         | Consultiva  |
| **R04** | P1         | Revelar riscos indiretos na cadeia de fornecedores.                        | Percorre as dependências por DFS recursiva e retorna um caminho de evidência por fornecedor de risco, além dos ciclos encontrados.                  | `A.5.21`         | Consultiva  |

R01 e R02 são regras operacionais do fluxo de compras. R03 e R04 produzem achados consultivos e **não bloqueiam** operações.

### Avaliação de segurança de fornecedores

- Cada avaliação reúne cinco respostas booleanas orientativas: política de segurança (`A.5.1`), controle de acesso (`A.5.15`), gestão de incidentes (`A.5.24`), cadeia de fornecimento (`A.5.21`) e vulnerabilidades técnicas (`A.8.8`).
- A pontuação é a porcentagem de respostas positivas, arredondada: `low` de 80 a 100, `medium` de 50 a 79 e `high` abaixo de 50. Sem avaliação vigente, o nível é `unassessed`.
- Uma avaliação é vigente enquanto sua data de validade não passou; sem avaliação o estado é `missing`, e com avaliações todas vencidas é `expired`.
- Em R04, os níveis `medium`, `high` e `unassessed` caracterizam um fornecedor de risco; a aresta `A → B` significa que A depende de B.
- Níveis e cortes são critérios didáticos do módulo: não são exigência da ISO nem evidência de certificação.

---

## Início rápido

Requer Git, Node.js **24.19.0** e npm **11 ou superior**. Para apenas conhecer o sistema, use a [demonstração online](#demonstração-online-e-publicação).

```bash
git clone https://github.com/AuditTrace/core.git AuditTrace
cd AuditTrace
npm install
npm run dev:frontend
```

Em outro terminal, na pasta do projeto, inicie a **API demonstrativa integrada** (dados em memória, sem credenciais):

```bash
npm run dev:backend:demo
```

O Vite informa no terminal o endereço da interface. Esse modo inicializa uma [base demonstrativa](#base-demonstrativa-inicial) compartilhada em memória, com Compras, Fornecedores, Alertas, Auditoria, Políticas e o resumo do Dashboard; reiniciar a API restaura os cenários iniciais. Para usar a persistência Supabase da Auditoria, veja os [modos de execução](#modos-de-execução) e a [configuração](#configuração) no guia completo.

---

## Arquitetura

### Monorepo

O monorepo segue organização **feature-based**: cada módulo expõe sua superfície pública por `index.js`, e os repositories pertencem à feature que os utiliza.

```text
AuditTrace/
├── apps/
│   ├── frontend/          # React + Vite (interface em português)
│   │   └── src/features/  # alerts, audit, dashboard, policies, public-site, purchases, suppliers
│   └── backend/           # Node.js + Express (ES Modules)
│       └── src/features/  # alerts, audit, purchases, suppliers (+ app.js e demoServices.js: composição)
├── database/              # schema, seed e migrations do Supabase/PostgreSQL
├── docs/                  # arquitetura, contratos, modelo de dados e manual técnico
├── reviewer/              # instruções do agente de pré-revisão técnica
├── AGENTS.md              # orientações para agentes de IA
└── CONTRIBUTING.md        # ambiente, Git e revisão
```

### Fluxo de comunicação

O caminho obrigatório dos dados é **React → Express → Supabase**.

```mermaid
flowchart TB
    U([Pessoa usuária]) --> F[Frontend<br/>React + Vite]
    F -->|/api| B[Backend<br/>Express]
    B --> C{Composição<br/>em app.js}
    C -->|dev:backend:demo| D[(Sessão em memória<br/>compartilhada)]
    C -->|dev:backend| R[Repositories<br/>de cada feature]
    R --> S[(Supabase<br/>Auditoria e Evidências)]
    R -.-> M[(Memória<br/>Fornecedores e Políticas)]
```

- O frontend usa o proxy `/api` do Vite no desenvolvimento; `VITE_API_BASE_URL` permite indicar outra origem pública do backend (nunca para credenciais).
- Credenciais privilegiadas do Supabase são exclusivamente server-side.
- `app.js` compõe e conecta as implementações; o modo demonstrativo (`--demo`) usa `demoServices.js` para montar todos os módulos em memória. Um repository em memória só é usado quando escolhido explicitamente na composição, nunca como fallback silencioso para erro de persistência.

#### Composição demonstrativa e persistência

Existir um repository Supabase **não significa** que o módulo já use persistência real: o que vale é o que a composição monta.

| Módulo           | API demonstrativa (`--demo`) | API padrão                | Repository Supabase implementado |
| :--------------- | :--------------------------- | :------------------------ | :------------------------------- |
| **Auditoria**    | Memória                      | Supabase (`audit_events`) | Sim (`audit_events`)             |
| **Evidências**   | Memória                      | Supabase (`evidence`)     | Sim (`evidence`)                 |
| **Alertas**      | Memória                      | Não montado               | Sim, ainda não montado na API    |
| **Compras**      | Memória                      | Não montado               | Não                              |
| **Fornecedores** | Memória                      | Memória                   | Não                              |
| **Políticas**    | Catálogo em memória          | Catálogo em memória       | Não se aplica                    |
| **Dashboard**    | Resumo em memória            | Indisponível (`503`)      | Não                              |

O repository Supabase de Alertas mapeia `alerts` e `evidence`, deriva `evidenceAvailable` dos vínculos reais e **reidrata a fila FIFO** na inicialização, a partir das posições pendentes (`queue_position`). A montagem desse repository na API depende da decisão da equipe sobre a composição persistida.

### Separação de responsabilidades

```mermaid
flowchart TB
    P[purchases<br/>R01 e R02] --> AL[alerts<br/>fila FIFO e revisão]
    P --> AU[audit<br/>lista ligada e evidências]
    AL --> AU
    P -->|catálogo| SU[suppliers<br/>R03 e R04]
    SU -.->|sem integração| AL
    DA[dashboard<br/>resumo somente leitura] -->|leitura| P
    DA -->|leitura| AL
    DA -->|leitura| AU
    DA -->|leitura| SU
```

Linha contínua: dependência por interface pública. Linha pontilhada: integração ainda não realizada. O resumo do Dashboard é somente leitura.

- Uma feature não importa arquivos internos, repositories ou controllers de outra; usa apenas as interfaces descritas em [docs/module-contracts.md](docs/module-contracts.md).
- A feature que possui a regra orquestra o caso de uso: Compras coordena R01/R02, Fornecedores coordena R03/R04 e Alertas coordena a revisão.
- Auditoria não depende de módulos de negócio.
- `core` é reservado a contratos e mecanismos realmente compartilhados; não há `engine.js`, event bus nem container de injeção.

Detalhes e decisões em [docs/architecture.md](docs/architecture.md).

### Endpoints da API

| Módulo           | Prefixo             | Operações                                                                                                        | Modo                   |
| :--------------- | :------------------ | :--------------------------------------------------------------------------------------------------------------- | :--------------------- |
| **Saúde**        | `/api/health`       | Verificação de disponibilidade.                                                                                  | Padrão e demonstrativo |
| **Auditoria**    | `/api/audit-events` | Consulta da trilha de eventos.                                                                                   | Padrão e demonstrativo |
| **Fornecedores** | `/api/suppliers`    | Cadastro, consulta, atualização e exclusão; avaliações de segurança; dependências; análise de risco (R03 e R04). | Padrão e demonstrativo |
| **Políticas**    | `/api/policies`     | Catálogo das regras.                                                                                             | Padrão e demonstrativo |
| **Compras**      | `/api/purchases`    | Cadastro, consulta, aprovação, alteração de valor (R01/R02), histórico e rastro.                                 | Demonstrativo          |
| **Alertas**      | `/api/alerts`       | Consulta com filtros, cabeça da fila FIFO, recorte coordenado da fila (`/queue/snapshot`) e revisão.             | Demonstrativo          |
| **Dashboard**    | `/api/dashboard`    | Resumo de leitura: `GET /api/dashboard/summary`.                                                                 | Demonstrativo          |

Métodos, parâmetros, envelopes `{ data: ... }` e códigos de erro estão em [docs/api-contracts.md](docs/api-contracts.md).

#### Fila de alertas, evidências e resumo

- **`GET /api/alerts/queue/snapshot`** responde `{ data: { count, head } }` com `Cache-Control: no-store`. A contagem e a cabeça da FIFO vêm da **mesma leitura coordenada**, executada no mesmo coordenador das gravações, e a fila vazia retorna `200` com `{ count: 0, head: null }`.
- **`GET /api/alerts/next`**, com a fila vazia, mantém `404 NOT_FOUND` e acrescenta o discriminador `error.details.reason: "ALERT_QUEUE_EMPTY"`, que separa fila vazia de rota inexistente.
- **Evidências ligadas aos alertas.** `evidenceIds` e `evidenceAvailable` são derivados dos registros de evidência cujo `alertId` é o do alerta; Alertas, Compras e Dashboard usam a mesma projeção. A cobertura por política conta só os alertas com esse vínculo direto.
- **`GET /api/dashboard/summary`** responde `{ data }` com `source: "memory-demo"`. A API padrão responde `503 DASHBOARD_UNAVAILABLE`, porque não há fonte integrada para o resumo.
- **Reidratação.** No repository Supabase, a fila FIFO é reconstruída na inicialização a partir dos alertas pendentes, em ordem de `queue_position`, em uma única passada paginada.

---

## Tecnologias

| Categoria               | Tecnologias                                                                                                             |
| :---------------------- | :---------------------------------------------------------------------------------------------------------------------- |
| **Frontend**            | React, Vite, JavaScript/JSX, Tailwind CSS v4, shadcn/ui, React Router, Zustand (estado compartilhado quando necessário) |
| **Backend**             | Node.js **24.19.0**, Express, JavaScript com ES Modules                                                                 |
| **Persistência**        | Supabase / PostgreSQL (`database/schema.sql`, `seed.sql` e migrations)                                                  |
| **Monorepo e pacotes**  | npm Workspaces (`apps/*`), npm 11 ou superior, `package-lock.json` centralizado na raiz                                 |
| **Qualidade de código** | ESLint, Prettier, `console.assert` para estruturas e algoritmos, `node:test` para infraestrutura e APIs                 |

---

## Demonstração online e publicação

**Endereço:** [https://audittrace.github.io/](https://audittrace.github.io/). A API demonstrativa responde em `https://audittrace-api.onrender.com/api`, consumida pelo frontend (não é uma página para navegação).

O frontend estático é servido pelo **GitHub Pages** e o backend roda no **Render**, em modo demonstrativo integrado e em memória, iniciado por `npm run start:backend:demo` (equivale a `node src/server.js --demo`, sem observação de arquivos). Ao acessar, considere:

- **Inicialização a frio.** O plano gratuito do Render suspende o backend após inatividade, e a primeira abertura pode esperar a API despertar, por até 75 segundos. Veja o [tratamento de cold start](#cold-start-e-prontidão-da-api).
- **Dados compartilhados.** Todos os visitantes usam a mesma base em memória; o que um cria ou altera aparece para os outros.
- **Reinicialização.** Quando o processo do backend reinicia, os [cenários iniciais](#base-demonstrativa-inicial) são restaurados e o que foi criado é descartado.
- **Identidades simuladas.** Não há autenticação nem autorização reais, como descrito em [Identidades demonstrativas](#identidades-demonstrativas).
- **Somente dados fictícios.** Não informe dados reais ou sensíveis.
- **Sem Supabase na demonstração.** A composição demonstrativa não usa o banco. Os repositories Supabase de Auditoria e Evidências (e o de Alertas, ainda não montado na API) pertencem ao modo padrão, descrito em [Modos de execução](#modos-de-execução).

### Infraestrutura de publicação

A publicação envolve dois repositórios: o código-fonte fica em [AuditTrace/core](https://github.com/AuditTrace/core), e o site é publicado a partir de [AuditTrace/AuditTrace.github.io](https://github.com/AuditTrace/AuditTrace.github.io), que usa a raiz do domínio `audittrace.github.io`. O diagrama separa a automação de publicação da execução da aplicação.

```mermaid
flowchart LR
    subgraph PUB["Automação de publicação (GitHub Actions)"]
        C["AuditTrace/core<br/>push na main"] --> W1["deploy-pages.yml<br/>dispara o workflow"]
        W1 -->|"API do GitHub<br/>PAGES_DISPATCH_TOKEN"| W2["AuditTrace.github.io<br/>deploy.yml"]
        W2 -->|"checkout da main do core,<br/>build e artefato"| GP["GitHub Pages<br/>audittrace.github.io"]
    end
    subgraph RUN["Execução da aplicação"]
        V(["Visitante"]) --> GP
        GP -->|"HTTPS, /api"| R["API demonstrativa<br/>Render, em memória"]
        R -.->|"sem acesso"| S[("Supabase")]
    end
```

**Repositório `AuditTrace/core`.** `.github/workflows/deploy-pages.yml` roda em `push` na `main` (ou manualmente) e tem um único job de disparo, restrito à `main`, no environment `github-pages`. Esse job envia uma requisição à API do GitHub para acionar o `deploy.yml` do repositório de publicação, autenticada pelo secret `PAGES_DISPATCH_TOKEN`; sem o secret, o job falha com uma mensagem. Ele **não executa o build nem a publicação** do frontend.

**Repositório `AuditTrace/AuditTrace.github.io`.** `.github/workflows/deploy.yml` roda em `push` na `main` ou por disparo (`workflow_dispatch`): faz checkout da `main` do `AuditTrace/core`, instala com `npm ci`, valida `VITE_API_BASE_URL`, gera o build com `VITE_BASE_PATH=/` e `VITE_API_READINESS_CHECK=true`, copia `index.html` para `404.html` (fallback das rotas do React Router) e cria `.nojekyll`. O job de publicação envia o artefato ao GitHub Pages somente na `main`. Merges e pushes na `main` do core disparam esse fluxo automaticamente; a execução manual continua disponível como alternativa.

**Render.** `render.yaml`, no core, declara o serviço web `audittrace-api` (Node `24.19.0`, plano gratuito, branch `main`), com `npm ci` na construção, `npm run start:backend:demo` na inicialização e `/api/health` como verificação de saúde. Define `HOST`, `NODE_VERSION` e `CORS_ALLOWED_ORIGINS`; não usa credenciais Supabase.

| Variável ou secret         | Definido em                                              | Função                                                                                                                                                                                                                                       |
| :------------------------- | :------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PAGES_DISPATCH_TOKEN`     | `AuditTrace/core`, secret do environment `github-pages`  | Autentica o disparo do `deploy.yml`. É um secret de infraestrutura, usado apenas pelo workflow: nunca é variável do frontend nem usa o prefixo `VITE_`, e seu valor não consta na documentação.                                              |
| `VITE_API_BASE_URL`        | `AuditTrace.github.io`, variável do repositório (`vars`) | Endereço absoluto da API usado no build. O validador (`validateApiBaseUrl.mjs`) interrompe o build se não for `https://` com o caminho exato `/api`, sem credenciais, consulta ou fragmento. Sem ela, o frontend usa `/api` (proxy do Vite). |
| `VITE_BASE_PATH`           | `deploy.yml` (`AuditTrace.github.io`), fixo em `/`       | Prefixo das rotas e dos assets. O padrão do Vite é `/`; a publicação na raiz do domínio mantém esse valor.                                                                                                                                   |
| `VITE_API_READINESS_CHECK` | `deploy.yml` (`AuditTrace.github.io`), fixo em `true`    | Ativa a sondagem de prontidão da API. Sem ela (como no desenvolvimento local), as telas não esperam a API.                                                                                                                                   |
| `CORS_ALLOWED_ORIGINS`     | `render.yaml` (`AuditTrace/core`)                        | Origens permitidas na API, separadas por vírgula; o Blueprint define a origem do GitHub Pages. Vazia, o CORS não é aplicado (o proxy do Vite dispensa).                                                                                      |
| `HOST`                     | `render.yaml` (`AuditTrace/core`)                        | Endereço de escuta. No modo demonstrativo o padrão é `127.0.0.1`; o Render usa `0.0.0.0`.                                                                                                                                                    |
| `PORT`                     | Ambiente do processo do backend                          | Porta de escuta, `3000` por padrão.                                                                                                                                                                                                          |

Este documento descreve o que os workflows e o Blueprint exigem. A existência e a configuração do secret, das variáveis e das permissões nos ambientes do GitHub e do Render dependem de acesso administrativo e não são verificáveis pelo código.

### Cold start e prontidão da API

Com a sondagem ativa (`VITE_API_READINESS_CHECK=true`), o layout consulta `GET /api/health` antes de renderizar as telas que dependem da API e exibe "Inicializando ambiente demonstrativo":

- O **prazo total** é de 75 segundos.
- Cada tentativa tem **limite de até 8 segundos**, reduzido quando o tempo restante é menor.
- Entre as tentativas há um **intervalo de até 2 segundos**, também limitado pelo tempo restante.
- São **repetidas** as falhas de conexão, o tempo esgotado, o `RESPONSE_READ_ERROR` e as respostas HTTP 5xx.
- Também são repetidas as respostas bem-sucedidas que, depois de interpretadas pelo cliente, ainda não trazem `status` igual a `ok`: HTTP 204, corpo vazio ou status como `starting`.
- Os demais erros **interrompem** a sondagem, como respostas 4xx e respostas ou envelopes que o cliente não consegue interpretar. Ao esgotar o prazo, a última falha é a mostrada.
- Ao interromper ou esgotar o prazo, a tela oferece **Tentar novamente** e **Abrir modo demonstração**, a recuperação manual.

**Modos demonstrativos independentes.** A sondagem não se aplica às telas que não usam a API: as rotas com `?fonte=demo` (Dashboard, Alertas e Políticas), a Auditoria sem `?fonte=api` e a demonstração isolada de Compras (`VITE_PURCHASES_ISOLATED_DEMO`) continuam funcionando com dados do navegador mesmo com a API indisponível.

---

## Estruturas de dados e algoritmos

Esta seção reúne os requisitos acadêmicos da atividade principal: estruturas implementadas do zero, justificativas, alternativas, recursão, complexidade e testes.

**Fila FIFO de alertas** (`front` e `rear`): a remoção ocorre na frente e a inserção, no fim.

```mermaid
flowchart LR
    FR[front<br/>dequeue] --> N1[nó 1] --> N2[nó 2] --> N3[nó 3]
    RE[rear<br/>enqueue] -.-> N3
```

**Lista ligada de auditoria** (`head` e `tail`), com o índice auxiliar `Map` (`nodesById`) para busca por ID:

```mermaid
flowchart LR
    HD[head] --> E1[nó 1] --> E2[nó 2] --> E3[nó 3]
    TL[tail<br/>append] -.-> E3
    MP[(Map nodesById<br/>busca por ID)] -.-> E2
```

_Cada nó é um objeto `{ value, next }`. As duas estruturas usam apenas funções e objetos, sem `class`._

### Estruturas de dados usadas

As regras de negócio ficam nas features responsáveis (não há motor centralizado de políticas em `core`). As estruturas acadêmicas foram implementadas em JavaScript puro, sem dependências de framework, sendo **duas delas construídas do zero utilizando apenas funções e objetos simples, sem uso de `class`**:

1. **Fila FIFO própria (do zero, sem `class`)**
   - **Onde é usada:** `apps/backend/src/features/alerts/alertQueue.js` (`createAlertQueue`), consumida pelo fluxo de alertas em `apps/backend/src/features/alerts/alertService.js`.
   - **Por que foi escolhida:** mantém os alertas aguardando revisão em ordem estrita de chegada (First-In, First-Out) usando nós ligados `{ value, next }` com ponteiros `front` e `rear` e contador `length`. Garante inserção e remoção em $O(1)$ sem realocação de índices.

2. **Lista ligada própria (do zero, sem `class`)**
   - **Onde é usada:** `apps/backend/src/features/audit/auditLinkedList.js` (`createAuditLinkedList`), utilizada como projeção em memória da cadeia sequencial append-only de eventos de auditoria (conforme o schema v2 do banco).
   - **Por que foi escolhida:** representa explicitamente o encadeamento cronológico imutável de eventos com ponteiros `head` e `tail` (`append` na cauda em $O(1)$ médio) combinado a um índice auxiliar `nodesById` (`Map`) para busca e validação de unicidade em $O(1)$ médio.

3. **`Map`**
   - **Onde é usada:**
     - `apps/backend/src/features/audit/auditLinkedList.js` (`nodesById`), `apps/backend/src/features/audit/auditRepository.js` (`eventsById`, `successorsByPredecessor`) e `apps/backend/src/features/audit/evidenceRepository.js` (`evidenceById`).
     - `apps/backend/src/features/alerts/inMemoryAlertRepository.js` (`alertsById`).
     - `apps/backend/src/features/purchases/repository.memory.js` (`purchases`, `approvalsByPurchaseId`) e `apps/backend/src/features/purchases/actors.demo.js` (`byId`).
     - `apps/backend/src/features/suppliers/supplier-service.js` (`suppliersById`, `adjacency` e `activeIndexes` na DFS) e `apps/backend/src/features/suppliers/supplier-repository.js` (repositório em memória).
     - Front-end: `apps/frontend/src/features/audit/logic/auditRecords.js`, `apps/frontend/src/features/audit/components/AuditFilters.jsx`, `apps/frontend/src/features/audit/pages/AuditPage.jsx` e `apps/frontend/src/features/purchases/pages/PurchasesPage.jsx`.
   - **Por que foi escolhida:** oferece acesso por ID em $O(1)$ médio, propriedade `.size` em $O(1)$ e isolamento contra colisões com `Object.prototype`.

4. **`Set`**
   - **Onde é usada:**
     - `apps/backend/src/features/alerts/alertFilters.js` (`VALID_SORT_FIELDS`, `VALID_SORT_DIRECTIONS` e `parseFilterSet` para múltiplos filtros), `apps/backend/src/features/alerts/alertService.js` (`uniqueIds` na deduplicação de `evidenceIds`), `apps/backend/src/features/alerts/alertSeverity.js` (`VALID_SEVERITIES`) e `apps/backend/src/features/alerts/alertController.js` (`SAFE_DOMAIN_ERROR_CODES`, `SERVER_ERROR_CODES`).
     - `apps/backend/src/features/audit/auditService.js` (`AUDIT_ENTITY_TYPES` e chaves permitidas de consulta) e `apps/backend/src/features/audit/auditController.js` (`PUBLIC_ERROR_CODES`).
     - Front-end: deduplicação de IDs e filtros em `AuditFilters.jsx`, `AuditPage.jsx`, `auditRecords.js`, `auditService.js`, `DashboardPage.jsx` e `PurchasesPage.jsx`.
     - `apps/backend/src/features/suppliers/supplier-service.js`: `supplierIds`, `explored`, `findingsById` e `cycleEdges` na DFS de fornecedores; `riskySupplierIds` em `analyzeSupplierDependencies`.
   - **Por que foi escolhida:** garante verificação de pertinência e deduplicação em $O(1)$ médio.

5. **`Array`**
   - **Onde é usada:** materialização de snapshots (`toArray()` em `alertQueue.js` e `auditLinkedList.js`), listas de evidências (`evidenceIds[]`), critérios de ordenação (`DEFAULT_SORT_CRITERIA` em `alertFilters.js`), respostas HTTP e renderização de tabelas e timelines no front-end.
   - **Por que foi escolhida:** adequada para coleções ordenadas de exibição, aplicação de `.filter()` / `.sort()` sobre cópias e serialização JSON nas rotas Express.

6. **`Object`**
   - **Onde é usada:** nós das estruturas ligadas (`{ value, next }`), entidades de domínio (`Purchase`, `Alert`, `AuditEvent`, `Evidence`), dicionários imutáveis com `Object.freeze` (`SEVERITY_LEVELS` e `DEFAULT_SEVERITY_BY_POLICY` em `alertSeverity.js`; `SEVERITY_WEIGHT` em `alertFilters.js`) e APIs públicas retornadas pelas factory functions.
   - **Por que foi escolhida:** base leve e idiomática em JavaScript para estruturar registros, contratos e closures sem uso de `class`.

### Alternativas consideradas

| Decisão adotada                                                                             | Alternativa considerada                    | Por que a alternativa foi descartada                                                                                                                                                                                                                                                    |
| :------------------------------------------------------------------------------------------ | :----------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Fila FIFO com nós ligados (`front`/`rear`)** em `alertQueue.js`                           | `Array` usando `push()` e `shift()`        | `Array.shift()` custa $O(n)$ porque desloca todos os elementos restantes na memória a cada remoção; nós ligados garantem `enqueue` e `dequeue` em $O(1)$.                                                                                                                               |
| **Fila FIFO operacional + ordenação visual separada** (`alertQueue.js` + `alertFilters.js`) | Fila de prioridade (Heap)                  | Um Heap alteraria a ordem operacional de atendimento ($O(\log n)$ por operação) e poderia postergar indefinidamente alertas menos severos (_starvation_). Separar `filterAlerts`/`sortAlerts`/`queryAlerts` preserva a ordem justa FIFO na fila e permite múltiplas visões sem mutá-la. |
| **Lista ligada (`head`/`tail`) combinada com `Map`** em `auditLinkedList.js`                | `Array` simples ou lista ligada sem índice | Um `Array` não explicita o encadeamento sequencial da trilha, e uma lista ligada pura exigiria varredura $O(n)$ para localizar eventos ou validar IDs duplicados. A combinação entrega `append` e `findById` em $O(1)$ médio preservando a cadeia.                                      |
| **`Map`** para indexação por ID                                                             | `Array.find()` ou objeto literal (`{}`)    | `Array.find()` degrada para $O(n)$ por consulta; objetos literais sofrem risco de colisão com chaves herdadas de `Object.prototype` (como `toString` ou `constructor`) e exigem $O(n)$ para contar chaves.                                                                              |
| **`Set`** para deduplicação, filtros e visitados                                            | `Array.includes()`                         | Usar `Array.includes()` dentro de laços degrada para $O(n^2)$ em deduplicação, validação de listas de filtros e controle de nós visitados.                                                                                                                                              |
| **DFS recursiva com `Set` de explorados** em `findRiskPaths`                                | Enumerar todos os caminhos simples         | A enumeração pode crescer de forma exponencial em grafos densos. Com `Set` de explorados a travessia é $O(V + E)$, cada fornecedor de risco recebe um caminho de evidência e os ciclos são tratados sem laço infinito.                                                                  |

### Recursão

1. **Leitura recursiva da lista ligada de auditoria:**
   - **Onde:** método `toArray()` em `apps/backend/src/features/audit/auditLinkedList.js`, por meio da função interna `collect(current, accumulator)`.
   - **Caso base:** quando `current === null`, a recursão encerra e retorna `accumulator`.
   - **Passo recursivo:** insere `current.value` no acumulador (sem copiar o array a cada chamada) e chama `collect(current.next, accumulator)`.
   - **Trade-off de pilha:** como o JavaScript (V8/Node.js) não garante _tail call optimization_, a travessia consome $O(n)$ de profundidade na call stack; para volumes muito altos de eventos, pode ocorrer `RangeError` (estouro de pilha), exigindo substituição por laço `while` iterativo em produção.

2. **DFS recursiva na cadeia de fornecedores (regra R04):**
   - **Onde:** função `findRiskPaths` e sua função interna recursiva `visit(supplierId)`, em `apps/backend/src/features/suppliers/supplier-service.js`, usada por `analyzeSupplierDependencies` e `runSupplierRiskChecks`. A aresta `A → B` indica que A depende de B.
   - **Estruturas auxiliares:** `Map` para fornecedores por ID e listas de adjacência; `Set` para fornecedores explorados, fornecedores com achado registrado e arestas de retorno já reportadas; `activePath` (array) e `activeIndexes` (`Map`) para o caminho ativo da recursão.
   - **Passo recursivo:** ao entrar em um fornecedor, a função o marca como explorado e o empilha em `activePath`. Se ele não for a raiz, estiver na lista de risco e ainda não tiver achado, **registra uma cópia do caminho como evidência e continua a travessia** pelas suas dependências. Para cada dependência: ignora IDs inexistentes; se ela já está no caminho ativo, registra o ciclo (trecho do caminho mais o fornecedor repetido, uma vez por aresta de retorno) sem recorrer; se ainda não foi explorada, chama `visit` recursivamente. Ao sair, remove o fornecedor do caminho ativo.
   - **Casos base e terminação:** um fornecedor sem dependências encerra a chamada, e um fornecedor já explorado nunca é revisitado. Assim, cada vértice é visitado uma única vez, mesmo com ciclos ou caminhos convergentes, e a recursão sempre termina.
   - **Resultado:** no máximo um caminho de evidência por fornecedor de risco (o primeiro encontrado na ordem da DFS) e os ciclos alcançáveis a partir da raiz; a função não enumera todos os caminhos possíveis.
   - **Trade-off de pilha:** a pilha recursiva usa até $O(V)$ de profundidade em cadeias profundas de terceirização, compartilhando a mesma limitação de pilha do runtime JavaScript caso o grafo cresça em profundidade.

### Complexidade (Big O)

| Estrutura / Operação                                                     | Arquivo                                                   | Tempo                                 | Espaço                             |
| :----------------------------------------------------------------------- | :-------------------------------------------------------- | :------------------------------------ | :--------------------------------- |
| **Fila FIFO** — `enqueue`, `dequeue`, `peek`, `size`, `isEmpty`, `clear` | `apps/backend/src/features/alerts/alertQueue.js`          | $O(1)$                                | $O(1)$                             |
| **Fila FIFO** — `toArray`                                                | `apps/backend/src/features/alerts/alertQueue.js`          | $O(n)$                                | $O(n)$                             |
| **Lista ligada** — `append`                                              | `apps/backend/src/features/audit/auditLinkedList.js`      | $O(1)$ médio*                         | $O(1)$ por nó ($O(n)$ no índice)   |
| **Lista ligada** — `findById`                                            | `apps/backend/src/features/audit/auditLinkedList.js`      | $O(1)$ médio*                         | $O(1)$                             |
| **Lista ligada** — `getLast`, `size`, `isEmpty`                          | `apps/backend/src/features/audit/auditLinkedList.js`      | $O(1)$                                | $O(1)$                             |
| **Lista ligada** — `toArray` (recursiva)                                 | `apps/backend/src/features/audit/auditLinkedList.js`      | $O(n)$                                | $O(n)$ (acumulador + call stack)   |
| **`Map` e `Set`** — `get`, `set`, `has`, `add`, `delete`                 | Nativos JS (vários módulos)                               | $O(1)$ médio*                         | $O(n)$ armazenado                  |
| **Filtros de alertas** — `filterAlerts`                                  | `apps/backend/src/features/alerts/alertFilters.js`        | $O(n \cdot m)$                        | $O(k)$, onde $k \le n$             |
| **Ordenação de alertas** — `sortAlerts`                                  | `apps/backend/src/features/alerts/alertFilters.js`        | $O(n \log n \cdot c)$                 | $O(n)$ (cópia ordenada)            |
| **Consulta combinada** — `queryAlerts`                                   | `apps/backend/src/features/alerts/alertFilters.js`        | $O(n \cdot m + k \log k \cdot c)$     | $O(k)$                             |
| **DFS de fornecedores** — `findRiskPaths` (travessia, sem materializar)  | `apps/backend/src/features/suppliers/supplier-service.js` | $O(V + E)$                            | $O(V)$ auxiliar                    |
| **DFS de fornecedores** — `findRiskPaths` (com caminhos e ciclos)        | `apps/backend/src/features/suppliers/supplier-service.js` | $O(V + E + P)$                        | $O(V + E + P)$ total; pilha $O(V)$ |
| **Recorte da fila** — `GET /api/alerts/queue/snapshot`                   | `docs/api-contracts.md` (contrato)                        | $O(Q + A + D)$                        | $O(Q + A + D)$                     |
| **Resumo do Dashboard** — `GET /api/dashboard/summary`                   | `docs/api-contracts.md` (contrato)                        | $O(P + S + C + A + T + E + F \log F)$ | $O(P + S + C + A + T + E)$         |

_No recorte da fila, $Q$ é a quantidade de IDs na fila, $A$ a de alertas e $D$ a de referências de evidência declaradas nos alertas. No resumo, $P$ são as compras, $S$ os fornecedores, $C$ os códigos de política, $A$ os alertas, $T$ os eventos de auditoria, $E$ os registros de evidência e $F \le S$ os fornecedores com alertas abertos; o termo $F \log F$ vem da ordenação, e o resumo não executa DFS. O custo de leitura de cada módulo consultado se soma a esses valores (por exemplo, a ordenação dos eventos de auditoria em memória, $O(T \log T)$), conforme o contrato._

_Na DFS, $V$ é a quantidade de fornecedores (vértices), $E$ a de dependências (arestas) e $P$ a soma dos comprimentos dos caminhos de evidência e dos ciclos copiados para o resultado. Cada vértice e cada aresta são processados uma vez; copiar um caminho ou ciclo custa o seu comprimento. Cada caminho tem até $V$ fornecedores e há no máximo um por fornecedor de risco, e cada ciclo tem até $V + 1$ e há no máximo um por aresta de retorno; portanto, no pior caso, $P = O(V^2 + E \cdot V)$._

_\*Nota sobre `Map` e `Set`: assume implementação por tabela hash; a especificação ECMAScript exige desempenho sublinear em média, mas não garante $O(1)$ estrito no pior caso, pois colisões de hash podem degradar operações individuais para $O(n)$. Nos filtros/ordenação, $m$ representa os campos verificados na busca textual e $c$ a quantidade de critérios de ordenação._

### Como rodar os testes (`console.assert`)

Os testes das estruturas e dos algoritmos usam `console.assert` por meio de uma função auxiliar que também lança um erro quando a condição falha. Por isso executam **em silêncio** quando todas as asserções passam (código de saída `0`) e terminam com código diferente de zero quando alguma falha. Os testes de serviços, rotas HTTP e infraestrutura usam `node:test` e `node:assert`.

#### Scripts definidos no `package.json`

```bash
# Testa apenas a fila FIFO feita do zero (console.assert silencioso)
npm run test:alerts-queue

# Executa toda a suíte de testes do backend (alertas, auditoria, compras, fornecedores e integração entre módulos)
npm run test:backend

# Executa os testes de infraestrutura (Supabase config e cliente HTTP)
npm run test:infra
```

<details>
<summary><strong>Execução direta dos arquivos de teste</strong></summary>

```bash
node apps/backend/src/features/alerts/alertQueue.test.js
node apps/backend/src/features/alerts/alertFilters.test.js
node apps/backend/src/features/alerts/alerts.test.js
node apps/backend/src/features/audit/audit.test.js
node apps/backend/src/features/purchases/service.test.js
node apps/backend/src/features/suppliers/supplier-service.test.js
node apps/backend/src/features/suppliers/supplier-api.test.js
node --test apps/backend/src/demo/scenarios.test.js apps/backend/src/demo/scenarios.api.test.js
```

Os testes do frontend (Dashboard, Auditoria, Políticas, Alertas e cliente HTTP) não têm script na raiz e rodam com o executor nativo do Node:

```bash
node --test "apps/frontend/test/*.test.js" "apps/frontend/src/**/*.test.js"
```

O teste de navegador (`globalUiRefinement.browser.test.js`) é ignorado, a menos que a variável `AUDITTRACE_BROWSER_BIN` aponte para um navegador compatível (por exemplo, o Chrome).

</details>

Os testes de `apps/backend/src/demo/` verificam a base demonstrativa e seus endpoints, e os de `supabaseAlertRepository.test.js` cobrem o repository de Alertas, incluindo a reidratação da fila. Nenhum resultado de execução é registrado neste documento: rode os comandos para conferi-los.

Os testes de Fornecedores cobrem a DFS recursiva (risco direto e indireto, caminhos convergentes, ciclo, autoaresta, fornecedor isolado e cadeia sem risco), a regra R03, a pontuação das cinco respostas da avaliação, a validação de entradas e o contrato HTTP de Fornecedores e Políticas.

---

## Como clonar e instanciar o projeto

### Pré-requisitos

- [Git](https://git-scm.com/)
- Node.js **24.19.0** (referência em `.nvmrc` e `package.json`). Com nvm: `nvm use` na pasta do projeto (Linux e macOS) ou `nvm install 24.19.0` e `nvm use 24.19.0` (nvm-windows). Confira com `node -v`.
- npm **11 ou superior**, conforme `package.json`.

### Instalação

Ao clonar do GitHub sem indicar um nome, o padrão é criar uma pasta chamada `core`. Os comandos abaixo já criam a pasta **`AuditTrace`** e usam a branch padrão (`main`), que contém os módulos e os scripts descritos neste guia.

<details open>
<summary><strong>Windows</strong> (PowerShell ou Prompt de Comando)</summary>

```powershell
git clone https://github.com/AuditTrace/core.git AuditTrace
cd AuditTrace
npm install
```

Se você já tiver clonado como `core`, renomeie a pasta (`Rename-Item core AuditTrace` no PowerShell ou `ren core AuditTrace` no CMD).

</details>

<details>
<summary><strong>Linux e macOS</strong> (Terminal)</summary>

```bash
git clone https://github.com/AuditTrace/core.git AuditTrace
cd AuditTrace
npm install
```

Se você já tiver clonado como `core`, renomeie a pasta (`mv core AuditTrace`).

</details>

### Configuração

Fornecedores, Políticas e as demais telas demonstrativas funcionam sem credenciais. A consulta de Auditoria e Evidências usa o Supabase: copie `apps/backend/.env.example` para `apps/backend/.env` e preencha `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` (`PORT` é opcional, padrão `3000`; `HOST` e `CORS_ALLOWED_ORIGINS` são usados na [publicação](#infraestrutura-de-publicação)). O servidor inicia mesmo sem essa configuração; operações que precisem do cliente falham com `503 SUPABASE_UNAVAILABLE`.

> [!WARNING]
> Nunca versione o arquivo `.env` nem exponha credenciais no frontend, em logs ou em respostas HTTP. Não use o prefixo `VITE_` para segredos. Não conecte ao ambiente Supabase remoto sem autorização específica da equipe.

### Modos de execução

O frontend acessa a API pelo proxy `/api` do Vite, que aponta para `http://127.0.0.1:3000`. Os servidores são iniciados separadamente, na raiz do repositório; `npm run dev` é um atalho apenas para o frontend.

| Modo                        | Comandos                                            | Persistência                                                                                                                                                                                       |
| :-------------------------- | :-------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Demonstrativo integrado** | `npm run dev:frontend` e `npm run dev:backend:demo` | Todos os módulos em memória, com Dashboard, Compras, Fornecedores, Alertas, Auditoria e Políticas na mesma sessão, com a [base inicial](#base-demonstrativa-inicial). Não exige credenciais.       |
| **Padrão**                  | `npm run dev:frontend` e `npm run dev:backend`      | Auditoria e Evidências no Supabase (exige [configuração](#configuração)); Fornecedores e Políticas em memória. Compras e Alertas não são montados, mesmo com o repository de Alertas implementado. |

Os scripts da raiz são iguais nos dois casos para o frontend. A API fica em `127.0.0.1:3000` no modo demonstrativo e o cabeçalho `X-AuditTrace-Persistence: memory-demo` identifica dados em memória. Conferir `GET /api/health` (a mensagem contém `in-memory` no modo demonstrativo) ajuda a saber qual modo está ativo.

**Roteiro do modo demonstrativo**

1. Em `/acesso`, escolha uma identidade e abra `/dashboard`: o panorama, a atividade operacional e os riscos e controles já mostram os cenários iniciais (12 compras, 3 alertas).
2. **R01.** Com Mariana (`USR-002`) no cabeçalho, crie em `/compras` um pedido para `SUP-001`; troque para Rafael (`USR-003`) e aprove; volte a Mariana e altere o valor. A aprovação anterior é invalidada, e o histórico traz os links do alerta e do evento.
3. **R02.** Selecione Joana (`USR-004`) no cabeçalho, crie um pedido e, com ela ainda ativa, use **Demonstrar R02**: a autoaprovação é bloqueada (HTTP `409`) e o pedido continua pendente, com links para o alerta e o evento.
4. Em `/alertas`, revise o alerta na cabeça da fila FIFO; em `/auditoria?fonte=api`, consulte os eventos e as evidências vinculadas.
5. Em `/fornecedores`, registre uma avaliação e use **Executar R03 e R04** na aba **Dependências e riscos**; em `/politicas-e-padroes`, consulte as regras e as referências.

O roteiro detalhado, com os atores simulados, e o fluxo de contribuição estão em [CONTRIBUTING.md](CONTRIBUTING.md).

<details>
<summary><strong>Compras isolada</strong>: servidores de demonstração alternativos</summary>

Para exercitar apenas Compras (R01 e R02), há um servidor dedicado com dados em memória, na porta `3000`; mantenha o frontend em execução:

```bash
node apps/backend/src/features/purchases/demo.server.js
```

Como alternativa, um único comando inicia a API de demonstração (porta `3001`) e o Vite (porta `5174`), com a página em `http://127.0.0.1:5174/compras`:

```bash
node apps/backend/src/features/purchases/preview.server.js
```

Na tela `/alertas`, o botão de modo demonstração carrega dados em memória no próprio navegador, sem usar a API.

</details>

### Testes e validações

Os testes acadêmicos com `console.assert` estão descritos em [Como rodar os testes](#como-rodar-os-testes-consoleassert). Antes de pedir revisão, execute na raiz:

```bash
npm run lint
npm run format:check
npm run build
git diff --check
```

---

## Roadmap

Evoluções previstas, **ainda não implementadas**. Não fazem parte do escopo obrigatório entregue.

- **Persistência.** Montar o repository Supabase de Alertas na API e criar repositories para Compras e Fornecedores; compor o resumo do Dashboard sobre dados persistidos; registrar alertas e eventos das análises R03 e R04 com transações compartilhadas.
- **Autenticação e autorização.** Substituir as identidades demonstrativas por autenticação real, com políticas RLS restritivas antes de qualquer uso em banco compartilhado.
- **Integrações externas.** Conexão com sistemas de compras e cadastros de fornecedores, com notificações.
- **Refinamentos opcionais.** Pesquisa global com Command Palette, Matriz GUT para priorização de riscos e skeletons de carregamento padronizados entre as páginas.

---

## Documentação técnica

| Documento                                                      | Conteúdo                                                                    |
| :------------------------------------------------------------- | :-------------------------------------------------------------------------- |
| [Arquitetura](docs/architecture.md)                            | Limites e decisões arquiteturais.                                           |
| [Modelo de dados](docs/data-model.md)                          | Schema existente, modelo alvo e pendências.                                 |
| [Banco de dados](docs/banco-de-dados.md)                       | Documentação do schema e do seed.                                           |
| [Contratos HTTP](docs/api-contracts.md)                        | Endpoints, envelopes e códigos de erro.                                     |
| [Contratos entre módulos](docs/module-contracts.md)            | Interfaces públicas entre features.                                         |
| [Manual Técnico](docs/MANUAL_TECNICO.md)                       | Requisitos acadêmicos, estruturas, algoritmos, Big O, GRC e registro de IA. |
| [Arquitetura da informação](docs/information-architecture.md)  | Organização de navegação e conteúdo.                                        |
| [Especificação de interface](docs/ui-specification.md)         | Princípios e estrutura da interface.                                        |
| [Interface de Políticas e padrões](docs/policies-interface.md) | Registro técnico do catálogo consultivo e das pendências.                   |
| [Base demonstrativa](apps/backend/src/demo/README.md)          | Cenários iniciais, roteiro e restauração da sessão em memória.              |
| [Fluxos de usuário](docs/user-flows.md)                        | Navegação e feedback planejados.                                            |
| [Divisão de tarefas](docs/DIVISAO_DE_TAREFAS.md)               | Responsabilidades individuais e coletivas.                                  |
| [Onboarding](docs/ONBOARDING.md)                               | Entrada e fluxo inicial de trabalho da equipe.                              |
| [CONTRIBUTING.md](CONTRIBUTING.md)                             | Ambiente, Git, revisão e contribuição.                                      |
| [AGENTS.md](AGENTS.md)                                         | Orientações operacionais para agentes de IA.                                |
| [reviewer/](reviewer/README.md)                                | Agente de pré-revisão técnica.                                              |

---

## Equipe e contribuições

Projeto desenvolvido durante o programa DiverseDEV da [Ada Tech](https://ada.tech), em parceria com o Mercado Eletrônico. As responsabilidades abaixo seguem [docs/DIVISAO_DE_TAREFAS.md](docs/DIVISAO_DE_TAREFAS.md), que é a referência de ownership.

| Integrante                                                               | Frentes de responsabilidade                                                                                                                                                                     |
| :----------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Bruna Brozzi](https://github.com/BrunaStefany) (`@BrunaStefany`)        | Auditoria e rastreabilidade: lista ligada própria, eventos, evidências e timeline; banco de dados e Supabase.                                                                                   |
| [Eliana](https://github.com/Eliana100) (`@Eliana100`)                    | Fornecedores, GRC e riscos: autora da implementação original do módulo (cadastro, critérios inspirados na ISO 27001, dependências, DFS recursiva e R03/R04) e da frente de Políticas e Padrões. |
| [Huann Almeida](https://github.com/huannvictor) (`@huannvictor`)         | Central de alertas e revisão: fila FIFO própria, severidade, fluxo de revisão e filtros; participou da revisão da PR de Fornecedores.                                                           |
| [Julia Neves](https://github.com/junevz) (`@junevz`)                     | Compras e governança: solicitações, aprovação, atores simulados e regras R01/R02; recuperação e integração do módulo de Fornecedores, preservando os commits originais da Eliana.               |
| [Victória Maciel](https://github.com/victorialm-dev) (`@victorialm-dev`) | Arquitetura, UI/UX e integração: Design System, App Shell, Dashboard, landing e acesso demonstrativo.                                                                                           |

São responsabilidades coletivas a validação das regras, os testes com `console.assert`, a documentação de complexidade, o registro de uso de IA, a revisão de pull requests e a integração dos fluxos completos.

---

## Uso responsável de inteligência artificial

A IA é usada como apoio. Toda sugestão é revisada, validada e adaptada pela equipe antes de ser incorporada, e a equipe continua responsável pela correção, pela segurança e pela autoria do que é entregue. Contribuições individuais e uso significativo de IA são registrados neste documento e nas pull requests; a revisão independente por uma pessoa continua sendo etapa obrigatória.

### Registro de uso de IA

Registro consolidado a partir dos históricos mantidos pela equipe neste `README.md` e em [docs/MANUAL_TECNICO.md](docs/MANUAL_TECNICO.md):

| Onde a IA foi usada                                                        | O que foi aceito                                                                                                                                                                                                                                                                                                             | O que foi rejeitado ou ajustado                                                                                                                                              | Por quê e como a equipe validou                                                                                                                                                             |
| :------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Documentação inicial, escopo e arquitetura** (02/12/2026)                | Ideação inicial, consolidação de escopo, design preliminar e estrutura base de documentos.                                                                                                                                                                                                                                   | Rejeitada a ideia de motor centralizado `evaluatePolicies()` em `core`; escopo adaptado para arquitetura feature-based com Vite, Express, Supabase e divisão real da equipe. | Manter regras encapsuladas nas features responsáveis e refletir a stack real; validado contra `docs/architecture.md` e revisões em PR.                                                      |
| **Banco de dados Supabase e migrations** (03–04/12/2026)                   | Padronização em inglês `snake_case`, novas tabelas (`purchase_approvals`, `security_assessments`), constraints, FIFO, cadeia de auditoria e migration 4 (`20261204132506` para `suppliers.review_status`).                                                                                                                   | Substituída a política RLS permissiva inicial (PR #2) por RLS restritiva; ajustado backfill condicional na migration 4.                                                      | Evitar exposição indevida de dados e manter aderência ao schema alvo; validado contra `docs/data-model.md`, advisors de segurança do Supabase e consulta confirmando `DEFAULT 'pending'`.   |
| **App Shell, mascote Trace, páginas públicas e Dashboard** (03–04/12/2026) | Comparação dos mockups com o layout, navegação compartilhada, 5 variantes da Trace, páginas públicas ligadas à store demonstrativa e ajustes de nova tentativa/pluralização no Dashboard (frente de [Victória Maciel](docs/DIVISAO_DE_TAREFAS.md#victória-maciel--arquitetura-uiux-e-integração), com assistência do Codex). | Ajustado para manter dados demonstrativos separados dos dados persistidos e registrar explicitamente pendências de integração.                                               | Garantir identidade visual consistente e clareza entre demo e backend real; validado no Chrome (desktop/mobile), simulação de falhas, navegação por teclado, lint e build.                  |
| **Auditoria e rastreabilidade** (04/12/2026)                               | Lista ligada própria sem classes (`auditLinkedList.js`), serviço append-only, repositórios de `audit_events`/`evidence` e consulta HTTP do histórico.                                                                                                                                                                        | Refinado durante a revisão para alinhamento estrito ao schema v2 da PR #13 e aos contratos internos sem acesso remoto não autorizado.                                        | Garantir integridade da cadeia global de eventos e independência entre módulos; validado com revisão de código e testes `console.assert` locais.                                            |
| **Compras e governança R01/R02** (03/12/2026)                              | Alternância local de atores demonstrativos, validação de capacidades e testes das regras R01 e R02 (frente de Julia Neves).                                                                                                                                                                                                  | Ajustado para mock local da própria feature, sem simular autenticação ou permissões reais no MVP.                                                                            | Respeitar os limites do protótipo e o bloqueio HTTP `409` em R02; validado com testes locais de serviço e rotas HTTP (revisão humana independente registrada como etapa obrigatória em PR). |
| **Fornecedores: implementação original** (03/12/2026)                      | Módulo desenvolvido por Eliana (cadastro, avaliações, dependências, DFS recursiva e R03/R04); o uso de Copilot foi informado pela equipe.                                                                                                                                                                                    | Autoria original preservada nos commits; a assistência informada não foi verificada de forma independente no histórico Git.                                                  | Crédito conferido pelo histórico (`378593f`); o conteúdo foi revisado e integrado pela equipe.                                                                                              |
| **Fornecedores: recuperação, integração e PR #38** (04/12/2026)            | Recuperação e integração do módulo por Julia, com auxílio do Codex, preservando os commits de Eliana; composição HTTP, padronização de erros, serialização em memória, cliente compartilhado e testes de regressão.                                                                                                          | Não foi adotada a alternativa de substituir transações reais por uma fila local de Promises: a fila protege apenas uma instância do service.                                 | Contratos e testes locais revisados; a serialização não comprova transação Supabase nem substitui a revisão humana independente.                                                            |
| **Cenários demonstrativos e PR #44** (05/12/2026)                          | Inicializador da base em memória, correção do relógio, validação da composição, vínculo de evidências pelos contratos públicos e projeção de leitura dos alertas, com testes e documentação (auxílio do Codex).                                                                                                              | Não foram criados registros apenas para preencher indicadores; R03/R04 não geram alertas.                                                                                    | Sugestões confrontadas com os serviços existentes e testes locais; a revisão automatizada não substitui a revisão humana.                                                                   |
| **Interface de Políticas e padrões, PR #40** (04–05/12/2026)               | Comparação de referências, implementação do catálogo consultivo e verificação do consumo da API com dados sintéticos; o [registro técnico](docs/policies-interface.md) identifica as contribuições reaproveitadas e as pendências.                                                                                           | Contribuições reaproveitadas identificadas no registro técnico, sem atribuí-las ao que a IA gerou.                                                                           | Verificado contra a API com dados sintéticos; revisão humana independente continua necessária.                                                                                              |
| **Integração do Dashboard** (05/12/2026)                                   | Leitura coordenada, indicadores, consulta compartilhada com notificações e testes (auxílio do Codex), na frente de [Victória Maciel](docs/DIVISAO_DE_TAREFAS.md#victória-maciel--arquitetura-uiux-e-integração).                                                                                                             | Projeção compartilhada de evidências conciliada com a base demonstrativa (PRs #45 e #46).                                                                                    | Suítes locais de domínio, HTTP e frontend executadas pelo autor; a revisão independente pela equipe permanece pendente.                                                                     |
| **Identidade compartilhada e navegação contextual** (05/12/2026)           | Auditoria da identidade entre módulos, uso da seleção do cabeçalho em Compras e nas avaliações de Fornecedores, links de rastreabilidade e testes de regressão (auxílio do Codex; PR #48).                                                                                                                                   | Mantidos os contratos existentes, sem criar autenticação.                                                                                                                    | Validado com a suíte local; a revisão independente pela equipe permanece pendente.                                                                                                          |
| **README e identidade visual** (05/12/2026)                                | Reestruturação da apresentação, diagramas, banner com assets oficiais da Trace, capturas reais da aplicação e atualização conforme os contratos e scripts do repositório (auxílio do Claude Code).                                                                                                                           | Não foram usadas capturas de protótipos como se fossem da aplicação, nem apresentadas como entregues as funcionalidades planejadas.                                          | Conferido contra `package.json`, `docs/` e o código; revisão humana independente pendente.                                                                                                  |

---

<div align="center">

<img src="apps/frontend/src/assets/trace/acenando-feliz.svg" alt="Trace, a coruja mascote do AuditTrace, acenando" width="110">

**AuditTrace** · Procurement Risk & Compliance · _Governança em cada decisão._

</div>
