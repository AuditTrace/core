# Modelo de dados do AuditTrace

**Status:** descreve o schema inglês `snake_case` aplicado pelas migrations 1–4, incluindo `purchase_approvals`, `security_assessments`, `suppliers.criticality`, campos de revisão/FIFO em `alerts`, integridade da cadeia em `audit_events` e RLS restritiva (`backend_only_deny_clients`). A estrutura da PR #2 abaixo é o schema de origem da migração, não o schema atual. O schema completo está em [database/schema.sql](../database/schema.sql), o seed em [database/seed.sql](../database/seed.sql), e a inicialização/atualização está em [banco-de-dados.md](./banco-de-dados.md). Decisões de negócio listadas ao final seguem pendentes de alinhamento.

O schema v2 da PR #13 foi integrado a `develop` e acrescenta `audit_events.sequence_number`, uma cadeia global com raiz única e a tabela `evidence` em inglês. A implementação de Auditoria usa esse contrato; a confirmação do escopo global da cadeia segue pendente de alinhamento com a equipe.

## Convenções conciliadas

- O schema em inglês `snake_case` preserva os identificadores textuais de negócio (`USR-018`, `SUP-001`, `PO-1042`, `EVT-410` etc.); `supplier_dependencies.id`, `audit_events.sequence_number` e `alerts.queue_position` usam `bigint generated always as identity`.
- A API e o código usam nomes em inglês e IDs como strings. Repositories isolam persistência e domínio.
- O valor monetário permanece `numeric(12,2)` no PostgreSQL. A API expõe `amountCents` como inteiro. Converter por representação decimal exata no repository, evitando cálculos monetários com ponto flutuante.
- Datas persistidas usam `timestamptz` para eventos/instantes/revisões e `date` para `last_verified_at`.
- Os `CHECK` constraints de estados, severidade e criticidade adotam valores normalizados em `snake_case` inglês alinhados com o seed atualizado.

## Estrutura existente na PR #2

| Tabela/colunas                                                                                                                                                                             | Tipos e restrições atuais                                                                                                                                                                                                                                                              | Observações                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `usuarios`: `id`, `nome`, `email`, `papel`                                                                                                                                                 | `id text` PK; nome/email/papel `text NOT NULL`; email `UNIQUE`.                                                                                                                                                                                                                        | Atores simulados; não representa autenticação.                                                                                            |
| `politicas_grc`: `codigo`, `nome`, `controle`, `acao_aplicada`, `descricao`, `referencia_iso27001`, `ativa`                                                                                | `codigo text` PK; `nome text NOT NULL`; `ativa boolean NOT NULL DEFAULT true`; campos descritivos text nullable.                                                                                                                                                                       | `codigo` guarda códigos de negócio R01–R04.                                                                                               |
| `fornecedores`: `id`, `nome`, `categoria`, `pais`, `proprietario_legal`, `status_revisao`, quatro `check_*`, `ultima_verificacao`                                                          | `id text` PK; `nome text NOT NULL`; `status_revisao text NOT NULL DEFAULT 'Pending'`; quatro flags boolean `NOT NULL DEFAULT false`; `ultima_verificacao date`; demais campos text nullable.                                                                                           | Não há classificação de criticidade nem histórico formal de avaliações.                                                                   |
| `fornecedor_dependencias`: `id`, `fornecedor_id`, `relacionado_id`, `tipo_relacao`                                                                                                         | `id bigint GENERATED ALWAYS AS IDENTITY` PK; dois IDs text `NOT NULL` FK → `fornecedores.id`; `tipo_relacao text NOT NULL`; `CHECK (fornecedor_id <> relacionado_id)`.                                                                                                                 | Arestas dirigidas utilizáveis como entrada para DFS em JS. Não há unicidade de aresta.                                                    |
| `pedidos_compra`: `id`, `fornecedor_id`, `solicitante_id`, `aprovador_id`, `valor`, `descricao`, `justificativa_negocio`, `status`, `criado_em`                                            | `id text` PK; fornecedor e solicitante `text NOT NULL` FKs; aprovador `text` FK nullable; `valor numeric(12,2) NOT NULL`; status `text NOT NULL DEFAULT 'Pending approval'`; `criado_em timestamptz NOT NULL DEFAULT now()`; descrição/justificativa text nullable.                    | Um campo de aprovador atual não mantém histórico nem o valor aprovado.                                                                    |
| `eventos_auditoria`: `id`, `evento_anterior_id`, `entidade_tipo`, `entidade_id`, `tipo_evento`, `ator_id`, `regra_relacionada`, `correlacao_id`, `detalhes`, `evidencia_json`, `criado_em` | IDs text; `id` PK; `evento_anterior_id` FK autorreferente `UNIQUE` nullable; `entidade_tipo`, `entidade_id`, `tipo_evento` `NOT NULL`; `ator_id` FK nullable; `regra_relacionada` FK → `politicas_grc.codigo`; `evidencia_json jsonb`; `criado_em timestamptz NOT NULL DEFAULT now()`. | `detalhes` é texto nullable. Os campos genéricos de entidade não têm FK para o alvo. Trigger bloqueia `UPDATE` e `DELETE`.                |
| `alertas`: `id`, `regra_codigo`, `assunto_id`, `assunto_nome`, `titulo`, `descricao`, `evidencia_disponivel`, `severidade`, `status`, `decisao`, `justificativa_decisao`, `criado_em`      | `id text` PK; `regra_codigo text NOT NULL` FK; `assunto_id text NOT NULL`; título e severidade `text NOT NULL`; `evidencia_disponivel boolean NOT NULL DEFAULT false`; status `text NOT NULL DEFAULT 'Open'`; `criado_em timestamptz NOT NULL DEFAULT now()`; demais campos nullable.  | O assunto é referência polimórfica sem FK. Estados/severidade são livres.                                                                 |
| `evidencias`: `id`, `alerta_id`, `evento_auditoria_id`, `titulo`, `referencia_externa`, `criado_em`                                                                                        | `id text` PK; FKs text nullable para alerta e evento; `titulo text NOT NULL`; referência externa text nullable; data `timestamptz NOT NULL DEFAULT now()`.                                                                                                                             | Entidade própria. O seed associa linhas tanto a um alerta quanto a um evento; não impor exclusividade entre os dois vínculos sem decisão. |

No schema de origem da PR #2, RLS era aplicada às oito tabelas com `dev_acesso_total` para `anon` e `authenticated`. A migração atual remove essa política e aplica `backend_only_deny_clients` às dez tabelas. O trigger append-only de eventos também é preservado e reforçado na tabela renomeada.

O seed de origem da PR #2 contém dois usuários, quatro políticas, dois fornecedores, uma dependência, uma compra, três eventos encadeados, um alerta e três evidências. Os valores identificados como provisórios no seed não são decisões de negócio. A narrativa do seed para R03/R04 e a sequência de R01 não cobre integralmente as regras confirmadas; ver pendências ao final.

O protótipo atual do Figma é um rascunho e não define requisitos ou dados definitivos. Os dados fictícios do seed devem representar os gatilhos e efeitos de R01–R04, independentemente de mudanças no protótipo. A atualização do seed é responsabilidade da integrante responsável pelo banco, não desta documentação.

## Schema aplicado pela PR #13

O schema aplicado usa os dez nomes em inglês `snake_case`. As oito tabelas originais foram renomeadas e `purchase_approvals` e `security_assessments` foram criadas. As tabelas e campos abaixo correspondem ao SQL atual; regras de negócio ainda pendentes estão separadas no final deste documento.

| Tabela                  | Estado e finalidade                                                              |
| ----------------------- | -------------------------------------------------------------------------------- |
| `users`, `policies`     | Renomeadas de `usuarios` e `politicas_grc`; atores simulados e catálogo R01–R04. |
| `suppliers`             | Renomeada de `fornecedores`; inclui criticidade, checklist e estado de revisão.  |
| `supplier_dependencies` | Renomeada de `fornecedor_dependencias`; arestas dirigidas do grafo.              |
| `purchase_orders`       | Renomeada de `pedidos_compra`; `amount numeric(12,2)` e estado de compra.        |
| `purchase_approvals`    | Histórico de aprovação, com no máximo uma linha `valid` por compra.              |
| `security_assessments`  | Histórico de avaliações de segurança de fornecedores.                            |
| `audit_events`          | Renomeada de `eventos_auditoria`; sequência e encadeamento append-only.          |
| `alerts`                | Renomeada de `alertas`; posição FIFO e metadados de revisão.                     |
| `evidence`              | Renomeada de `evidencias`; evidência relacionada a alerta e/ou evento.           |

IDs de negócio permanecem `text`; `supplier_dependencies.id`, `audit_events.sequence_number` e `alerts.queue_position` são `bigint generated always as identity`.

### Integridade e estados aplicados

- `suppliers.review_status` aceita `pending`, `under_review`, `approved` e `flagged`; a Migration 4 define o default `pending`, compatível com o `CHECK` e com `database/schema.sql`.
- `suppliers.criticality`, `purchase_orders.status`, `alerts.severity`, `alerts.status`, `alerts.decision` e estados de aprovação/avaliação têm os `CHECK` constraints descritos no schema.
- `purchase_orders.amount` e `purchase_approvals.approved_amount` aceitam valores `>= 0`; a validação atual do backend de Compras exige valor estritamente positivo, portanto a aceitação de zero ainda requer alinhamento.
- Arestas duplicadas do mesmo tipo, auto-dependências, vínculos de evidência vazios, múltiplas aprovações válidas para a mesma compra e raízes múltiplas na cadeia de auditoria são bloqueados por constraints/índices.
- `alerts.queue_position`, `alerts.reviewed_by`, `alerts.reviewed_at` e `audit_events.sequence_number` estão aplicados. A ordem FIFO exclui `reviewed`; a elegibilidade de `in_review` segue pendente de alinhamento com a feature de Alertas.
- RLS restritiva `backend_only_deny_clients` está habilitada nas dez tabelas; a função do trigger de auditoria usa `search_path = ''`.

### Semânticas que continuam pendentes

- Confirmar com Alertas os estados `open`/`in_review`, a ausência de `subject_type` e os valores/efeitos de `alerts.decision`, em especial `resolved`.
- Confirmar com Fornecedores os estados de `review_status` (a implementação da feature usa `Reviewed`, diferente dos valores aceitos pelo banco).
- Confirmar com Compras o estado `rejected`, a aceitação de valor zero e se `purchase_orders.approver_id` será mantido como referência à aprovação vigente.
- Confirmar com os mantenedores o escopo global da raiz única em `audit_events_single_root_idx`; o schema atual implementa uma cadeia global.
- Permanecem pendentes os critérios de classificação/validade de avaliação R03 e a direção e semântica de risco R04.

## Mapeamento do schema de origem da PR #2 para o schema aplicado

| Tabela de origem          | Tabela aplicada         | Colunas do schema aplicado                                                                                                                                                                                                 |
| ------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `usuarios`                | `users`                 | `id`, `display_name`, `email`, `role`                                                                                                                                                                                      |
| `politicas_grc`           | `policies`              | `code`, `name`, `control`, `applied_action`, `description`, `iso27001_reference`, `active`                                                                                                                                 |
| `fornecedores`            | `suppliers`             | `id`, `name`, `category`, `country`, `legal_owner`, `review_status`, `criticality`, `check_legal_registration`, `check_tax_documentation`, `check_sanctions_screening`, `check_security_certification`, `last_verified_at` |
| `fornecedor_dependencias` | `supplier_dependencies` | `id`, `supplier_id`, `related_supplier_id`, `relation_type`                                                                                                                                                                |
| `pedidos_compra`          | `purchase_orders`       | `id`, `supplier_id`, `requester_id`, `approver_id`, `amount`, `description`, `business_justification`, `status`, `created_at`                                                                                              |
| —                         | `purchase_approvals`    | `id`, `purchase_order_id`, `approver_id`, `approved_amount`, `status`, `created_at`, `invalidated_at`                                                                                                                      |
| —                         | `security_assessments`  | `id`, `supplier_id`, `assessor_id`, `assessed_at`, `expires_at`, `result`, `evidence_data`, `created_at`                                                                                                                   |
| `eventos_auditoria`       | `audit_events`          | `id`, `sequence_number`, `previous_event_id`, `entity_type`, `entity_id`, `event_type`, `actor_id`, `related_policy_code`, `correlation_id`, `details`, `evidence_data`, `created_at`                                      |
| `alertas`                 | `alerts`                | `id`, `queue_position`, `policy_code`, `subject_id`, `subject_name`, `title`, `description`, `evidence_available`, `severity`, `status`, `decision`, `decision_justification`, `reviewed_by`, `reviewed_at`, `created_at`  |
| `evidencias`              | `evidence`              | `id`, `alert_id`, `audit_event_id`, `title`, `external_reference`, `created_at`                                                                                                                                            |

Os repositories expõem objetos de aplicação em inglês e não deixam controllers/services dependerem de nomes de coluna nem respostas cruas do cliente Supabase. O schema persistido atual usa os nomes ingleses acima. A conversão monetária deve ser exata: API aceita inteiro seguro `amountCents`; repository transforma em decimal compatível com `numeric(12,2)` sem aritmética binária aproximada e converte de volta, validando que o banco não contém fração menor que um centavo.

## Relacionamentos e R01–R04

- `users` 1:N `purchase_orders`, `purchase_approvals`, `security_assessments` e `audit_events`.
- `suppliers` 1:N `purchase_orders` e `security_assessments`; fornecedores N:N por arestas dirigidas em `supplier_dependencies`.
- `purchase_orders` 1:N `purchase_approvals` e eventos relacionados.
- `policies` 1:N `alerts` e eventos com regra relacionada.
- `alerts` e `audit_events` 1:N `evidence`; uma evidência pode relacionar-se a ambos conforme linhas existentes.

| Regra | Gatilho e efeito                                                                                                                                            | Dados/evidência                                                                                                                        |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| R01   | Alterar `amount` de compra aprovada: invalidar aprovação válida, atualizar valor/status para exigir nova aprovação e gravar alerta e evento de auditoria.   | `purchase_orders.amount/status`, histórico em `purchase_approvals`, `alerts`, `audit_events` e `evidence` se aplicável.                |
| R02   | Solicitante tenta aprovar a própria compra: bloquear, manter pendente e persistir alerta e evento antes da resposta HTTP `409`; não criar aprovação válida. | `purchase_orders.requester_id`, ator comparado no service, `alerts`, `audit_events` e evidência associada.                             |
| R03   | Hipótese inicial: fornecedor crítico sem avaliação atual (ausente ou vencida) gera alerta consultivo; suficiência/validade detalhadas seguem pendentes.     | `suppliers.criticality`, histórico em `security_assessments`, `alerts` e `evidence`.                                                   |
| R04   | Identificar risco indireto em dependências com DFS recursiva e tratamento de ciclos; critérios e semântica da relação seguem pendentes.                     | `supplier_dependencies` como entrada do grafo JS; `Map`/`Set`, DFS recursiva; caminho de evidência por fornecedor em alerta/evidência. |

## Decisões ainda pendentes

1. Critérios de classificação de `suppliers.criticality`, apesar dos valores permitidos e default já aplicados.
2. Regras de negócio de `purchase_approvals`, inclusive aceitação de valor zero e transições após reaprovação.
3. Campos mínimos, resultado, avaliador e semântica de `expires_at` em `security_assessments`.
4. Compatibilidade entre estados persistidos normalizados e valores usados pelos módulos, incluindo `suppliers.review_status`.
5. Se `purchase_orders.approver_id` continuará como compatibilidade/projeção após adotar o histórico oficial de aprovações.
6. Sentido e tipos de aresta de dependência, critério de risco R04 e política para evidências múltiplas.
7. Confirmar com a equipe o escopo global da raiz única, a ordenação por `sequence_number` e a estratégia de serialização do append concorrente; a feature segue o schema aplicado e sua serialização atual é local à instância.
8. A disponibilidade usa os registros de `evidence` com `alert_id` do alerta. O contrato da Migration 5 prevê sincronizar `alerts.evidence_available` com esses vínculos. O demo integrado deriva a mesma informação na leitura, sem depender da migration.
9. Política de exclusão/retenção, elegibilidade da FIFO, estados de revisão e semântica das decisões de alerta.
10. Limite máximo de `amountCents`, aceitação de compra sem fornecedor e regra de valor zero.
