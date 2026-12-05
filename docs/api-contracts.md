# Contratos da API e dos módulos

**Status.** A API padrão oferece saúde, auditoria e o catálogo em memória de fornecedores e políticas. O modo demonstrativo integrado também expõe Compras, Alertas e o resumo do Dashboard. A consulta de auditoria padrão usa `audit_events` do schema v2. A interface é em português. A API e o código são em inglês.

## Princípios do contrato

- Caminho de dados: **React → Express → Supabase/PostgreSQL**. O browser não consulta tabelas Supabase diretamente.
- Prefixo `/api`, sem versionamento inicial. JSON nos corpos de requisição/resposta.
- IDs são strings opacas nos contratos: preservar os identificadores textuais existentes como `PO-1042`, `SUP-001` e `USR-018`. Não validar como UUID.
- Valores monetários são inteiros em centavos na API (`amountCents`). PostgreSQL usa `numeric(12,2)` em `purchase_orders.amount` e `purchase_approvals.approved_amount` (proposta). No schema atual, os equivalentes são `pedidos_compra.valor` e, futuramente, o campo adicionado pela responsável do banco. Repositories convertem com precisão decimal exata.
- `actorId` identifica um ator simulado; não é autenticação nem autorização.
- Nunca devolver stack trace, SQL, segredo, chave privilegiada ou objeto bruto do cliente Supabase.

O protótipo do Figma é um rascunho e não determina requisitos nem valores do contrato. Dados fictícios do seed devem exemplificar as regras R01–R04, independentemente de mudanças no protótipo; exemplos de API e fixtures não criam regras adicionais.

## Schema existente e modelo alvo

A PR #2 já contém oito tabelas, ainda com nomes de tabela/coluna em português: `usuarios`, `politicas_grc`, `fornecedores`, `fornecedor_dependencias`, `pedidos_compra`, `eventos_auditoria`, `alertas` e `evidencias`. O modelo acordado usa `users`, `policies`, `suppliers`, `supplier_dependencies`, `purchase_orders`, `purchase_approvals`, `security_assessments`, `audit_events`, `alerts` e `evidence`. As duas tabelas de histórico e a migração da nomenclatura são propostas documentais; a integrante responsável fará os ajustes no schema/seed.

Controllers/services trabalham com modelos ingleses. Cada repository traduz nomes/formatos do banco para o domínio. Mapeamento alvo de referência:

| Aplicação/API                                                       | Tabela/campo alvo                                                                     |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `actorId`, `displayName`, `role`                                    | `users.id`, `display_name`, `role`                                                    |
| `policyCode`, `name`, `active`                                      | `policies.code`, `name`, `active`                                                     |
| `supplierId`, `name`, `reviewStatus`, `criticality`                 | `suppliers.id`, `name`, `review_status`, `criticality` (proposta)                     |
| `purchaseId`, `supplierId`, `requesterId`, `amountCents`, `status`  | `purchase_orders.id`, `supplier_id`, `requester_id`, `amount`, `status`               |
| `approvalId`, `approverId`, `approvedAmountCents`, `status`         | `purchase_approvals` proposta, vinculada a `purchase_orders` e `users`                |
| `assessmentId`, `assessedAt`, `expiresAt`                           | `security_assessments` proposta, vinculada a `suppliers`                              |
| `id`, `sequenceNumber`, `previousEventId`, `eventType`, `createdAt` | `audit_events.id`, `sequence_number`, `previous_event_id`, `event_type`, `created_at` |
| `alertId`, `policyCode`, `subjectId`, `severity`, `status`          | `alerts.id`, `policy_code`, `subject_id`, `severity`, `status`                        |
| `evidenceId`, `externalReference`                                   | `evidence.id`, `external_reference`                                                   |

Enquanto o schema continuar com os nomes da PR, o repository usa o mapeamento de transição documentado em [data-model.md](./data-model.md); controllers e frontend não recebem nomes portugueses nem respostas brutas do cliente Supabase.

Não mover mapeamentos SQL para controllers nem frontend. Repositories retornam objetos JavaScript em inglês e recebem parâmetros com tipos do contrato. Inserções associadas a uma regra são coordenadas por service dentro de uma unidade transacional.

## Envelope de resposta

Sucesso:

```json
{
  "data": {
    "id": "PO-1042"
  }
}
```

Listas usam `data: []`. Erro:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request is invalid."
  }
}
```

`details` é opcional e só deve conter informação segura para o cliente. Códigos e formato são estáveis; mensagens exibidas podem ser localizadas pela interface. Paginação ainda não faz parte do contrato inicial.

### Infraestrutura compartilhada implementada

- `GET /api/health` responde `200` com `{ "data": { "status": "ok", "message": "AuditTrace API is operational" } }`. Não há consumidores frontend deste endpoint no momento.
- Rotas inexistentes respondem `404` com `NOT_FOUND`; corpo JSON inválido responde `400` com `INVALID_JSON`. Falhas inesperadas respondem `500` com `INTERNAL_ERROR`, sem stack, SQL, credenciais ou detalhes do banco.
- `apiClient` em `apps/frontend/src/shared/api/apiClient.js` oferece `get`, `post`, `patch`, `put`, `delete` e `request`. Retorna o conteúdo de `data`; erros lançam `ApiError` com `code`, `status` e `details` opcionais. `204` e sucesso sem corpo retornam `null`.
- Consultas podem passar `timeoutMs` junto de `signal`. `REQUEST_TIMEOUT` indica que o prazo expirou durante a conexão ou leitura do corpo. `REQUEST_ABORTED` indica cancelamento pelo chamador.
- Exemplo: `const purchases = await apiClient.get('/purchases', { query: { status: 'pending' }, signal })`. Escritas aceitam o objeto JSON como segundo argumento, por exemplo `await apiClient.post('/purchases', input)`.
- `VITE_API_BASE_URL` pode apontar para a origem/base pública da API em outra implantação. Seu padrão é `/api`, usando o proxy do Vite no desenvolvimento. Não coloque segredos nessa variável.
- O cliente Supabase é server-only e obtido por `getSupabaseClient()` de `apps/backend/src/config/supabase.js`; os repositories de Auditoria usam essa instância para `audit_events` e `evidence`. Sem configuração válida, ela lança `SUPABASE_UNAVAILABLE`, convertido em `503`; não há fallback para mock.
- Controllers podem lançar `createApiError(code, publicMessage, { status?, details? })` de `apps/backend/src/shared/http/apiResponses.js`. Os códigos conhecidos usam os status deste contrato por padrão; `status` pode substituir o padrão. Códigos desconhecidos tornam-se `INTERNAL_ERROR`/`500`. `publicMessage` e `details` devem conter somente dados seguros para resposta; não repasse mensagens ou objetos brutos de persistência.
- Configure `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` em `apps/backend/.env` local. A configuração ausente não impede a inicialização do servidor. Nunca prefixe uma credencial com `VITE_`.
- `npm run test:infra` executa testes automatizados de infraestrutura com o runner nativo do Node. Eles não conectam a serviços externos.

A infraestrutura compartilhada não implementa autenticação, dashboard nem os demais módulos ainda em desenvolvimento. A feature `audit` implementa os repositories e a consulta de auditoria descritos abaixo; outras operações e detalhes de campos/estados continuam sujeitos às pendências deste documento e de `module-contracts.md`.

## Endpoints implementados e propostos

| Método e path                                          | Uso                                                                                                 | Respostas principais       |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | -------------------------- |
| `GET /api/health`                                      | Health check existente.                                                                             | `200`                      |
| `GET /api/dashboard/summary`                           | Indicadores e recortes recentes do Dashboard integrado.                                             | `200`, `500`, `503`        |
| `GET /api/purchases`                                   | Listar compras.                                                                                     | `200`                      |
| `POST /api/purchases`                                  | Criar compra pendente com fornecedor existente no catálogo integrado.                               | `201`, `400`, `404`        |
| `GET /api/purchases/:purchaseId`                       | Consultar compra por ID textual.                                                                    | `200`, `404`               |
| `PATCH /api/purchases/:purchaseId`                     | Alterar campos aprovados; mudança de valor executa R01.                                             | `200`, `400`, `404`, `409` |
| `POST /api/purchases/:purchaseId/approvals`            | Registrar a decisão de aprovar; não representa uma solicitação prévia.                              | `201`, `400`, `404`, `409` |
| `GET /api/suppliers`                                   | Listar fornecedores.                                                                                | `200`                      |
| `GET /api/suppliers/:supplierId`                       | Consultar fornecedor.                                                                               | `200`, `404`               |
| `POST /api/suppliers/:supplierId/security-assessments` | Registrar uma avaliação no histórico em memória e retornar o fornecedor atualizado.                 | `201`, `400`, `404`        |
| `GET /api/suppliers/:supplierId/dependency-analysis`   | Calcular DFS em JS sem gravar.                                                                      | `200`, `404`               |
| `POST /api/suppliers/:supplierId/risk-checks`          | Consultar achados R03/R04 e ciclos da cadeia em memória.                                            | `200`, `400`, `404`        |
| `GET /api/policies`                                    | Consultar políticas predefinidas.                                                                   | `200`                      |
| `GET /api/alerts`                                      | Consultar alertas e aplicar filtros de leitura.                                                     | `200`                      |
| `GET /api/alerts/next`                                 | Consultar cabeça FIFO sem removê-la.                                                                | `200`, `404` se vazia      |
| `GET /api/alerts/queue/snapshot`                       | Consultar quantidade elegível e cabeça FIFO no mesmo recorte coordenado.                            | `200`, `500`, `503`        |
| `POST /api/alerts/:alertId/reviews`                    | Registrar revisão; respeito à cabeça FIFO é proposta pendente.                                      | `200`, `404`, `409`        |
| `GET /api/audit-events?purchaseId=PO-1042`             | Consultar eventos associados a uma compra; aceita também `supplierId` ou `order=asc\|desc`.         | `200`, `400`, `500`, `503` |
| `GET /api/audit-events?supplierId=SUP-001`             | Consultar eventos associados a um fornecedor; `purchaseId` e `supplierId` não podem ser combinados. | `200`, `400`, `500`, `503` |

`GET /api/audit-events` retorna `{ data: AuditEvent[] }`, ordenado pela sequência em ordem crescente por padrão. `order=desc` retorna a ordem inversa. No modo padrão, a API lê do Supabase e responde `503 SUPABASE_UNAVAILABLE` quando falta configuração e `500 PERSISTENCE_ERROR` quando a persistência falha.

No modo demonstrativo explícito (`npm run dev:backend:demo`), o servidor inicializa a [base de apresentação](../apps/backend/src/demo/README.md) em memória antes de abrir a porta. Dashboard, Compras, Fornecedores, Políticas, Alertas e Auditoria consultam a mesma sessão. O cabeçalho `X-AuditTrace-Persistence: memory-demo` identifica a API nesse modo. No modo padrão, o cabeçalho identifica as rotas de Fornecedores e Políticas que usam a composição em memória da PR #38.

No demo integrado, `GET /api/purchases/demo-actors`, `GET /api/purchases/:purchaseId/history`, `GET /api/purchases/:purchaseId/trace`, `POST /api/purchases/:purchaseId/rejection` (provisório) e `GET /api/alerts/:alertId` complementam as rotas da tabela. A evidência demonstrativa aparece no campo `evidenceData` dos eventos.

Nesse modo, a revisão de alerta usa o mesmo diretório de atores demonstrativos de Compras. Um `actorId` bem formado e ausente do diretório recebe `404 NOT_FOUND` na revisão.

A exclusão de um fornecedor referenciado por uma compra responde `409 CONFLICT` no demo integrado. A criação de compra com fornecedor inexistente responde `404 SUPPLIER_NOT_FOUND`. Filtros e ordenações de Alertas não alteram a fila FIFO.

No demo integrado, `GET /api/alerts/queue/snapshot` responde com `{ data: { count, head } }` e `Cache-Control: no-store`. A contagem considera os IDs da FIFO que ainda aguardam revisão. A cabeça usa a mesma projeção de alerta de `GET /api/alerts/next`, com vínculos de evidência confirmados. A fila vazia retorna `200` com `{ count: 0, head: null }` no recorte. Em `GET /api/alerts/next`, a fila vazia mantém o HTTP `404`, o código `NOT_FOUND` e a mensagem vigentes, com o discriminador aditivo `error.details.reason` igual a `"ALERT_QUEUE_EMPTY"`. A composição padrão devolve o `404 NOT_FOUND` de rota inexistente nessas rotas, sem esse motivo. Falhas do serviço preservam os erros padronizados.

### Resumo do Dashboard

`GET /api/dashboard/summary` retorna `{ data: DashboardSummary }` com `Cache-Control: no-store`. Na composição demonstrativa integrada, a resposta `200` traz `source: "memory-demo"` e o cabeçalho `X-AuditTrace-Persistence: memory-demo`. O modo padrão responde `503 DASHBOARD_UNAVAILABLE` porque a composição ainda não tem uma fonte integrada para as quatro features. Uma falha na leitura integrada retorna `500 INTERNAL_ERROR` com mensagem pública genérica.

| Campo de `DashboardSummary`                                             | Origem e significado                                                                                                                                                                                                                                                                                                                                                               |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `purchases.total`, `purchases.byStatus`                                 | Compras retornadas por `listPurchases`, com contagens por `pending_approval`, `approved` e `rejected`.                                                                                                                                                                                                                                                                             |
| `purchases.pendingAmountCents`                                          | Soma de `amountCents` das compras `pending_approval`, serializada como string decimal de centavos para preservar a precisão da soma. Base vazia retorna `"0"`.                                                                                                                                                                                                                     |
| `alerts.total`, `alerts.open`, `alerts.critical`, `alerts.openCritical` | Registros de `listAlerts`. Abertos têm status `Open`. Críticos têm severidade `critical`, contados em todos os estados e também no recorte aberto. `Under review` contribui para o total.                                                                                                                                                                                          |
| `alerts.bySeverity`, `alerts.byPolicy`                                  | `bySeverity` é um objeto com chaves `low`, `medium`, `high` e `critical`, cada uma com `{ total, open }`. `byPolicy` é uma lista de `{ code, name, total, open, bySeverity, evidenceCoverage }`. O catálogo de `listPolicies` inclui políticas com contagem zero. Se um registro tem código fora do catálogo, seu nome retorna o próprio código.                                   |
| `suppliers.total`, `suppliers.critical`, `suppliers.byRiskLevel`        | Catálogo de `listSuppliers`. Críticos têm `criticality: "critical"`. `byRiskLevel` conta `low`, `medium`, `high` e `unassessed`, conforme a classificação que o serviço calcula a partir da avaliação atual.                                                                                                                                                                       |
| `suppliers.withOpenAlerts`                                              | Fornecedores afetados por alertas `Open`, no formato `{ id, name, alertCount, highestSeverity }`. O vínculo vem do fornecedor como entidade do alerta ou do `supplierId` da compra associada. Ordena por maior severidade, contagem decrescente e ID.                                                                                                                              |
| `recentOccurrences`, `recentOpenAlerts`                                 | Até quatro alertas em cada recorte, com `{ id, policyCode, subjectId, subjectType, severity, status, title, createdAt, evidence, relatedAuditEventIds }`. `evidence.evidenceIds` lista os vínculos confirmados. `relatedAuditEventIds` referencia o contexto estruturado da trilha. A ordem é por `createdAt` decrescente, com datas ausentes no fim e desempate por ID crescente. |
| `recentAuditEvents`                                                     | Até quatro eventos de `listAuditEvents`, com `{ id, eventType, entityType, entityId, actorId, createdAt }`. A ordem é `createdAt` decrescente, com datas ausentes no fim e desempate por sequência decrescente.                                                                                                                                                                    |

Cada `evidenceCoverage` informa `{ numerator, denominator, ratio }`. O denominador é o total de alertas registrados para a política, em qualquer estado. O numerador conta uma vez cada alerta com ao menos um registro existente de `evidence` cujo `alert_id` corresponda ao alerta. No demo integrado, a API de Alertas usa o mesmo conjunto de IDs confirmados para `evidenceIds` e `evidenceAvailable`. A referência declarada no alerta, o vínculo exclusivo a um evento e os detalhes estruturados de R01/R02 em `evidenceData` são insuficientes para a contagem. A métrica mede a cobertura de vínculos. O valor de `ratio` vai de 0 a 1 e é `null` quando o denominador é zero. O recorte retorna referências para preparar visualizações e a futura Matriz GUT.

Coleções vazias retornam `[]`, e categorias conhecidas retornam zero. Os retornos consultivos de `risk-checks` e `dependency-analysis` ficam fora das contagens. As ordenações do resumo servem à apresentação. A fila operacional continua sob responsabilidade de Alertas.

## Payloads de referência

Exemplos ilustrativos; estados, limites e campos finais ainda dependem de aprovação.

### Criar compra

`POST /api/purchases`

```json
{
  "requesterId": "USR-018",
  "supplierId": "SUP-001",
  "amountCents": 2480000
}
```

Resposta `201` com a compra em estado interno/API equivalente a `pending_approval`. O modelo alvo persiste `24800.00` em `purchase_orders.amount` (`numeric(12,2)`); no schema existente o campo correspondente é `pedidos_compra.valor`.

### Alterar valor

`PATCH /api/purchases/PO-1042`

```json
{
  "actorId": "USR-018",
  "amountCents": 2500000
}
```

Se a compra estiver aprovada, R01 invalida a aprovação histórica vigente, atualiza o valor, exige nova aprovação e persiste um alerta e evento de auditoria como parte do caso de uso. Alterar outro campo não dispara R01. A estratégia transacional concreta permanece pendente e não é definida por este contrato HTTP.

### Registrar tentativa de aprovação

`POST /api/purchases/PO-1042/approvals`

```json
{
  "actorId": "USR-019"
}
```

Se `actorId` for igual a `requesterId`, bloquear a operação, manter a compra pendente, persistir o alerta e o evento da tentativa e só então responder `409 Conflict`. Não inserir uma aprovação válida.

```json
{
  "error": {
    "code": "SELF_APPROVAL_FORBIDDEN",
    "message": "The requester cannot approve this purchase.",
    "details": {
      "alertId": "A-071",
      "auditEventId": "EVT-412"
    }
  }
}
```

### Registrar avaliação de segurança

`POST /api/suppliers/SUP-001/security-assessments`

```json
{
  "assessorId": "USR-001",
  "assessedAt": "2026-12-02T12:00:00Z",
  "expiresAt": "2027-12-02T12:00:00Z",
  "criteria": {
    "informationSecurityPolicy": true,
    "accessControl": true,
    "incidentManagement": true,
    "supplierChainSecurity": true,
    "vulnerabilityManagement": false
  }
}
```

O serviço calcula a pontuação e a classificação com os cinco critérios e retorna o fornecedor atualizado com seu histórico de avaliações. O avaliador é opcional na API demonstrativa.

### Resultado da análise de dependências

`GET /api/suppliers/SUP-001/dependency-analysis`

```json
{
  "data": {
    "supplierId": "SUP-001",
    "dependencies": [
      {
        "supplierId": "SUP-001",
        "relatedSupplierId": "SUP-002",
        "relationType": "depends_on"
      }
    ],
    "riskFindings": [
      {
        "riskSupplierId": "SUP-002",
        "riskLevel": "high",
        "path": ["SUP-001", "SUP-002"]
      }
    ],
    "cycles": []
  }
}
```

Os IDs são strings opacas. `path` contém um caminho por fornecedor de risco. `cycles` contém caminhos fechados quando a DFS encontra ciclos. `POST /api/suppliers/:supplierId/risk-checks` retorna `{ data: { supplierId, findings, cycles } }` com achados consultivos.

### Revisar alerta

`POST /api/alerts/A-071/reviews`

```json
{
  "actorId": "USR-019",
  "justification": "Evidence reviewed."
}
```

O efeito proposto marca o alerta como revisado, registra ator/justificativa e insere evento de auditoria. Obrigatoriedade da justificativa e revisão exclusiva da cabeça da fila ainda estão pendentes. `evidence` (atualmente `evidencias`) permanece entidade própria; se a evidência precisar de novo registro, o service/repository relaciona alerta e evento conforme modelo aprovado.

## Regras, persistência e transações

- **R01:** a mudança de valor invalida o registro válido em `purchase_approvals` (proposta), atualiza compra e grava evento. Se duas aprovações concorrentes forem possíveis, uma restrição de unicidade parcial proposta mantém no máximo uma válida por compra.
- **R02:** comparar IDs textuais no service, não confiar em lógica do cliente; evento e alerta persistidos antes da resposta de conflito. A rejeição HTTP não pode reverter a transação já confirmada.
- **R03:** no demo, identifica fornecedores críticos com avaliação ausente ou vencida e devolve achados consultivos.
- **R04:** o serviço carrega as relações em memória e executa a DFS recursiva em JavaScript com `Map` e `Set`. A resposta contém caminhos e ciclos. A gravação dos achados R03/R04 em Alertas e Auditoria depende de estratégia de integração e atomicidade.
- Os resultados persistidos usam `alerts`, `audit_events` e `evidence` (atualmente `alertas`, `eventos_auditoria` e `evidencias`); preservar o trigger append-only ao mapear para `audit_events`. FKs/campos polimórficos são tratados segundo o modelo conciliado.
- Operações multi-tabela são atômicas no limite do caso de uso. Escolher RPC PostgreSQL/Supabase ou conexão PostgreSQL com transação explícita; chamadas Supabase independentes não devem ser tratadas como uma transação única.
- O banco continua fonte de verdade. A lista ligada e fila FIFO são estruturas próprias em memória, reidratadas de dados persistidos em ordenação aprovada. Alterar projeções após confirmação da gravação.

## Códigos HTTP

| Código | Uso proposto                                                        |
| ------ | ------------------------------------------------------------------- |
| `200`  | Consulta ou comando concluído sem criação de recurso.               |
| `201`  | Compra, avaliação ou aprovação criada.                              |
| `400`  | JSON, payload ou query inválidos.                                   |
| `404`  | Rota ou entidade inexistente.                                       |
| `409`  | Regra de estado, tentativa R02 ou conflito de revisão/concorrência. |
| `500`  | Falha inesperada, com resposta genérica sem detalhes internos.      |

Não há login nem alegação de controle de acesso. IDs textuais de ator apenas simulam os participantes.

## Contratos entre módulos

| Módulo      | Operações internas candidatas                                                                                                                                |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `purchases` | `createPurchase(input)`, `changePurchaseAmount(input)`, `requestApproval(input)`; orquestra aprovação, alertas e auditoria em R01/R02.                       |
| `suppliers` | `recordAssessment(input)`, `analyzeDependencies(supplierId)`, `runRiskChecks(input)`; DFS recebe dados carregados por repository e retorna achados/caminhos. |
| `policies`  | `listPolicies()`, `getPolicy(code)`; lê `policies` (atualmente `politicas_grc`) e expõe catálogo consultivo sem executar código do banco.                    |
| `alerts`    | `enqueueAlert(input)`, `peekNextAlert()`, `reviewNextAlert(input)`; persiste antes de atualizar a fila em memória.                                           |
| `audit`     | `recordAuditEvent(input)`, `listAuditEvents(filter)`; persiste append-only e mantém a projeção em lista ligada.                                              |
| `dashboard` | Lê agregados por contratos de consulta; não muda compras, alertas nem auditoria.                                                                             |

Services coordenam contratos públicos; não importam controllers ou arquivos internos de outra feature. Repositories isolam Supabase e nomes do schema. Uma falha ao gravar qualquer parte de uma operação atômica deve impedir confirmação parcial.

## Decisões pendentes

1. Gatilho/frequência para `risk-checks`, deduplicação de alertas e formato canônico de evidência, preservando a tabela `evidencias`.
2. Valores de estados permitidos e seu mapeamento dos estados atuais do seed para contratos internos em inglês.
3. Campos finais das avaliações/aprovações e a regra de criticidade; aprovar as duas tabelas propostas antes de depender delas.
4. Critério de risco, direção das arestas e formato de ciclos/caminhos para R04.
5. Ator simulado: envio de `actorId` no corpo ou mecanismo de fixture; isso não constitui autenticação.
6. Se PATCH aceita outros campos, tratamento de valor zero, limite de `amountCents` e fornecedor opcional.
7. Política para campos desconhecidos, paginação e filtros no servidor.
8. Se justificativa de revisão é obrigatória e se apenas a cabeça FIFO pode ser revisada.
9. Escolha da unidade transacional (RPC ou conexão PostgreSQL) e ordenação persistente da lista ligada/fila após reinício.
10. Estratégia RLS restritiva compatível com ausência de autenticação real no MVP. Não usar a política permissiva da PR em ambiente compartilhado.
11. Nomes/carregamento de variáveis server-only. Qualquer credencial privilegiada do Supabase deve permanecer exclusivamente no backend e fora de `VITE_*`.
12. Se haverá endpoint próprio para rejeição de compra e quais campos, estados e efeitos ele terá; não confundir com `approvePurchase` nem presumir justificativa/alerta sem aprovação.
