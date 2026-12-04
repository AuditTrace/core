# AuditTrace

**Procurement Risk & Compliance Intelligence** — *Governança em cada decisão.*

> Projeto Integrador (DiverseDEV / [Ada Tech](https://ada.tech) — Fundamentos de JavaScript, **Atividade Principal 2 — Um sistema com estruturas de dados**).
>
> Protótipo acadêmico em evolução; não representa um ERP, um sistema de certificação oficial nem autenticação/autorização real (`actorId` simulado).

---

## 1. Descrição do sistema

O **AuditTrace** é uma camada didática de apoio à decisão para riscos e conformidade (GRC) em compras corporativas B2B. Destina-se a públicos simulados de **analistas de compras, GRC, segurança da informação e revisores**, conectando políticas internas, segurança de fornecedores, riscos indiretos na cadeia de suprimentos e evidências de auditoria em um único fluxo:

- **Antes da contratação:** avalia critérios de segurança e dependências diretas e indiretas do fornecedor.
- **Durante a compra:** aplica regras determinísticas de aprovação e segregação de funções.
- **Após a detecção:** organiza alertas em fila para revisão, vincula evidências à trilha de auditoria e registra decisões; os campos e a obrigatoriedade de justificativa seguem as pendências documentadas.

### Regras de política (GRC)

As políticas simuladas são inspiradas em controles selecionados da ISO/IEC 27001:2022 (`A.5.3`, `A.5.19`, `A.5.21`, `A.8.15`):

| Regra | Prioridade | Comportamento | Referência | Estado na branch |
| :--- | :--- | :--- | :--- | :--- |
| **R01** | P0 | Alterar o valor aprovado invalida a aprovação anterior, exige nova aprovação e registra um alerta e um evento de auditoria. | Política interna | Integrada em `develop` |
| **R02** | P0 | Bloqueia a autoaprovação e mantém a compra pendente; persiste alerta e evento de auditoria antes de responder HTTP `409`. | `A.5.3` | Integrada em `develop` |
| **R03** | P1 | Avalia fornecedores críticos sem avaliação atual; detalhes de criticidade e suficiência da avaliação seguem pendentes de alinhamento. | `A.5.19` | Módulo em integração |
| **R04** | P1 | Analisa riscos indiretos na cadeia de fornecedores e apresenta caminho de evidência; critérios de risco seguem pendentes de alinhamento. | `A.5.21` | Módulo em integração |

### Escopo do MVP

- **P0 (Base):** pedidos e atores simulados, aprovação e alteração de valor, regras R01/R02, lista ligada, fila FIFO, evidências e revisão. Campos/estados e exigência de justificativa seguem os contratos e pendências documentados.
- **P1 (Diferencial):** fornecedores fictícios, critérios inspirados na ISO, regras R03/R04, DFS recursiva e recomendação explicável *(módulo de fornecedores ainda em integração fora de `develop`; apenas o placeholder de rota existe no frontend)*.
- **P2 (Acabamento):** interface React com dashboard, timeline de auditoria, grafo de dependências e filtros.

### Tecnologias

- **Front-end:** React, Vite, JavaScript, Tailwind CSS v4, shadcn/ui, React Router e Zustand quando necessário para estado compartilhado.
- **Back-end:** Node.js **24.19.0**, Express, JavaScript com ES Modules, Supabase/PostgreSQL.
- **Pacotes:** npm Workspaces (`apps/*`), com `package-lock.json` centralizado na raiz.

---

## 2. Estruturas de dados usadas

As regras de negócio ficam nas features responsáveis (não há motor centralizado de políticas em `core`). As estruturas acadêmicas foram implementadas em JavaScript puro, sem dependências de framework, sendo **duas delas construídas do zero utilizando apenas funções e objetos simples, sem uso de `class`**:

1. **Fila FIFO própria (do zero, sem `class`)**
   - **Onde é usada:** `apps/backend/src/features/alerts/alertQueue.js` (`createAlertQueue`), consumida pelo fluxo de alertas em `apps/backend/src/features/alerts/alertService.js`.
   - **Por que foi escolhida:** mantém os alertas aguardando revisão em ordem estrita de chegada (First-In, First-Out) usando nós ligados `{ value, next }` com ponteiros `front` e `rear` e contador `length`. Garante inserção e remoção em $O(1)$ sem realocação de índices.

2. **Lista ligada própria (do zero, sem `class`)**
   - **Onde é usada:** `apps/backend/src/features/audit/auditLinkedList.js` (`createAuditLinkedList`), utilizada como projeção em memória da cadeia sequencial append-only de eventos de auditoria (conforme schema v2 da PR #13 integrado em `develop`).
   - **Por que foi escolhida:** representa explicitamente o encadeamento cronológico imutável de eventos com ponteiros `head` e `tail` (`append` na cauda em $O(1)$ médio) combinado a um índice auxiliar `nodesById` (`Map`) para busca e validação de unicidade em $O(1)$ médio.

3. **`Map`**
   - **Onde é usada:**
     - `apps/backend/src/features/audit/auditLinkedList.js` (`nodesById`), `apps/backend/src/features/audit/auditRepository.js` (`eventsById`, `successorsByPredecessor`) e `apps/backend/src/features/audit/evidenceRepository.js` (`evidenceById`).
     - `apps/backend/src/features/alerts/inMemoryAlertRepository.js` (`alertsById`).
     - `apps/backend/src/features/purchases/repository.memory.js` (`purchases`, `approvalsByPurchaseId`) e `apps/backend/src/features/purchases/actors.demo.js` (`byId`).
     - Front-end: `apps/frontend/src/features/audit/logic/auditRecords.js`, `apps/frontend/src/features/audit/components/AuditFilters.jsx`, `apps/frontend/src/features/audit/pages/AuditPage.jsx`, `apps/frontend/src/features/dashboard/logic/dashboardSummary.js` e `apps/frontend/src/features/purchases/pages/PurchasesPage.jsx`.
   - **Por que foi escolhida:** oferece acesso por ID em $O(1)$ médio, propriedade `.size` em $O(1)$ e isolamento contra colisões com `Object.prototype`.

4. **`Set`**
   - **Onde é usada:**
     - `apps/backend/src/features/alerts/alertFilters.js` (`VALID_SORT_FIELDS`, `VALID_SORT_DIRECTIONS` e `parseFilterSet` para múltiplos filtros), `apps/backend/src/features/alerts/alertService.js` (`uniqueIds` na deduplicação de `evidenceIds`), `apps/backend/src/features/alerts/alertSeverity.js` (`VALID_SEVERITIES`) e `apps/backend/src/features/alerts/alertController.js` (`SAFE_DOMAIN_ERROR_CODES`, `SERVER_ERROR_CODES`).
     - `apps/backend/src/features/audit/auditService.js` (`AUDIT_ENTITY_TYPES` e chaves permitidas de consulta) e `apps/backend/src/features/audit/auditController.js` (`PUBLIC_ERROR_CODES`).
     - Front-end: deduplicação de IDs e filtros em `AuditFilters.jsx`, `AuditPage.jsx`, `auditRecords.js`, `auditService.js`, `DashboardPage.jsx` e `PurchasesPage.jsx`.
     - Controle de nós visitados na DFS de fornecedores *(módulo de fornecedores ainda em integração fora de `develop`)*.
   - **Por que foi escolhida:** garante verificação de pertinência e deduplicação em $O(1)$ médio.

5. **`Array`**
   - **Onde é usada:** materialização de snapshots (`toArray()` em `alertQueue.js` e `auditLinkedList.js`), listas de evidências (`evidenceIds[]`), critérios de ordenação (`DEFAULT_SORT_CRITERIA` em `alertFilters.js`), respostas HTTP e renderização de tabelas e timelines no front-end.
   - **Por que foi escolhida:** adequada para coleções ordenadas de exibição, aplicação de `.filter()` / `.sort()` sobre cópias e serialização JSON nas rotas Express.

6. **`Object`**
   - **Onde é usada:** nós das estruturas ligadas (`{ value, next }`), entidades de domínio (`Purchase`, `Alert`, `AuditEvent`, `Evidence`), dicionários imutáveis com `Object.freeze` (`SEVERITY_LEVELS` e `DEFAULT_SEVERITY_BY_POLICY` em `alertSeverity.js`; `SEVERITY_WEIGHT` em `alertFilters.js`) e APIs públicas retornadas pelas factory functions.
   - **Por que foi escolhida:** base leve e idiomática em JavaScript para estruturar registros, contratos e closures sem uso de `class`.

---

## 3. Alternativas consideradas

| Decisão adotada | Alternativa considerada | Por que a alternativa foi descartada |
| :--- | :--- | :--- |
| **Fila FIFO com nós ligados (`front`/`rear`)** em `alertQueue.js` | `Array` usando `push()` e `shift()` | `Array.shift()` custa $O(n)$ porque desloca todos os elementos restantes na memória a cada remoção; nós ligados garantem `enqueue` e `dequeue` em $O(1)$. |
| **Fila FIFO operacional + ordenação visual separada** (`alertQueue.js` + `alertFilters.js`) | Fila de prioridade (Heap) | Um Heap alteraria a ordem operacional de atendimento ($O(\log n)$ por operação) e poderia postergar indefinidamente alertas menos severos (*starvation*). Separar `filterAlerts`/`sortAlerts`/`queryAlerts` preserva a ordem justa FIFO na fila e permite múltiplas visões sem mutá-la. |
| **Lista ligada (`head`/`tail`) combinada com `Map`** em `auditLinkedList.js` | `Array` simples ou lista ligada sem índice | Um `Array` não explicita o encadeamento sequencial da trilha, e uma lista ligada pura exigiria varredura $O(n)$ para localizar eventos ou validar IDs duplicados. A combinação entrega `append` e `findById` em $O(1)$ médio preservando a cadeia. |
| **`Map`** para indexação por ID | `Array.find()` ou objeto literal (`{}`) | `Array.find()` degrada para $O(n)$ por consulta; objetos literais sofrem risco de colisão com chaves herdadas de `Object.prototype` (como `toString` ou `constructor`) e exigem $O(n)$ para contar chaves. |
| **`Set`** para deduplicação, filtros e visitados | `Array.includes()` | Usar `Array.includes()` dentro de laços degrada para $O(n^2)$ em deduplicação, validação de listas de filtros e controle de nós visitados. |

---

## 4. Recursão

1. **Leitura recursiva da lista ligada de auditoria (integrado em `develop`):**
   - **Onde:** método `toArray()` em `apps/backend/src/features/audit/auditLinkedList.js`, por meio da função interna `collect(current, accumulator)`.
   - **Caso base:** quando `current === null`, a recursão encerra e retorna `accumulator`.
   - **Passo recursivo:** insere `current.value` no acumulador (sem copiar o array a cada chamada) e chama `collect(current.next, accumulator)`.
   - **Trade-off de pilha:** como o JavaScript (V8/Node.js) não garante *tail call optimization*, a travessia consome $O(n)$ de profundidade na call stack; para volumes muito altos de eventos, pode ocorrer `RangeError` (estouro de pilha), exigindo substituição por laço `while` iterativo em produção.

2. **DFS recursiva na cadeia de fornecedores *(módulo de fornecedores ainda em integração fora de `develop`, especificado em [docs/MANUAL_TECNICO.md](docs/MANUAL_TECNICO.md))*:**
   - **Onde:** travessia do grafo de dependências entre fornecedores (`dependencies[]`) para a regra **R04** (`findRiskPaths` / função recursiva de visita).
   - **Caso base:** interrompe quando o fornecedor já consta no `Set` de visitados (prevenindo laços infinitos em ciclos), quando não possui dependências (`dependencies.length === 0`) ou quando atinge a condição de risco avaliada.
   - **Trade-off de pilha:** utiliza até $O(V)$ na call stack em cadeias profundas de terceirização, compartilhando a mesma limitação de pilha do runtime JavaScript caso o grafo cresça em profundidade.

---

## 5. Complexidade (Big O)

| Estrutura / Operação | Arquivo | Tempo | Espaço |
| :--- | :--- | :--- | :--- |
| **Fila FIFO** — `enqueue`, `dequeue`, `peek`, `size`, `isEmpty`, `clear` | `apps/backend/src/features/alerts/alertQueue.js` | $O(1)$ | $O(1)$ |
| **Fila FIFO** — `toArray` | `apps/backend/src/features/alerts/alertQueue.js` | $O(n)$ | $O(n)$ |
| **Lista ligada** — `append` | `apps/backend/src/features/audit/auditLinkedList.js` | $O(1)$ médio* | $O(1)$ por nó ($O(n)$ no índice) |
| **Lista ligada** — `findById` | `apps/backend/src/features/audit/auditLinkedList.js` | $O(1)$ médio* | $O(1)$ |
| **Lista ligada** — `getLast`, `size`, `isEmpty` | `apps/backend/src/features/audit/auditLinkedList.js` | $O(1)$ | $O(1)$ |
| **Lista ligada** — `toArray` (recursiva) | `apps/backend/src/features/audit/auditLinkedList.js` | $O(n)$ | $O(n)$ (acumulador + call stack) |
| **`Map` e `Set`** — `get`, `set`, `has`, `add`, `delete` | Nativos JS (vários módulos) | $O(1)$ médio* | $O(n)$ armazenado |
| **Filtros de alertas** — `filterAlerts` | `apps/backend/src/features/alerts/alertFilters.js` | $O(n \cdot m)$ | $O(k)$, onde $k \le n$ |
| **Ordenação de alertas** — `sortAlerts` | `apps/backend/src/features/alerts/alertFilters.js` | $O(n \log n \cdot c)$ | $O(n)$ (cópia ordenada) |
| **Consulta combinada** — `queryAlerts` | `apps/backend/src/features/alerts/alertFilters.js` | $O(n \cdot m + k \log k \cdot c)$ | $O(k)$ |
| **DFS de fornecedores** *(em integração)* — análise de cadeia | Módulo de fornecedores (`docs/MANUAL_TECNICO.md`) | $O(V + E)$ | $O(V)$ |

*\*Nota sobre `Map` e `Set`: assume implementação por tabela hash; a especificação ECMAScript exige desempenho sublinear em média, mas não garante $O(1)$ estrito no pior caso, pois colisões de hash podem degradar operações individuais para $O(n)$. Nos filtros/ordenação, $m$ representa os campos verificados na busca textual e $c$ a quantidade de critérios de ordenação.*

---

## 6. Como rodar os testes (`console.assert`)

Os testes baseados em `console.assert` executam **em silêncio** quando todas as asserções passam (código de saída `0`) e lançam uma exceção com código de saída diferente de zero quando alguma condição falha.

### Scripts definidos no `package.json`

```bash
# Testa apenas a fila FIFO feita do zero (console.assert silencioso)
npm run test:alerts-queue

# Executa toda a suíte de testes do backend (alertas, auditoria e compras)
npm run test:backend

# Executa os testes de infraestrutura (Supabase config e cliente HTTP)
npm run test:infra
```

### Execução direta dos arquivos `console.assert` disponíveis em `develop`

```bash
node apps/backend/src/features/alerts/alertQueue.test.js
node apps/backend/src/features/alerts/alertFilters.test.js
node apps/backend/src/features/alerts/alerts.test.js
node apps/backend/src/features/audit/audit.test.js
node apps/backend/src/features/purchases/service.test.js
```

> Os testes de DFS recursiva, tratamento de ciclos e regras R03/R04 passarão a compor esta lista assim que o módulo de fornecedores for integrado à branch `develop`.

---

## 7. Como clonar e instanciar o projeto

Ao clonar diretamente do GitHub, o padrão é criar uma pasta chamada `core`. Para já clonar com o nome **`AuditTrace`**, passe o nome da pasta ao final do comando `git clone`.

### Pré-requisitos

- [Git](https://git-scm.com/)
- Node.js **24.19.0** (referência em `.nvmrc` e `package.json`).
- npm **11 ou superior**, conforme `package.json`.

### Windows (PowerShell ou Prompt de Comando)

```powershell
git clone https://github.com/AuditTrace/core.git AuditTrace
cd AuditTrace
npm install
npm run dev:frontend
```

Em outro terminal, na raiz do repositório:

```powershell
npm run dev:backend
```

`npm run dev` é um atalho apenas para o frontend. Os servidores de desenvolvimento do frontend e do backend são iniciados separadamente. Consulte [CONTRIBUTING.md](CONTRIBUTING.md) para comandos, validações e fluxo de contribuição.

> Se você já tiver clonado como `core`, renomeie antes de entrar na pasta: `Rename-Item core AuditTrace` (PowerShell) ou `ren core AuditTrace` (CMD).

### Linux e macOS (Terminal)

```bash
git clone https://github.com/AuditTrace/core.git AuditTrace
cd AuditTrace
npm install
npm run dev:frontend
```

Em outro terminal, na raiz do repositório:

```bash
npm run dev:backend
```

`npm run dev` é um atalho apenas para o frontend. Os servidores de desenvolvimento do frontend e do backend são iniciados separadamente. Consulte [CONTRIBUTING.md](CONTRIBUTING.md) para comandos, validações e fluxo de contribuição.

> Se você já tiver clonado como `core`, renomeie antes de entrar na pasta: `mv core AuditTrace`.

### Documentação do projeto

- [AGENTS.md](AGENTS.md): orientações operacionais para agentes de IA.
- [CONTRIBUTING.md](CONTRIBUTING.md): ambiente e fluxo de contribuição.
- [Arquitetura](docs/architecture.md), [modelo de dados](docs/data-model.md), [contratos HTTP](docs/api-contracts.md) e [contratos entre módulos](docs/module-contracts.md).
- [Manual Técnico](docs/MANUAL_TECNICO.md): requisitos acadêmicos, estruturas, algoritmos, Big O, GRC e registro de IA.
- [Divisão de tarefas](docs/DIVISAO_DE_TAREFAS.md) e [onboarding](docs/ONBOARDING.md).

---

## 8. Registro de uso de IA

Registro consolidado a partir dos históricos mantidos pela equipe neste `README.md` e em [docs/MANUAL_TECNICO.md](docs/MANUAL_TECNICO.md):

| Onde a IA foi usada | O que foi aceito | O que foi rejeitado ou ajustado | Por quê e como a equipe validou |
| :--- | :--- | :--- | :--- |
| **Documentação inicial, escopo e arquitetura** (02/12/2026) | Ideação inicial, consolidação de escopo, design preliminar e estrutura base de documentos. | Rejeitada a ideia de motor centralizado `evaluatePolicies()` em `core`; escopo adaptado para arquitetura feature-based com Vite, Express, Supabase e divisão real da equipe. | Manter regras encapsuladas nas features responsáveis e refletir a stack real; validado contra `docs/architecture.md` e revisões em PR. |
| **Banco de dados Supabase e migrations** (03–04/12/2026) | Padronização em inglês `snake_case`, novas tabelas (`purchase_approvals`, `security_assessments`), constraints, FIFO, cadeia de auditoria e migration 4 (`20261204132506` para `suppliers.review_status`). | Substituída a política RLS permissiva inicial (PR #2) por RLS restritiva; ajustado backfill condicional na migration 4. | Evitar exposição indevida de dados e manter aderência ao schema alvo; validado contra `docs/data-model.md`, advisors de segurança do Supabase e consulta confirmando `DEFAULT 'pending'`. |
| **App Shell, mascote Trace, páginas públicas e Dashboard** (03–04/12/2026) | Comparação dos mockups com o layout, navegação compartilhada, 5 variantes da Trace, páginas públicas ligadas à store demonstrativa e ajustes de nova tentativa/pluralização no Dashboard (frente de [Victória Maciel](docs/DIVISAO_DE_TAREFAS.md#victória-maciel--arquitetura-uiux-e-integração), com assistência do Codex). | Ajustado para manter dados demonstrativos separados dos dados persistidos e registrar explicitamente pendências de integração. | Garantir identidade visual consistente e clareza entre demo e backend real; validado no Chrome (desktop/mobile), simulação de falhas, navegação por teclado, lint e build. |
| **Auditoria e rastreabilidade** (04/12/2026) | Lista ligada própria sem classes (`auditLinkedList.js`), serviço append-only, repositórios de `audit_events`/`evidence` e consulta HTTP do histórico. | Refinado durante a revisão para alinhamento estrito ao schema v2 da PR #13 e aos contratos internos sem acesso remoto não autorizado. | Garantir integridade da cadeia global de eventos e independência entre módulos; validado com revisão de código e testes `console.assert` locais. |
| **Compras e governança R01/R02** (03/12/2026) | Alternância local de atores demonstrativos, validação de capacidades e testes das regras R01 e R02 (frente de Julia Neves). | Ajustado para mock local da própria feature, sem simular autenticação ou permissões reais no MVP. | Respeitar os limites do protótipo e o bloqueio HTTP `409` em R02; validado com testes locais de serviço e rotas HTTP (revisão humana independente registrada como etapa obrigatória em PR). |

---

## Contribuidores

Projeto desenvolvido durante o programa DiverseDEV da [Ada Tech](https://ada.tech):

- [Bruna Brozzi](https://github.com/BrunaStefany) (`@BrunaStefany`)
- [Eliana](https://github.com/Eliana100) (`@Eliana100`)
- [Huann Almeida](https://github.com/huannvictor) (`@huannvictor`)
- [Julia Neves](https://github.com/junevz) (`@junevz`)
- [Victória Maciel](https://github.com/victorialm-dev) (`@victorialm-dev`)
