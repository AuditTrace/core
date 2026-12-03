# Contratos da API e dos módulos

**Status:** `GET /api/health`, os endpoints de fornecedores listados abaixo e `GET /api/policies` estão implementados. Fornecedores e políticas usam fixtures em memória porque o backend ainda não tem integração com banco. Os demais endpoints continuam propostas. A interface é em português; API e código são em inglês. O modelo PostgreSQL alvo também usa inglês em `snake_case`; até a responsável pelo banco ajustar o schema, repositories isolam os nomes portugueses atualmente existentes na PR #2.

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

| Aplicação/API                                                      | Tabela/campo alvo                                                       |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| `actorId`, `displayName`, `role`                                   | `users.id`, `display_name`, `role`                                      |
| `policyCode`, `name`, `active`                                     | `policies.code`, `name`, `active`                                       |
| `supplierId`, `name`, `reviewStatus`, `criticality`                | `suppliers.id`, `name`, `review_status`, `criticality` (proposta)       |
| `purchaseId`, `supplierId`, `requesterId`, `amountCents`, `status` | `purchase_orders.id`, `supplier_id`, `requester_id`, `amount`, `status` |
| `approvalId`, `approverId`, `approvedAmountCents`, `status`        | `purchase_approvals` proposta, vinculada a `purchase_orders` e `users`  |
| `assessmentId`, `assessedAt`, `expiresAt`                          | `security_assessments` proposta, vinculada a `suppliers`                |
| `eventId`, `previousEventId`, `eventType`, `occurredAt`            | `audit_events.id`, `previous_event_id`, `event_type`, `created_at`      |
| `alertId`, `policyCode`, `subjectId`, `severity`, `status`         | `alerts.id`, `policy_code`, `subject_id`, `severity`, `status`          |
| `evidenceId`, `externalReference`                                  | `evidence.id`, `external_reference`                                     |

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
    "message": "The request is invalid.",
    "details": []
  }
}
```

`details` pode indicar campos inválidos sem dados sensíveis. Códigos e formato estáveis; mensagens exibidas podem ser localizadas pela interface. Paginação ainda não faz parte do contrato inicial.

## Endpoints propostos

| Método e path                                                       | Uso                                                                                 | Respostas principais       |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | -------------------------- |
| `GET /api/health`                                                   | Health check existente.                                                             | `200`                      |
| `GET /api/dashboard/summary`                                        | Agregados de leitura do dashboard.                                                  | `200`                      |
| `GET /api/purchases`                                                | Listar compras.                                                                     | `200`                      |
| `POST /api/purchases`                                               | Criar compra pendente.                                                              | `201`, `400`               |
| `GET /api/purchases/:purchaseId`                                    | Consultar compra por ID textual.                                                    | `200`, `404`               |
| `PATCH /api/purchases/:purchaseId`                                  | Alterar campos aprovados; mudança de valor executa R01.                             | `200`, `400`, `404`, `409` |
| `POST /api/purchases/:purchaseId/approvals`                         | Registrar a decisão de aprovar; não representa uma solicitação prévia.              | `201`, `400`, `404`, `409` |
| `GET /api/suppliers`                                                | Listar fornecedores com avaliação atual e classificação de risco.                   | `200`                      |
| `POST /api/suppliers`                                               | Cadastrar fornecedor.                                                               | `201`, `400`               |
| `GET /api/suppliers/:supplierId`                                    | Consultar fornecedor.                                                               | `200`, `404`               |
| `PATCH /api/suppliers/:supplierId`                                  | Atualizar dados cadastrais e criticidade.                                           | `200`, `400`, `404`        |
| `DELETE /api/suppliers/:supplierId`                                 | Excluir fornecedor sem dependências recebidas.                                      | `200`, `404`, `409`        |
| `POST /api/suppliers/:supplierId/security-assessments`              | Registrar avaliação com critérios, datas e pontuação calculada.                     | `201`, `400`, `404`        |
| `POST /api/suppliers/:supplierId/dependencies`                      | Registrar relação dirigida (fornecedor de origem depende do relacionado).           | `201`, `400`, `404`, `409` |
| `DELETE /api/suppliers/:supplierId/dependencies/:relatedSupplierId` | Remover relação dirigida.                                                           | `200`, `404`               |
| `GET /api/suppliers/:supplierId/dependency-analysis`                | Calcular caminhos de risco e ciclos com DFS recursiva em JavaScript.                | `200`, `404`               |
| `POST /api/suppliers/:supplierId/risk-checks`                       | Calcular achados consultivos R03/R04; não persiste alertas ou eventos de auditoria. | `200`, `404`               |
| `GET /api/policies`                                                 | Consultar políticas predefinidas.                                                   | `200`                      |
| `GET /api/alerts`                                                   | Consultar alertas e aplicar filtros de leitura.                                     | `200`                      |
| `GET /api/alerts/next`                                              | Consultar cabeça FIFO sem removê-la.                                                | `200`, `404` se vazia      |
| `POST /api/alerts/:alertId/reviews`                                 | Registrar revisão; respeito à cabeça FIFO é proposta pendente.                      | `200`, `404`, `409`        |
| `GET /api/audit-events?purchaseId=PO-1042`                          | Consultar eventos associados a compra.                                              | `200`, `400`               |
| `GET /api/audit-events?supplierId=SUP-001`                          | Consultar eventos associados a fornecedor.                                          | `200`, `400`               |

R03/R04 são consultivas. A verificação atual retorna os achados; alertas, auditoria, persistência durável e integração dos respectivos módulos ainda não estão implementados. Filtros e ordenações das respostas não alteram a fila FIFO.

### Contrato implementado de fornecedores

- Cadastro exige `name`, `category`, `country` e `criticality` (`critical`, `high`, `medium` ou `low`); `legalOwner` é opcional. PATCH aceita esses campos.
- Uma avaliação exige `assessedAt`, `expiresAt` posterior à avaliação e respostas booleanas para `informationSecurityPolicy`, `accessControl`, `incidentManagement`, `supplierChainSecurity` e `vulnerabilityManagement`.
- A pontuação é a porcentagem de critérios atendidos, arredondada para inteiro: 80–100 = `low`, 50–79 = `medium`, abaixo de 50 = `high`. Avaliação ausente ou expirada = `unassessed`.
- R03 encontra fornecedor `critical` sem avaliação vigente. R04 percorre dependências dirigidas e encontra dependências `medium`, `high` ou `unassessed`; o caminho contém o fornecedor de referência. Cada fornecedor de risco aparece uma vez; ciclos são caminhos fechados, por exemplo `["SUP-001", "SUP-002", "SUP-001"]`.
- IDs de relações precisam existir; autorrelação é inválida. Ciclos entre fornecedores distintos são permitidos e reportados pela análise.
- A fixture e os registros são mantidos apenas na memória do processo: reiniciar o backend restaura os dados de exemplo e descarta alterações. O repository deve ser substituído por persistência aprovada antes de uso compartilhado/produção.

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
  "actorId": "USR-019",
  "assessedAt": "2026-12-02T12:00:00Z",
  "expiresAt": "2027-12-02T12:00:00Z",
  "criteria": {
    "informationSecurityPolicy": true,
    "accessControl": true,
    "incidentManagement": true,
    "supplierChainSecurity": false,
    "vulnerabilityManagement": true
  }
}
```

O backend calcula `score` e `riskLevel`; `actorId` é opcional e simulado. Esses critérios didáticos são inspirados em controles ISO, não constituem auditoria de conformidade.

### Resultado da análise de dependências

`GET /api/suppliers/SUP-001/dependency-analysis`

```json
{
  "data": {
    "supplierId": "SUP-001",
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

IDs na resposta são strings opacas do banco. `path` apresenta um caminho de evidência por fornecedor de risco. Critério de risco e formato final dos ciclos precisam de aprovação.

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
- **R03:** a implementação de demonstração identifica fornecedor `critical` sem avaliação vigente e retorna achado consultivo; não cria alerta persistido.
- **R04:** repository em memória carrega relações dirigidas; service monta grafo e executa DFS recursiva usando `Map`/`Set` em JavaScript; resposta contém caminhos e ciclos. O custo de travessia é `O(V + E)` além do tamanho das evidências retornadas.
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

1. Integração durável de `risk-checks`, frequência, deduplicação de alertas e formato canônico de evidência, preservando a tabela `evidencias`; o endpoint atual é consultivo e usa fixtures em memória.
2. Valores de estados permitidos e seu mapeamento dos estados atuais do seed para contratos internos em inglês.
3. Migrar os campos de avaliação/criticidade adotados pela demonstração para o schema e definir histórico durável; aprovar as tabelas propostas antes de depender delas.
4. Confirmar no schema compartilhado a semântica dirigida das arestas e os critérios didáticos R04: níveis `medium`, `high` e `unassessed`, caminho de um fornecedor de risco e ciclos fechados.
5. Ator simulado: envio de `actorId` no corpo ou mecanismo de fixture; isso não constitui autenticação.
6. Se PATCH aceita outros campos, tratamento de valor zero, limite de `amountCents` e fornecedor opcional.
7. Política para campos desconhecidos, paginação e filtros no servidor.
8. Se justificativa de revisão é obrigatória e se apenas a cabeça FIFO pode ser revisada.
9. Escolha da unidade transacional (RPC ou conexão PostgreSQL) e ordenação persistente da lista ligada/fila após reinício.
10. Estratégia RLS restritiva compatível com ausência de autenticação real no MVP. Não usar a política permissiva da PR em ambiente compartilhado.
11. Nomes/carregamento de variáveis server-only. Qualquer credencial privilegiada do Supabase deve permanecer exclusivamente no backend e fora de `VITE_*`.
12. Se haverá endpoint próprio para rejeição de compra e quais campos, estados e efeitos ele terá; não confundir com `approvePurchase` nem presumir justificativa/alerta sem aprovação.
