# AuditTrace

**Procurement Risk & Compliance Intelligence** — *Governança em cada decisão.*

> Projeto Integrador (DiverseDEV / [Ada Tech](https://ada.tech) — Fundamentos de JavaScript).  
> Protótipo acadêmico em evolução; não representa um ERP nem um sistema de certificação oficial.

## Sobre o projeto

O **AuditTrace** é uma camada didática de apoio à decisão para auditoria de compras corporativas B2B. O sistema conecta políticas internas, segurança de fornecedores, riscos indiretos na cadeia de suprimentos e evidências de revisão em um único fluxo:

- **Antes da contratação:** avalia critérios de segurança e dependências diretas e indiretas do fornecedor.
- **Durante a compra:** aplica regras de aprovação e segregação de funções.
- **Após a detecção:** organiza alertas em fila para revisão, vincula evidências e registra decisões justificadas.

## Regras de política (GRC)

As políticas simuladas são inspiradas em controles selecionados da ISO/IEC 27001:2022 (`A.5.3`, `A.5.19`, `A.5.21`, `A.8.15`):

| Regra | Prioridade | Comportamento | Referência |
| :--- | :--- | :--- | :--- |
| **R01** | P0 | Alterar um valor já aprovado invalida a aprovação anterior e exige nova aprovação. | Política interna |
| **R02** | P0 | Impede que o solicitante aprove o próprio pedido, mantendo pendência e registrando a tentativa. | A.5.3 |
| **R03** | P1 | Gera alerta e encaminha para revisão quando um fornecedor crítico não possui avaliação suficiente. | A.5.19 |
| **R04** | P1 | Detecta dependência direta ou indireta crítica na cadeia de fornecedores, registrando caminho e evidências. | A.5.21 |

## Estruturas de dados e algoritmos

A lógica central (`core`) é implementada em JavaScript puro, sem dependências de framework, para permitir testes diretos com `console.assert`:

- **Lista ligada própria (sem classes):** armazena o histórico de eventos por pedido (`append` na cauda em $O(1)$ e leitura recursiva em $O(n)$).
- **Fila FIFO:** organiza os alertas aguardando revisão ($O(1)$ para enfileirar e desenfileirar).
- **Map e Set:** indexam pedidos, fornecedores e alertas por ID, além de garantir unicidade e controle de visitados ($O(1)$ médio).
- **DFS recursiva:** percorre o grafo de dependências de fornecedores para identificar riscos indiretos e evitar ciclos ($O(V + E)$).

## Escopo do MVP

- **P0 (Base):** pedidos e usuários fictícios em memória, aprovação e alteração de valor, regras R01/R02, lista ligada, fila FIFO, evidências e revisão justificada.
- **P1 (Diferencial):** fornecedores fictícios, critérios inspirados na ISO, regras R03/R04, DFS recursiva e recomendação explicável.
- **P2 (Acabamento):** interface React com dashboard, timeline de auditoria, grafo de dependências e filtros.

## Tecnologias

- **Front-end:** Vite (React)
- **Back-end:** Supabase

## Como clonar e instanciar o projeto

Ao clonar diretamente do GitHub, o padrão é criar uma pasta chamada `core`. Para já clonar com o nome **`AuditTrace`**, passe o nome da pasta ao final do comando `git clone`.

### Pré-requisitos

- [Git](https://git-scm.com/)
- [Node.js](https://nodejs.org/) (versão LTS recomendada)

### Windows (PowerShell ou Prompt de Comando)

```powershell
git clone https://github.com/AuditTrace/core.git AuditTrace
cd AuditTrace
npm install
npm run dev
```

> Se você já tiver clonado como `core`, renomeie antes de entrar na pasta: `Rename-Item core AuditTrace` (PowerShell) ou `ren core AuditTrace` (CMD).

### Linux e macOS (Terminal)

```bash
git clone https://github.com/AuditTrace/core.git AuditTrace
cd AuditTrace
npm install
npm run dev
```

> Se você já tiver clonado como `core`, renomeie antes de entrar na pasta: `mv core AuditTrace`.

> [!NOTE]
> Os comandos `npm install` e `npm run dev` passam a valer assim que a base em Vite for inicializada no repositório.

## Registro de IA e decisões

- Apoio inicial de IA utilizado para ideação, consolidação de escopo e design preliminar, sujeito à revisão, validação técnica e adaptação contínua pela equipe durante a implementação.

## Contribuidores

Projeto desenvolvido durante o programa DiverseDEV da [Ada Tech](https://ada.tech):

- [Bruna Brozzi](https://github.com/BrunaStefany) (`@BrunaStefany`)
- [Eliana](https://github.com/Eliana100) (`@Eliana100`)
- [Huann Almeida](https://github.com/huannvictor) (`@huannvictor`)
- [Julia Neves](https://github.com/junevz) (`@junevz`)
- [Victória Maciel](https://github.com/victorialm-dev) (`@victorialm-dev`)
