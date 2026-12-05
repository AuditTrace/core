# AuditTrace

**Procurement Risk & Compliance Intelligence** — *Governança em cada decisão.*

> Projeto Integrador (DiverseDEV / [Ada Tech](https://ada.tech) — Fundamentos de JavaScript).  
> Protótipo acadêmico em evolução; não representa um ERP nem um sistema de certificação oficial.

## Sobre o projeto

O **AuditTrace** é uma camada didática de apoio à decisão para auditoria de compras corporativas B2B. O sistema conecta políticas internas, segurança de fornecedores, riscos indiretos na cadeia de suprimentos e evidências de revisão em um único fluxo:

- **Antes da contratação:** avalia critérios de segurança e dependências diretas e indiretas do fornecedor.
- **Durante a compra:** aplica regras de aprovação e segregação de funções.
- **Após a detecção:** organiza alertas em fila para revisão, vincula evidências e registra decisões; os campos e a obrigatoriedade de justificativa seguem as pendências documentadas.

## Regras de política (GRC)

As políticas simuladas são inspiradas em controles selecionados da ISO/IEC 27001:2022 (`A.5.3`, `A.5.19`, `A.5.21`, `A.8.15`):

| Regra | Prioridade | Comportamento | Referência |
| :--- | :--- | :--- | :--- |
| **R01** | P0 | Alterar o valor aprovado invalida a aprovação anterior, exige nova aprovação e registra um alerta e um evento de auditoria. | Política interna |
| **R02** | P0 | Bloqueia a autoaprovação e mantém a compra pendente; persiste alerta e evento de auditoria antes de responder HTTP `409`. | A.5.3 |
| **R03** | P1 | Avalia fornecedores críticos sem avaliação atual; detalhes de criticidade e suficiência da avaliação seguem pendentes de alinhamento. | A.5.19 |
| **R04** | P1 | Analisa riscos indiretos na cadeia de fornecedores e apresenta caminho de evidência; critérios de risco seguem pendentes de alinhamento. | A.5.21 |

## Estruturas de dados e algoritmos

As regras ficam nas features responsáveis. `core` é reservado a contratos e mecanismos genuinamente compartilhados; não é um motor central de políticas. As estruturas e algoritmos acadêmicos são implementados em JavaScript, sem dependências de framework, e testados com `console.assert`:

- **Lista ligada própria (sem classes):** armazena o histórico global de eventos em ordem de sequência, conforme o schema da PR #13 integrado em `develop`. `append` usa referência de cauda em $O(1)$ médio; busca por ID usa `Map` em $O(1)$ médio; leitura recursiva com acumuladora materializa o histórico em $O(n)$ de tempo e espaço.
- **Fila FIFO:** organiza os alertas aguardando revisão ($O(1)$ para enfileirar e desenfileirar).
- **Map e Set:** indexam pedidos, fornecedores e alertas por ID, além de garantir unicidade e controle de visitados ($O(1)$ médio).
- **DFS recursiva:** percorre o grafo de dependências de fornecedores para identificar riscos indiretos e evitar ciclos ($O(V + E)$).

## Escopo do MVP

- **P0 (Base):** pedidos e atores simulados, aprovação e alteração de valor, regras R01/R02, lista ligada, fila FIFO, evidências e revisão. Campos/estados e exigência de justificativa seguem os contratos e pendências documentados.
- **P1 (Diferencial):** fornecedores fictícios, critérios inspirados na ISO, regras R03/R04, DFS recursiva e recomendação explicável.
- **P2 (Acabamento):** interface React com dashboard, timeline de auditoria, grafo de dependências e filtros.

## Tecnologias

- **Front-end:** React, Vite, JavaScript, Tailwind CSS v4, shadcn/ui, React Router e Zustand quando necessário para estado compartilhado.
- **Back-end:** Node.js 24, Express, JavaScript com ES Modules, Supabase/PostgreSQL.
- **Pacotes:** npm Workspaces, com `package-lock.json` centralizado na raiz.

## Como clonar e instanciar o projeto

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

## Registro de IA e decisões

- Apoio inicial de IA utilizado para ideação, consolidação de escopo e design preliminar, sujeito à revisão, validação técnica e adaptação contínua pela equipe durante a implementação.
- Uso de IA na reformulação do App Shell para comparar os mockups com o layout, implementar a navegação compartilhada e registrar as aplicações previstas da Trace.
- Uso de IA na consolidação das cinco variantes da Trace, na integração ao popover, ao componente de estado vazio e à página 404 e na validação em desktop e mobile.
- Uso de IA na implementação das páginas públicas a partir do protótipo aprovado, na integração da seleção demonstrativa à store existente e na verificação visual e de navegação no navegador. A frente de arquitetura, UI/UX e integração é atribuída conforme a [divisão de tarefas](docs/DIVISAO_DE_TAREFAS.md#victória-maciel--arquitetura-uiux-e-integração).
- Uso de IA na interface de Políticas e padrões para comparar referências, implementar o catálogo consultivo e verificar o consumo da API com dados sintéticos. O [registro técnico da interface](docs/policies-interface.md) identifica as contribuições reaproveitadas e as pendências de integração.
- Uso de IA para conciliar o Dashboard com a base demonstrativa integrada, verificar a projeção compartilhada de evidências e executar as suítes locais de integração.

## Contribuidores

Projeto desenvolvido durante o programa DiverseDEV da [Ada Tech](https://ada.tech):

- [Bruna Brozzi](https://github.com/BrunaStefany) (`@BrunaStefany`)
- [Eliana](https://github.com/Eliana100) (`@Eliana100`)
- [Huann Almeida](https://github.com/huannvictor) (`@huannvictor`)
- [Julia Neves](https://github.com/junevz) (`@junevz`)
- [Victória Maciel](https://github.com/victorialm-dev) (`@victorialm-dev`)
