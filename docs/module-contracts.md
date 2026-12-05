# Contratos entre módulos do AuditTrace

**Status:** proposta para desenvolvimento paralelo, com as superfícies de auditoria implementadas nesta branch. Este documento descreve contratos internos do backend; métodos HTTP, payloads públicos e códigos HTTP permanecem em [api-contracts.md](./api-contracts.md). Limites e decisões técnicas ficam em [architecture.md](./architecture.md), regras e requisitos acadêmicos em [MANUAL_TECNICO.md](./MANUAL_TECNICO.md), e ownership em [DIVISAO_DE_TAREFAS.md](./DIVISAO_DE_TAREFAS.md). Assinaturas e campos marcados como candidatos precisam de alinhamento antes de serem tratados como definitivos.

## Convenções compartilhadas

- Implementação em JavaScript/ES Modules, com funções e objetos simples. As estruturas acadêmicas não usam classes.
- IDs são strings opacas. Valores monetários atravessam a API como inteiros `amountCents`; repositories fazem a conversão precisa para `numeric(12,2)` no PostgreSQL.
- Funções que acessam persistência retornam `Promise`. Algoritmos puros, incluindo DFS, podem ser síncronos.
- Sucesso retorna o objeto indicado na assinatura. Erros esperados são objetos `Error` simples com `code` estável e, quando útil, `details`; não é necessário criar uma hierarquia de erros.
- Códigos internos candidatos: `VALIDATION_ERROR`, `NOT_FOUND`, `CONFLICT`, `SELF_APPROVAL_FORBIDDEN`, `PERSISTENCE_ERROR` e `INTERNAL_ERROR`. O controller mapeia-os ao envelope e aos códigos HTTP de [api-contracts.md](./api-contracts.md). O erro R02 só é comunicado depois que alerta e auditoria tiverem sido persistidos.
- Parâmetros, propriedades e retornos internos usam nomes em inglês. As interfaces públicas de cada feature ficam em `features/<feature>/index.js`, documentadas com JSDoc.
- Cada feature possui seus repositories junto à própria feature. Repositories ocultam o schema atual da PR #2 e o schema inglês alvo, que ainda está em ajuste.

## Superfícies públicas propostas

As entradas marcadas como `{ filters }`, `reason?` ou `justification?` têm campos opcionais; listas de filtros e obrigatoriedade dos campos ainda precisam de definição. `Purchase`, `Supplier`, `Approval`, `Assessment`, `Alert`, `AuditEvent`, `Evidence` e `Policy` são objetos simples documentados em JSDoc, não classes.

### Compras e governança (`purchases`)

| Função                                                       | Parâmetros e retorno                                                                                                                                     | Erros, efeitos e dependências                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createPurchase(input)`                                      | `input`: `{ requesterId, supplierId, amountCents, description?, businessJustification? }`; retorna `Promise<Purchase>`.                                  | `VALIDATION_ERROR`, `NOT_FOUND`, `PERSISTENCE_ERROR`. Cria compra. Usa `purchaseRepository`; fornecedor opcional e aceitação de zero estão pendentes.                                                                                                                                       |
| `getPurchase({ purchaseId })`                                | Retorna `Promise<Purchase>`.                                                                                                                             | `NOT_FOUND`, `PERSISTENCE_ERROR`. Somente leitura; usa `purchaseRepository`.                                                                                                                                                                                                                |
| `listPurchases({ filters } = {})`                            | Retorna `Promise<Purchase[]>`.                                                                                                                           | `VALIDATION_ERROR`, `PERSISTENCE_ERROR`. Somente leitura; filtros/estados precisam de alinhamento.                                                                                                                                                                                          |
| `changePurchaseAmount({ purchaseId, actorId, amountCents })` | Retorna `Promise<{ purchase, invalidatedApproval?, alert?, auditEvent? }>`; partes de R01 podem ser nulas quando não houve aprovação válida a invalidar. | `NOT_FOUND`, `VALIDATION_ERROR`, `CONFLICT`, `PERSISTENCE_ERROR`. R01 atualiza valor, invalida aprovação, cria alerta e evento de auditoria. Depende de repositórios de compras/aprovações e das superfícies públicas de alertas/auditoria. A estratégia transacional final segue pendente. |
| `approvePurchase({ purchaseId, actorId })`                   | Retorna `Promise<{ purchase, approval }>` quando aprovada.                                                                                               | `NOT_FOUND`, `VALIDATION_ERROR`, `CONFLICT`, `PERSISTENCE_ERROR`. Em autoaprovação, persiste alerta e evento e então comunica `SELF_APPROVAL_FORBIDDEN`, com IDs desses registros em `details`; não cria aprovação válida. Depende de compras, aprovações, alertas e auditoria.             |
| `rejectPurchase({ purchaseId, actorId, reason? })`           | Retorno candidato: `Promise<{ purchase, decision, auditEvent? }>`.                                                                                       | `NOT_FOUND`, `VALIDATION_ERROR`, `CONFLICT`, `PERSISTENCE_ERROR`. Registra a rejeição por meio do fluxo de compras. Campos obrigatórios, estado resultante, formato da decisão e exigência de evento dependem de aprovação. Não pressupõe alerta nem adiciona regra de negócio.             |

`approvePurchase` representa a decisão de aprovar; não implica um processo separado de solicitação. Um eventual endpoint ou caso de uso de solicitação só será adicionado se a equipe definir esse fluxo.

### Fornecedores, GRC e políticas (`suppliers`, `policies`)

| Função                                                                         | Parâmetros e retorno                                                                                   | Erros, efeitos e dependências                                                                                                                                                               |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `listSuppliers()`                                                              | Retorna `Promise<Supplier[]>` com avaliação e risco derivados.                                         | Leitura do repository em memória de demonstração; sem filtros.                                                                                                                              |
| `getSupplier({ supplierId })`                                                  | Retorna `Promise<Supplier>`.                                                                           | `VALIDATION_ERROR`, `NOT_FOUND`. Leitura somente.                                                                                                                                           |
| `createSupplier(input)` / `updateSupplier(input)` / `deleteSupplier(input)`    | Criam, atualizam dados cadastrais/criticidade ou excluem fornecedor.                                   | `VALIDATION_ERROR`, `NOT_FOUND`, `CONFLICT` (exclusão com dependência recebida).                                                                                                            |
| `recordSecurityAssessment(input)`                                              | `{ supplierId, assessorId?, assessedAt, expiresAt, criteria }`; atualiza histórico, score e riskLevel. | `VALIDATION_ERROR`, `NOT_FOUND`. Todos os cinco critérios booleanos são obrigatórios; validade deve ser posterior à data da avaliação.                                                      |
| `addDependency(input)` / `removeDependency(input)`                             | Adiciona/remove aresta dirigida `{ supplierId, relatedSupplierId, relationType? }`.                    | `VALIDATION_ERROR`, `NOT_FOUND`, `CONFLICT`. IDs precisam existir; não permite autorrelação/duplicata, mas ciclos entre fornecedores distintos são aceitos e reportados.                    |
| `analyzeSupplierDependencies({ supplierId })`                                  | Retorna `{ supplierId, dependencies, riskFindings: [{ riskSupplierId, riskLevel, path }], cycles }`.   | `NOT_FOUND`. Somente leitura; DFS recursiva sobre dependências dirigidas. Um caminho por fornecedor de risco, ciclos fechados.                                                              |
| `findRiskPaths({ rootSupplierId, suppliers, dependencies, riskySupplierIds })` | Algoritmo puro síncrono; retorna `{ riskFindings, cycles }`.                                           | Não acessa módulos externos nem grava. Detecta ciclos; complexidade de travessia `O(V + E)`, além de `O(P)` para materializar caminhos/ciclos de tamanho total `P`; espaço auxiliar `O(V)`. |
| `runSupplierRiskChecks({ supplierId })`                                        | Retorna `Promise<{ supplierId, findings, cycles }>` com achados consultivos R03/R04.                   | `VALIDATION_ERROR`, `NOT_FOUND`. Não persiste alertas ou eventos: os módulos de Alertas, Auditoria e schema já existem, mas esta composição de Fornecedores ainda não os integra.           |
| `listPolicies()`                                                               | Retorna `Promise<Policy[]>` para R01–R04.                                                              | Catálogo de leitura; não executa código armazenado como política.                                                                                                                           |

Na implementação demonstrativa de Fornecedores, todas as operações públicas do service retornam `Promise`, inclusive cadastro, edição, exclusão, avaliações, dependências, análise e verificações R03/R04. A única exceção é o algoritmo puro `findRiskPaths`, que permanece síncrono. As mutações são serializadas por instância do service; essa proteção não equivale a transação entre processos ou persistência Supabase. A API principal monta uma única instância em memória sob `/api/suppliers` e `/api/policies`, identificada pelo cabeçalho `X-AuditTrace-Persistence: memory-demo`. Erros esperados seguem `VALIDATION_ERROR` (400), `NOT_FOUND` (404) e `CONFLICT` (409); erros inesperados usam o handler HTTP compartilhado.

No demo integrado, Compras consulta essa mesma instância. O adaptador converte a assinatura `getSupplier(id)` de Compras em `getSupplier({ supplierId })` e devolve `null` apenas para `NOT_FOUND`, preservando o erro `SUPPLIER_NOT_FOUND` do cadastro. A exclusão recebe `hasPurchaseForSupplier` para consultar o repository de Compras. A fila compartilhada cobre as operações chamadas pelos routers. As consultas internas usam diretamente as dependências para evitar reentrada na fila.

### Alertas, fila e revisão (`alerts`)

| Função                                                         | Parâmetros e retorno                                                                                                                                | Erros, efeitos e dependências                                                                                                                                                                                                                     |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createAlert(input, { transaction? } = {})`                    | Entrada candidata: `{ policyCode, subjectId, subjectType?, subjectName?, title, description?, severity?, evidenceIds? }`; retorna `Promise<Alert>`. | `VALIDATION_ERROR`, `PERSISTENCE_ERROR`. Persiste alerta e enfileira após confirmação. Campos e estados permitidos não estão aprovados. Pode receber contexto transacional opaco de quem coordena o caso de uso.                                  |
| `listAlerts({ filters } = {})`                                 | Retorna `Promise<Alert[]>`.                                                                                                                         | `VALIDATION_ERROR`, `PERSISTENCE_ERROR`. Filtros de leitura não alteram FIFO.                                                                                                                                                                     |
| `peekNextAlert()`                                              | Retorna `Promise<Alert>` ou `null`.                                                                                                                 | Erro de persistência se não puder carregar/reidratar. Não remove da fila.                                                                                                                                                                         |
| `getReviewQueueSnapshot()`                                     | Retorna `Promise<{ count: number, head: Alert \| null }>`.                                                                                          | A composição executa a leitura do início ao fim no mesmo coordenador de gravações. Reutiliza `peekNextAlert` e a visão da fila existente.                                                                                                         |
| `reviewAlert({ alertId, actorId, decision?, justification? })` | Retorno candidato: `Promise<{ alert, auditEvent }>`; formato final depende das decisões pendentes.                                                  | `NOT_FOUND`, `VALIDATION_ERROR`, `CONFLICT`, `PERSISTENCE_ERROR`. Persiste revisão e evento e atualiza FIFO após confirmação. Restrição a revisar apenas a cabeça, estados, decisão e justificativa obrigatória não são definidos neste contrato. |

### Banco, auditoria e evidências (`audit`)

| Função                                                  | Parâmetros e retorno                                                                                                                                  | Erros, efeitos e dependências                                                                                                                                                                                               |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `appendAuditEvent(input, { transaction? } = {})`        | Entrada: `{ eventType, actorId?, entityType, entityId, relatedPolicyCode?, correlationId?, details?, evidenceData? }`; retorna `Promise<AuditEvent>`. | `VALIDATION_ERROR`, `NOT_FOUND`, `PERSISTENCE_ERROR`. Gera ID textual, liga ao último evento global e atualiza a lista ligada somente após a inserção confirmar. O adapter Supabase atual não aceita contexto transacional. |
| `listAuditEvents({ purchaseId?, supplierId?, order? })` | Retorna `Promise<AuditEvent[]>`; `order` aceita `asc` ou `desc` e assume `asc`.                                                                       | `VALIDATION_ERROR`, `PERSISTENCE_ERROR`. Reidrata a lista da persistência e filtra por entidade; `purchaseId` e `supplierId` são mutuamente exclusivos.                                                                     |
| `createEvidence(input, { transaction? } = {})`          | Entrada: `{ alertId?, auditEventId?, title, externalReference? }`; retorna `Promise<Evidence>`.                                                       | `VALIDATION_ERROR`, `NOT_FOUND`, `PERSISTENCE_ERROR`. Persiste em `evidence`; exige ao menos um vínculo. O adapter Supabase atual não aceita contexto transacional.                                                         |
| `listEvidence({ alertId?, auditEventId? })`             | Retorna `Promise<Evidence[]>`.                                                                                                                        | `VALIDATION_ERROR`, `PERSISTENCE_ERROR`. Somente leitura, com filtros opcionais.                                                                                                                                            |

Os repositories desta feature mapeiam as colunas de `audit_events` e `evidence` definidas no schema v2 da PR #13, já integrado em `develop`. Esta feature não executou SQL no Supabase remoto. A implementação segue a cadeia global exigida por `audit_events_single_root_idx` e pela unicidade de `previous_event_id`; confirmar esse escopo com os consumidores antes de alterar o contrato. A restrição do schema impede ramificações no banco; concorrência entre processos requer coordenação transacional ainda não implementada.

`transaction` é um contexto interno opaco, não payload HTTP. Seu formato e mecanismo concreto só serão definidos quando a estratégia Supabase/PostgreSQL for decidida; este documento não fixa RPC, driver ou outra implementação.

### Dashboard e composição (`dashboard`)

| Função                  | Parâmetros e retorno                                                                 | Erros, efeitos e dependências                                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `getDashboardSummary()` | Retorna `Promise<DashboardSummary>` conforme [api-contracts.md](./api-contracts.md). | Consulta `listPurchases`, `listSuppliers`, `listPolicies`, `listAuditEvents` e a mesma projeção `listAlerts` usada pelas rotas da Central. Propaga falhas de leitura. |

No demo integrado, a projeção de Alertas deriva `evidenceIds` e `evidenceAvailable` de `listEvidence` (Auditoria), usando somente registros com `alertId` igual ao ID do alerta. A projeção é instanciada em `createDemoServices` e também serve consultas de detalhe, cabeça e recorte da fila e rastreabilidade de compras. Na revisão, a leitura das evidências termina antes da primeira gravação, no mesmo executor. Os eventos estruturados de R01/R02 permanecem na trilha de auditoria.

A composição demonstrativa inicializada em `server.js` é entregue pronta a `createApp`. A validação inclui `alertsService.getReviewQueueSnapshot` e `dashboardService.getDashboardSummary`. O repository Supabase de Alertas é exportado pela feature, com a composição persistida pendente.

`createDemoServices` serializa `getDashboardSummary()` uma vez na fila de execução compartilhada pelas rotas. A função chama as operações públicas das instâncias subjacentes dentro dessa execução, sem readquirir a fila a cada consulta. Isso mantém compras, alertas, revisão, fornecedores e auditoria no mesmo recorte de uma instância Express. Uma futura composição persistida precisa oferecer uma leitura consistente no seu próprio limite de persistência.

## Dependências permitidas

```text
app.js (composition root)
  ├── purchases ──> alert writer, audit writer, policy/read ports
  ├── suppliers ──> alert writer, audit writer, policy/read ports
  ├── alerts ─────> audit writer
  ├── dashboard ──> public read ports
  ├── policies ───> policyRepository
  └── audit ──────> audit/evidence repositories + linked list
```

O desenho é uma orientação para injeção, não uma obrigação de imports diretos entre features. `app.js` conecta implementações às dependências. Um módulo só chama superfícies públicas documentadas; não importa controllers, repositories ou arquivos internos de outro módulo. `audit` permanece independente de compras e fornecedores; alerta recebe dados de domínio genéricos e não implementa R01–R04. Repositories pertencem à feature que os utiliza. `core` contém somente contratos JSDoc e mecanismos comprovadamente compartilhados.

## Orquestração entre módulos

### R01 — mudança do valor aprovado

O controller chama `changePurchaseAmount`. A feature `purchases` verifica o estado, atualiza a compra, invalida aprovação, cria alerta e solicita evento de auditoria. O resultado só deve refletir gravações confirmadas. A atomicidade precisa ser garantida pela estratégia de persistência que a equipe vier a aprovar; este contrato não determina RPC nem driver.

### R02 — tentativa de autoaprovação

`approvePurchase` compara o ator e o solicitante. Em caso de bloqueio, solicita `createAlert` e `appendAuditEvent`; depois da persistência, termina com `SELF_APPROVAL_FORBIDDEN`. O controller converte esse erro em HTTP `409` conforme [api-contracts.md](./api-contracts.md). Nunca lançar o erro antes de concluir as gravações requeridas nem criar aprovação válida.

### R03/R04 — verificação de fornecedor

`runSupplierRiskChecks` obtém os dados do repository demonstrativo e devolve achados R03/R04. A integração desses achados com Alertas e Auditoria depende da definição de uma estratégia transacional. R03 usa criticidade `critical` e avaliação ausente/vencida. R04 considera como risco dependências `medium`, `high` ou `unassessed`; arestas são dirigidas do fornecedor que depende para o fornecedor relacionado. A avaliação usa cinco critérios booleanos; `score` é a porcentagem atendida, com faixas `low` (80–100), `medium` (50–79) e `high` (<50). Essas escolhas são explícitas para a demonstração e precisam ser validadas antes de migração para banco compartilhado.

### Revisão de alerta

`reviewAlert` valida a revisão segundo decisões aprovadas, grava a alteração e solicita o evento de auditoria. A fila em memória só é atualizada depois de confirmação persistente; se a transação ainda não estiver disponível, erro de gravação não pode ser tratado como revisão concluída.

## Mocks e troca por implementações reais

- Cada mock implementa a mesma assinatura, nomes, retornos e códigos de erro da superfície pública real. Pode usar `Map`/arrays em memória, mas deve ser identificado como mock e separado dos dados do seed e do banco.
- Mocks são escolhidos explicitamente durante a composição em `app.js`. Não fazer fallback silencioso para mock quando Supabase/repository falhar; erro de persistência deve continuar visível.
- Cada feature pode manter seu mock perto da própria implementação. Evitar mocks centrais que conheçam detalhes internos de vários módulos.
- A feature de frontend consome somente a API HTTP. Para desenvolver sem backend, seus fixtures devem reproduzir os envelopes e exemplos de [api-contracts.md](./api-contracts.md); nunca consultar o Supabase diretamente.
- Quando os repositories reais estiverem disponíveis, substituir as dependências no ponto de composição. Regras, controllers e chamadas entre features continuam usando os mesmos contratos.
- Validar retornos mock e reais com as verificações do projeto, incluindo `console.assert` nos algoritmos acadêmicos. Os dados fictícios do seed devem representar R01–R04 e não são substitutos de um mock de módulo.

## Pendências antes de estabilizar os contratos

1. Campos e estados permitidos de compra, aprovação, rejeição, alertas, avaliação e revisão.
2. Se rejeição exige justificativa, qual registro armazena a decisão e se gera evento; não adicionar alerta sem regra aprovada.
3. Campos/retorno exatos e regra de transição de `rejectPurchase` e `approvePurchase`.
4. Significado dos alertas de R01, forma de evidência e política de duplicidade.
5. Critérios de criticidade e expiração de R03; critério de risco, direção de arestas e caminhos de R04.
6. Gatilhos de execução de R03/R04 e política de deduplicação.
7. Se a lista ligada é global ou por compra/entidade e como ordenar/reconstruir eventos.
8. Ordenação persistida da FIFO, revisão fora da cabeça, decisão e justificativa.
9. Composição persistida para `DashboardSummary` com consistência entre consultas.
10. Limite de `amountCents`, aceitação de zero, campos opcionais e forma de seleção do ator simulado.
11. Estratégia transacional Supabase/PostgreSQL e interface do contexto `transaction`.
