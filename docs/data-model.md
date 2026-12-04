# Modelo de dados do AuditTrace

**Status:** conciliação documental. “Schema existente na PR #2” descreve o SQL entregue, ainda com identificadores portugueses. “Modelagem alvo proposta” descreve a nomenclatura inglesa acordada; ela não está aplicada e seus ajustes serão realizados pela integrante responsável. Este documento não é migration.

O schema v2 na branch da PR #13 acrescenta `audit_events.sequence_number`, uma cadeia global com raiz única e a tabela `evidence` em inglês. Esses objetos ainda não estão em `develop`; a implementação de Auditoria desta branch depende da integração da PR #13 e segue esse formato provisoriamente, sujeito à confirmação da equipe sobre o escopo global.

## Convenções conciliadas

- O schema atual da PR #2 mantém os nomes e identificadores portugueses descritos abaixo. O modelo PostgreSQL alvo usa tabelas e colunas em inglês `snake_case`, sem trocar os identificadores textuais de negócio (`USR-018`, `SUP-001`, `PO-1042`, `EVT-410` etc.); `supplier_dependencies.id` pode permanecer `bigint identity` conforme definição final do schema.
- A API e o código usam nomes em inglês e IDs como strings. Enquanto o schema existente não for ajustado, repositories fazem o mapeamento temporário entre colunas portuguesas e contratos da aplicação; no modelo alvo, continuam isolando persistência e domínio.
- O valor monetário permanece `numeric(12,2)` no PostgreSQL. A API expõe `amountCents` como inteiro. Converter por representação decimal exata no repository, evitando cálculos monetários com ponto flutuante.
- Datas persistidas usam os tipos atuais do schema, com `timestamptz` para eventos/instantes e `date` para `ultima_verificacao`.
- Estados permitidos e checks sugeridos abaixo são propostas. Não se deve impor checks que rejeitem linhas atuais do seed sem antes alinhar os valores e atualizar fixtures em mudança aprovada.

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

O schema aplica RLS às oito tabelas e cria `dev_acesso_total` para `anon` e `authenticated`, com leitura/escrita amplas. A PR marca essa política como exclusiva de desenvolvimento, mas o SQL não limita o ambiente. Ela precisa ser substituída antes de usar o projeto Supabase compartilhado ou qualquer dado que não seja descartável. O trigger append-only de eventos deve ser preservado.

O seed existente contém dois usuários, quatro políticas, dois fornecedores, uma dependência, uma compra, três eventos encadeados, um alerta e três evidências. Os valores identificados como provisórios no seed não são decisões de negócio. A narrativa atual do seed para R03/R04 e a sequência de R01 não cobre integralmente as regras confirmadas; ver pendências ao final.

O protótipo atual do Figma é um rascunho e não define requisitos ou dados definitivos. Os dados fictícios do seed devem representar os gatilhos e efeitos de R01–R04, independentemente de mudanças no protótipo. A atualização do seed é responsabilidade da integrante responsável pelo banco, não desta documentação.

## Modelagem alvo proposta (não aplicada)

O modelo alvo usa os dez nomes acordados abaixo. O mapeamento identifica as tabelas existentes equivalentes; os nomes em inglês e as colunas em inglês ainda precisam ser aplicados ao schema pela integrante responsável. Os dois históricos novos complementam o que falta às regras. Campos e estados marcados como pendentes dependem de aprovação.

| Nome alvo               | Origem/estado                              | Descrição                                           |
| ----------------------- | ------------------------------------------ | --------------------------------------------------- |
| `users`                 | Mapeia `usuarios` existente                | Atores simulados.                                   |
| `policies`              | Mapeia `politicas_grc` existente           | Catálogo R01–R04.                                   |
| `suppliers`             | Mapeia `fornecedores` existente            | Dados e classificação proposta de criticidade.      |
| `supplier_dependencies` | Mapeia `fornecedor_dependencias` existente | Arestas dirigidas usadas para construir o grafo JS. |
| `purchase_orders`       | Mapeia `pedidos_compra` existente          | Compras; `amount` permanece `numeric(12,2)`.        |
| `purchase_approvals`    | Nova tabela proposta                       | Histórico necessário a R01 e R02.                   |
| `security_assessments`  | Nova tabela proposta                       | Histórico usado por R03.                            |
| `audit_events`          | Mapeia `eventos_auditoria` existente       | Preserva o trigger append-only.                     |
| `alerts`                | Mapeia `alertas` existente                 | Alertas e revisão.                                  |
| `evidence`              | Mapeia `evidencias` existente              | Entidade própria de evidência.                      |

Os IDs das entidades existentes continuam textuais após o ajuste de nomes. `supplier_dependencies.id` pode permanecer numérico identity; a responsável pelo schema confirma esse detalhe. Não converter IDs de negócio para UUID.

### Inclusão proposta em `suppliers`

| Campo candidato | Tipo candidato | Restrição candidata                                                               | Finalidade                                        |
| --------------- | -------------- | --------------------------------------------------------------------------------- | ------------------------------------------------- |
| `criticality`   | `text`         | `NOT NULL` após classificação de dados existentes; `CHECK` com valores acordados. | Permitir que R03 selecione fornecedores críticos. |

A equipe deve definir os valores e a regra de classificação antes de definir default/backfill. Não inferir criticidade a partir de país, categoria ou checklist.

### Tabela proposta `purchase_approvals`

| Campo candidato     | Tipo candidato  | Chave/restrição candidata                            | Finalidade                                                 |
| ------------------- | --------------- | ---------------------------------------------------- | ---------------------------------------------------------- |
| `id`                | `text`          | PK                                                   | Preservar padrão de identificadores textuais.              |
| `purchase_order_id` | `text`          | `NOT NULL`, FK → `purchase_orders.id`                | Compra aprovada.                                           |
| `approver_id`       | `text`          | `NOT NULL`, FK → `users.id`                          | Ator simulado aprovador.                                   |
| `approved_amount`   | `numeric(12,2)` | `NOT NULL`, não negativo, se valor zero for aceito   | Valor ao qual a decisão se aplica; base para detectar R01. |
| `status`            | `text`          | `NOT NULL`, `CHECK` proposto: `valid`, `invalidated` | Estado histórico da decisão.                               |
| `created_at`        | `timestamptz`   | `NOT NULL DEFAULT now()`                             | Momento da aprovação.                                      |
| `invalidated_at`    | `timestamptz`   | nullable                                             | Momento da invalidação por R01.                            |

Restrição proposta: índice único parcial em `purchase_order_id` para permitir no máximo uma aprovação `valid` por compra. R01 invalida a linha anterior e mantém o histórico; a nova aprovação cria outra linha. Não duplicar estado de histórico em `purchase_orders.approver_id`; decidir se o campo legado atual continua como projeção/compatibilidade ou deixa de ser usado pela aplicação.

### Tabela proposta `security_assessments`

| Campo candidato | Tipo candidato | Chave/restrição candidata                   | Finalidade                                      |
| --------------- | -------------- | ------------------------------------------- | ----------------------------------------------- |
| `id`            | `text`         | PK                                          | Preservar padrão textual.                       |
| `supplier_id`   | `text`         | `NOT NULL`, FK → `suppliers.id`             | Fornecedor avaliado.                            |
| `assessor_id`   | `text`         | FK → `users.id`, nulabilidade a decidir     | Ator simulado ou avaliação importada.           |
| `assessed_at`   | `timestamptz`  | `NOT NULL`                                  | Instante da avaliação.                          |
| `expires_at`    | `timestamptz`  | nulabilidade e regra a decidir              | Suporte à detecção de avaliação vencida em R03. |
| `result`        | `text`         | valores/check dependem do processo aprovado | Resultado consultável, se necessário ao MVP.    |
| `evidence_data` | `jsonb`        | nullable                                    | Evidência estruturada somente se aprovada.      |

Uma avaliação conta como vencida quando `expires_at` antecede o instante da análise, mas a semântica de expiração nula, resultado e campos mínimos ainda precisa de aprovação. Manter avaliações anteriores para histórico; não sobrescrever a linha anterior.

### Restrições de integridade sugeridas

São melhorias para uma alteração futura do schema, não afirmações sobre o SQL atual:

- `CHECK (amount >= 0)` em compra e `CHECK (approved_amount >= 0)` em aprovação, condicionado à decisão sobre zero.
- `CHECK` para estados acordados nas compras, alertas, avaliação de fornecedor e aprovações. Os valores do seed (`Pending approval`, `Pending`, `Under review`, `Open`, `Next for review`) precisam ser reconciliados antes de ativar checks. Preferir conjunto pequeno que corresponda às transições do MVP; não inventar rejeição, cancelamento ou prioridade.
- Unicidade em `(supplier_id, related_supplier_id, relation_type)` se a equipe confirmar que a mesma relação dirigida não pode ser duplicada. Manter arestas opostas distintas se a relação for dirigida.
- Um `CHECK` em `evidence` exigindo pelo menos um entre `alert_id` e `audit_event_id`. O seed atual preenche ambos; exigir exatamente um seria incompatível com os dados existentes sem decisão e adaptação.
- Verificação de coerência entre `alerts.evidence_available` e as linhas de `evidence`, ou derivação desse indicador. A tabela continua entidade própria; a equipe decide se mantém o booleano por compatibilidade.
- Referências `subject_id` e `entity_id` são polimórficas e não podem ter FK simples. Validá-las pelo service/repository; adicionar um discriminador formal só se a equipe aprovar.
- Índices em FKs e campos usados para listar alertas pendentes, eventos por entidade e dependências por fornecedor, com nomes/colunas definidos a partir das consultas implementadas.
- Manter FKs de auditoria sem exclusão em cascata. Preservar o trigger existente que bloqueia `UPDATE`/`DELETE` em `eventos_auditoria`, aplicado à tabela alvo `audit_events`.

## Mapeamento do schema existente para o modelo alvo

| Tabela atual PR #2        | Tabela alvo             | Exemplos de colunas alvo                                                                                                                                                  |
| ------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `usuarios`                | `users`                 | `id`, `display_name`, `email`, `role`                                                                                                                                     |
| `politicas_grc`           | `policies`              | `code`, `name`, `control`, `applied_action`, `description`, `iso27001_reference`, `active`                                                                                |
| `fornecedores`            | `suppliers`             | `id`, `name`, `category`, `country`, `legal_owner`, `review_status`, `criticality` (proposto)                                                                             |
| `fornecedor_dependencias` | `supplier_dependencies` | `id`, `supplier_id`, `related_supplier_id`, `relation_type`                                                                                                               |
| `pedidos_compra`          | `purchase_orders`       | `id`, `supplier_id`, `requester_id`, `approver_id`, `amount`, `description`, `business_justification`, `status`, `created_at`                                             |
| —                         | `purchase_approvals`    | `id`, `purchase_order_id`, `approver_id`, `approved_amount`, `status`, `created_at`, `invalidated_at` (proposta)                                                          |
| —                         | `security_assessments`  | `id`, `supplier_id`, `assessor_id`, `assessed_at`, `expires_at`, `result`, `evidence_data` (proposta)                                                                     |
| `eventos_auditoria`       | `audit_events`          | `id`, `sequence_number`, `previous_event_id`, `entity_type`, `entity_id`, `event_type`, `actor_id`, `related_policy_code`, `correlation_id`, `details`, `evidence_data`, `created_at` |
| `alertas`                 | `alerts`                | `id`, `policy_code`, `subject_id`, `subject_name`, `title`, `description`, `evidence_available`, `severity`, `status`, `decision`, `decision_justification`, `created_at` |
| `evidencias`              | `evidence`              | `id`, `alert_id`, `audit_event_id`, `title`, `external_reference`, `created_at`                                                                                           |

Os repositories expõem objetos de aplicação em inglês e não deixam controllers/services dependerem de nomes de coluna nem respostas cruas do cliente Supabase. Enquanto a integrante responsável não ajustar o schema, o repository pode mapear os nomes atuais em português; o modelo persistido alvo e os contratos da aplicação usam a nomenclatura inglesa acima. A conversão monetária deve ser exata: API aceita inteiro seguro `amountCents`; repository transforma em decimal compatível com `numeric(12,2)` sem aritmética binária aproximada e converte de volta, validando que o banco não contém fração menor que um centavo.

## Relacionamentos e R01–R04

- `users` 1:N `purchase_orders`, `audit_events` e (proposta) aprovações/avaliações.
- `suppliers` 1:N `purchase_orders` e (proposta) avaliações; fornecedores N:N por arestas dirigidas em `supplier_dependencies`.
- `purchase_orders` 1:N (proposta) `purchase_approvals` e eventos relacionados.
- `policies` 1:N `alerts` e eventos com regra relacionada.
- `alerts` e `audit_events` 1:N `evidence`; uma evidência pode relacionar-se a ambos conforme linhas existentes.

| Regra | Gatilho e efeito                                                                                                                                            | Dados/evidência                                                                                                                        |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| R01   | Alterar `amount` de compra aprovada: invalidar aprovação válida, atualizar valor/status para exigir nova aprovação e gravar alerta e evento de auditoria.   | `purchase_orders.amount/status`, histórico em `purchase_approvals` (proposta), `alerts`, `audit_events` e `evidence` se aplicável.     |
| R02   | Solicitante tenta aprovar a própria compra: bloquear, manter pendente e persistir alerta e evento antes da resposta HTTP `409`; não criar aprovação válida. | `purchase_orders.requester_id`, ator comparado no service, `alerts`, `audit_events` e evidência associada.                             |
| R03   | Hipótese inicial: fornecedor crítico sem avaliação atual (ausente ou vencida) gera alerta consultivo; suficiência/validade detalhadas seguem pendentes.     | `suppliers.criticality` (proposta), histórico em `security_assessments` (proposta), `alerts` e `evidence`.                             |
| R04   | Identificar risco indireto em dependências com DFS recursiva e tratamento de ciclos; critérios e semântica da relação seguem pendentes.                     | `supplier_dependencies` como entrada do grafo JS; `Map`/`Set`, DFS recursiva; caminho de evidência por fornecedor em alerta/evidência. |

## Decisões ainda pendentes

1. Valores de `suppliers.criticality`, critério de classificação e migração dos fornecedores já existentes.
2. Campos e estados finais de `purchase_approvals`, inclusive zero, validade única e transições após reaprovação.
3. Campos mínimos, resultado, avaliador e semântica de `expires_at` em `security_assessments`.
4. Estados permitidos compatíveis com registros do seed; decidir se valores armazenados serão normalizados ou mapeados pelo repository.
5. Se `purchase_orders.approver_id` continuará como compatibilidade/projeção após adotar histórico.
6. Sentido e tipos de aresta de dependência, critério de risco R04 e política para evidências múltiplas.
7. Confirmar com a equipe o escopo global da cadeia definido no schema v2 da PR #13 e como serializar append concorrente; esta feature segue provisoriamente a raiz global única do schema.
8. Se `alerts.evidence_available` será derivado ou mantido; manter `evidence` como entidade própria.
9. Política de exclusão/retenção, estados de revisão e campos de decisão do alerta, sem introduzir estados ainda não acordados.
10. Limite máximo de `amountCents`, aceitação de compra sem fornecedor e regra de valor zero.
