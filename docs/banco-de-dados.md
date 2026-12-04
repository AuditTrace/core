# Banco de dados (Supabase / PostgreSQL)

Referência do schema PostgreSQL adotado no Supabase (`snake_case` em inglês). Os scripts completos estão em [database/schema.sql](../database/schema.sql), [database/seed.sql](../database/seed.sql) e nas migrations incrementais em `database/migrations/`.

## Inicialização do banco

- **Banco vazio:** execute `database/schema.sql` e, em seguida, `database/seed.sql`. Não execute também as migrations nesse banco.
- **Banco existente com o schema da PR #2:** aplique, em ordem crescente de timestamp, todas as migrations de `database/migrations/` (1 a 4). Essa sequência parte das tabelas originais em português e não substitui a inicialização de um banco vazio.
- A Migration 3 inclui linhas de exemplo somente quando os registros referenciados já existem; os dados completos e reproduzíveis ficam em `database/seed.sql`.

## Arquitetura de acesso e segurança

- O fluxo obrigatório da aplicação é **React → Express → Supabase/PostgreSQL**. O frontend não consulta o Supabase diretamente.
- Variáveis privilegiadas do Supabase (como chave `service_role`/secret ou string de conexão PostgreSQL) devem ficar exclusivamente no backend (`.env` server-side ignorado pelo Git), nunca em variáveis `VITE_*`.
- Todas as dez tabelas têm RLS habilitada com a política restritiva `backend_only_deny_clients` (`USING (false) WITH CHECK (false)`) para `anon` e `authenticated`, bloqueando acesso direto pela Data API enquanto o backend utiliza credenciais privilegiadas server-side.

## Tabelas

Todos os IDs de negócio são `text` (ex.: `PO-1042`, `SUP-001`, `USR-018`), exceto `supplier_dependencies.id`, `audit_events.sequence_number` e `alerts.queue_position`, que são `bigint generated always as identity`.

| Tabela                  | Colunas principais                                                                                                                                                                                                         |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`                 | `id`, `display_name`, `email`, `role`                                                                                                                                                                                      |
| `policies`              | `code`, `name`, `control`, `applied_action`, `description`, `iso27001_reference`, `active`                                                                                                                                 |
| `suppliers`             | `id`, `name`, `category`, `country`, `legal_owner`, `review_status`, `criticality`, `check_legal_registration`, `check_tax_documentation`, `check_sanctions_screening`, `check_security_certification`, `last_verified_at` |
| `supplier_dependencies` | `id`, `supplier_id`, `related_supplier_id`, `relation_type`                                                                                                                                                                |
| `security_assessments`  | `id`, `supplier_id`, `assessor_id`, `assessed_at`, `expires_at`, `result`, `evidence_data`, `created_at`                                                                                                                   |
| `purchase_orders`       | `id`, `supplier_id`, `requester_id`, `approver_id`, `amount`, `description`, `business_justification`, `status`, `created_at`                                                                                              |
| `purchase_approvals`    | `id`, `purchase_order_id`, `approver_id`, `approved_amount`, `status`, `created_at`, `invalidated_at`                                                                                                                      |
| `audit_events`          | `id`, `sequence_number`, `previous_event_id`, `entity_type`, `entity_id`, `event_type`, `actor_id`, `related_policy_code`, `correlation_id`, `details`, `evidence_data`, `created_at`                                      |
| `alerts`                | `id`, `queue_position`, `policy_code`, `subject_id`, `subject_name`, `title`, `description`, `evidence_available`, `severity`, `status`, `decision`, `decision_justification`, `reviewed_by`, `reviewed_at`, `created_at`  |
| `evidence`              | `id`, `alert_id`, `audit_event_id`, `title`, `external_reference`, `created_at`                                                                                                                                            |

## Relacionamentos (chaves estrangeiras)

| Coluna                                                      | Aponta para          | Exclusão   |
| ----------------------------------------------------------- | -------------------- | ---------- |
| `supplier_dependencies.supplier_id` / `related_supplier_id` | `suppliers.id`       | padrão     |
| `security_assessments.supplier_id`                          | `suppliers.id`       | `restrict` |
| `security_assessments.assessor_id`                          | `users.id`           | `restrict` |
| `purchase_orders.supplier_id`                               | `suppliers.id`       | padrão     |
| `purchase_orders.requester_id` / `approver_id`              | `users.id`           | padrão     |
| `purchase_approvals.purchase_order_id`                      | `purchase_orders.id` | `restrict` |
| `purchase_approvals.approver_id`                            | `users.id`           | `restrict` |
| `audit_events.previous_event_id`                            | `audit_events.id`    | padrão     |
| `audit_events.actor_id`                                     | `users.id`           | padrão     |
| `audit_events.related_policy_code`                          | `policies.code`      | padrão     |
| `alerts.policy_code`                                        | `policies.code`      | padrão     |
| `alerts.reviewed_by`                                        | `users.id`           | `restrict` |
| `evidence.alert_id`                                         | `alerts.id`          | `restrict` |
| `evidence.audit_event_id`                                   | `audit_events.id`    | `restrict` |

## Regras e restrições no banco

- **`audit_events` é append-only:** o trigger `trg_audit_events_immutable` (`public.block_audit_event_mutation()`, com `search_path = ''`) bloqueia `UPDATE` e `DELETE`.
- **Encadeamento global da trilha de auditoria:** `previous_event_id` é `UNIQUE`, impede auto-referência (`previous_event_id <> id`), e o índice único parcial `audit_events_single_root_idx` garante no máximo uma raiz (`previous_event_id IS NULL`). `sequence_number` fornece ordenação determinística.
- **Fila FIFO de alertas:** `alerts.queue_position` é uma coluna `identity` única e monotônica; o índice parcial `alerts_fifo_pending_idx` em `(queue_position ASC) WHERE status <> 'reviewed'` permite reidratar e consultar a fila em ordem FIFO determinística.
- **Revisão de alertas:** `reviewed_by` e `reviewed_at` são obrigatórios quando `status = 'reviewed'`.
- **Dependências entre fornecedores:** `CHECK (supplier_id <> related_supplier_id)` e `UNIQUE (supplier_id, related_supplier_id, relation_type)` impedem auto-dependências e arestas duplicadas do mesmo tipo.
- **Aprovação única vigente (R01):** o índice único parcial `purchase_approvals_one_valid_per_po_idx` permite no máximo uma linha `valid` por `purchase_order_id`.
- **Default de revisão de fornecedor:** `suppliers.review_status` usa `DEFAULT 'pending'`, compatível com `suppliers_review_status_check`.
- **Evidências:** `CHECK (alert_id IS NOT NULL OR audit_event_id IS NOT NULL)` exige ao menos um vínculo válido com alerta ou evento de auditoria.
- **Estados permitidos (`CHECK`):** valores padronizados em `snake_case` inglês (`pending_approval`, `approved`, `rejected`; `low`/`medium`/`high`/`critical`; `open`/`next_for_review`/`in_review`/`reviewed`; `valid`/`invalidated`; `passed`/`failed`/`incomplete`/`pending`).
