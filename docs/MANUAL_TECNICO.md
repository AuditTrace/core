# Manual Técnico — AuditTrace

Modelo de referência técnica consolidando estruturas de dados, complexidade Big O, contratos de domínio, regras GRC (ISO/IEC 27001:2022), plano de testes e registro de IA.

> [!NOTE]
> Referência acadêmica e de GRC. Interfaces HTTP são definidas em [api-contracts.md](api-contracts.md), interfaces internas em [module-contracts.md](module-contracts.md), arquitetura em [architecture.md](architecture.md) e dados em [data-model.md](data-model.md). Exemplos ou propostas deste manual não substituem esses contratos nem tornam decisões pendentes definitivas.

---

## 1. Estruturas de Dados e Complexidade (Big O)

Estruturas e algoritmos acadêmicos devem funcionar em JavaScript puro, sem dependências de React, para serem testáveis diretamente. As regras ficam nas features responsáveis; `core` é reservado a contratos e mecanismos genuinamente compartilhados, não a um motor centralizado de políticas.

| Estrutura                | Uso no Projeto                                                         | Complexidade Principal                                                                                                                  | Observações                                                                                                                                                                       |
| :----------------------- | :--------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Map**                  | Indexação de pedidos, fornecedores e alertas por ID                    | $O(1)$ médio*                                                                                                                           | *Assumindo tabela hash; ECMAScript não garante $O(1)$.                                                                                                                            |
| **Set**                  | IDs únicos e controle de nós visitados na DFS                          | $O(1)$ médio*                                                                                                                           | Evita ciclos e duplicidades.                                                                                                                                                      |
| **Lista ligada própria** | Projeção em memória do histórico global de auditoria (`head` e `tail`) | `append` na cauda: $O(1)$ médio <br> Busca por ID com `Map`: $O(1)$ médio <br> Leitura recursiva com acumuladora: $O(n)$ tempo e espaço | Implementada do zero com funções e objetos, sem classes. A leitura recursiva usa acumuladora; `Map` mantém índice por ID. O schema v2 define uma única raiz global para a cadeia. |
| **Fila FIFO**            | Alertas aguardando revisão                                             | Enfileirar / desenfileirar: $O(1)$                                                                                                      | Implementada com nós ligados ou índices (evitar `Array.shift()` como operação central).                                                                                           |
| **Array / Object**       | Políticas, critérios e listagens                                       | Varredura: $O(n)$                                                                                                                       | Uso geral para coleções pequenas e iterações.                                                                                                                                     |

### Algoritmo de Risco na Cadeia de Fornecedores (`DFS`)

- **Representação:** listas de adjacência (`dependencies[]` em cada fornecedor).
- **Funcionamento:** busca em profundidade (`DFS`) recursiva, visitando cada fornecedor uma única vez com `Set` e registrando predecessores para reconstruir o caminho até o risco e evitar ciclos.
- **Complexidade:** $O(V + E)$ em tempo e $O(V)$ em espaço auxiliar (onde $V$ são fornecedores e $E$ são dependências).

---

## 2. Entidades de referência e proposta de avaliação

Os campos abaixo são exemplos acadêmicos para discussão, não um schema, interface HTTP ou contrato interno aprovado. Consulte `docs/data-model.md` para o schema existente e o modelo alvo proposto e `docs/module-contracts.md` para as funções públicas entre features.

### Entidades Mínimas

| Entidade     | Campos Essenciais                                                                         |
| :----------- | :---------------------------------------------------------------------------------------- |
| `User`       | `id`, `name`, `roles`                                                                     |
| `Purchase`   | `id`, `requesterId`, `supplierId`, `amountCents`, `approvedAmountCents`, `approvalStatus` |
| `Supplier`   | `id`, `name`, `criticality`, `riskLevel`, `dependencies[]`, `assessment`                  |
| `AuditEvent` | `id`, `type`, `entityId`, `actorId`, `timestamp`, `payload`                               |
| `Alert`      | `id`, `policyId`, `entityId`, `severity`, `evidenceIds[]`, `status`, `blocking`, `review` |
| `Review`     | `reviewerId`, `decision`, `justification`, `timestamp`, `evidenceIds[]`                   |

### Rascunho não normativo de avaliação de políticas

`evaluatePolicies(event, context)` é somente uma ideia registrada durante a exploração do domínio; **não é uma função pública aprovada nem define um motor centralizado**. Se for útil como pseudocódigo, poderia receber evento e estado e produzir resultados candidatos contendo:

- `policyId`, `violated`, `severity`, `blocking`, `evidenceIds`, `affectedEntities` e `recommendation`.

Regras e efeitos permanecem nas features responsáveis. Não inferir que R03/R04 bloqueiam operações a partir do campo candidato `blocking`.

### Invariantes e escolhas ainda pendentes

- IDs únicos e referências existentes.
- Valor da API representado em centavos inteiros (`amountCents`); aceitar zero e limite máximo ainda precisam de validação.
- Aprovação sempre vinculada ao valor vigente.
- Obrigatoriedade e conteúdo de justificativa ao registrar revisão ainda precisam de validação.
- Evidências referenciando eventos reais (incluindo tentativas bloqueadas).

---

## 3. Mapeamento GRC (Políticas × ISO/IEC 27001:2022)

> Políticas didáticas inspiradas em controles selecionados da ISO/IEC 27001:2022; não representam certificação oficial.

| Regra   | Prioridade | Condição e Resposta                                                                                                                                                                 | Controle de Referência                             |
| :------ | :--------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------- |
| **R01** | P0         | Alterar valor aprovado invalida a aprovação anterior, exige nova aprovação e registra alerta e evento de auditoria.                                                                 | Política interna                                   |
| **R02** | P0         | Bloquear autoaprovação, manter a compra pendente e persistir alerta e evento da tentativa antes da resposta HTTP `409`.                                                             | `A.5.3` (Segregação de funções)                    |
| **R03** | P1         | A hipótese inicial considera fornecedor crítico sem avaliação atual (ausente ou vencida) e gera alerta consultivo. Criticidade, suficiência e validade detalhadas seguem pendentes. | `A.5.19` (Segurança nas relações com fornecedores) |
| **R04** | P1         | Analisar risco indireto na cadeia com DFS recursiva, tratamento de ciclos e caminho de evidência. Critério de risco e semântica das dependências seguem pendentes.                  | `A.5.21` (Cadeia de fornecimento de TIC)           |

- **Trilha de auditoria:** inspirada em `A.8.15` (registros de eventos).

---

## 4. Plano de Testes Mínimos (`console.assert`)

- **Estruturas:** lista vazia, inserção, ordem e atualização de `tail`; fila vazia e comportamento FIFO.
- **Integridade:** rejeição de ID duplicado; teste de revisão sem justificativa somente se a equipe aprovar essa exigência.
- **Políticas:**
  - `R02`: bloqueio de autoprovação, persistência de alerta/auditoria e resposta HTTP `409` posterior.
  - `R01`: alteração de valor aprovado invalidando aprovação vigente e registrando alerta/auditoria.
  - `R03`: casos candidatos de avaliação ausente/vencida após alinhamento dos critérios.
  - `R04`: DFS com dependências e ciclos; condição de risco após alinhamento.
- **Fluxo regular:** operação válida concluída sem geração indevida de alertas.

---

## 5. Registro de Uso de IA (Modelo)

| Data         | Módulo / Etapa                   | Sugestão da IA                                                                                                                                             | Decisão                         | Motivo e Validação pela Equipe                                                                              |
| :----------- | :------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------ | :---------------------------------------------------------------------------------------------------------- |
| 02/12/2026   | Documentação inicial             | Consolidação de escopo, arquitetura e modelos de docs                                                                                                      | Ajustado                        | Adaptado pela equipe para refletir Vite, Supabase e divisão real de tarefas.                                |
| 03/12/2026   | Banco de dados (Supabase)        | Padronização em inglês `snake_case`, novas tabelas (`purchase_approvals`, `security_assessments`), constraints, FIFO, cadeia de auditoria e RLS restritiva | Ajustado                        | Validado contra `docs/data-model.md`, advisors de segurança do Supabase e decisões confirmadas pela equipe. |
| 04/12/2026   | Banco de dados (revisão)         | Migration 4 para `suppliers.review_status`, backfill condicional e conciliação da documentação do schema aplicado                                          | Ajustado                        | Aplicada no Supabase `audittrace` como `20261204132506`; consulta confirmou `DEFAULT 'pending'`.            |
| 04/12/2026   | Dashboard / revisão independente | Codex auxiliou na nova tentativa, na pluralização dos rótulos e no registro das pendências de integração.                                                  | Aplicado na cópia de trabalho   | Validação local em Chrome com falhas simuladas, preservação da aba e identidade, rótulos e teclado.         |
| 04/12/2026   | Auditoria e rastreabilidade      | Implementação da lista ligada, serviço append-only, repositórios para `audit_events`/`evidence` e consulta HTTP do histórico.                              | Ajustado                        | Código e testes `console.assert` revisados localmente; integração remota não executada.                     |
| 03/12/2026 | Compras (Julia) | Alternância local de atores demonstrativos, validação de capacidades e testes R01/R02 | Ajustado para mock da feature | Testes locais de serviço e HTTP; revisão humana independente ainda pendente. |
| _DD/MM/AAAA_ | _Ex.: Lista ligada_              | _..._                                                                                                                                                      | _Aceito / Rejeitado / Ajustado_ | _Testado com `console.assert` e revisado em PR._                                                            |

**Contribuição individual.** Victória Maciel implementou o Dashboard demonstrativo e os testes de agregação em `feat/dashboard`. Os ajustes desta revisão foram preparados com assistência do Codex.

Responsabilidades individuais e coletivas estão em [DIVISAO_DE_TAREFAS.md](DIVISAO_DE_TAREFAS.md). O fluxo de onboarding está em [ONBOARDING.md](ONBOARDING.md).
