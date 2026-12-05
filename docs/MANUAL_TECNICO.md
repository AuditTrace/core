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

- **Representação:** listas de adjacência (`dependencies[]` em cada fornecedor); a aresta `A → B` significa que A depende de B.
- **Funcionamento:** busca em profundidade (`DFS`) recursiva, usando `Map` para adjacências, `Set` para fornecedores visitados e índices do caminho ativo para identificar ciclos. Retorna um caminho de evidência por fornecedor de risco e ciclos como caminhos fechados.
- **Complexidade:** a travessia é $O(V + E)$ em tempo e $O(V)$ em espaço auxiliar; materializar caminhos e ciclos custa adicionalmente $O(P)$, em que $P$ é a soma dos comprimentos retornados. A saída ocupa $O(P)$.

### Critérios implementados na demonstração de fornecedores

- Cada avaliação contém cinco respostas booleanas orientativas: política de segurança (`A.5.1`), controle de acesso (`A.5.15`), gestão de incidentes (`A.5.24`), cadeia de fornecimento (`A.5.21`) e vulnerabilidades técnicas (`A.8.8`).
- O score é a porcentagem de respostas positivas, arredondada para inteiro. `low` = 80–100, `medium` = 50–79, `high` = abaixo de 50; sem avaliação vigente o nível é `unassessed`.
- R03 identifica fornecedor de criticidade `critical` sem avaliação vigente. R04 considera risco níveis `medium`, `high` e `unassessed` nas dependências diretas ou indiretas. As regras são consultivas e não emitem alertas persistidos nesta versão.
- Os níveis e cortes são critérios didáticos do módulo, não uma classificação exigida pela ISO nem evidência de certificação.
- A implementação atual usa fixture em memória; reiniciar o processo restaura os dados iniciais.

---

### Agregação do Dashboard integrado

Considere `P` compras, `S` fornecedores, `C` códigos de política, `A` alertas, `T` eventos, `E` registros de `listEvidence` e `F ≤ S` fornecedores associados a alertas abertos. A projeção de Alertas agrupa evidências por `alertId` em um `Map` de `Set`s, com até `E` IDs distintos. A projeção e a agregação têm tempo esperado `O(P + S + C + A + T + E + F log F)` e espaço auxiliar `O(P + S + C + A + T + E)`, incluindo os índices e as coleções intermediárias. A ordenação de fornecedores responde pelo termo `F log F`. Cada janela de quatro registros recentes percorre a coleção com espaço constante para selecionar os itens.

O volume lido inclui os registros completos retornados pelos módulos. As cópias de alertas no repository podem incluir referências declaradas `evidenceIds`, com custo proporcional ao volume dessas referências. A projeção substitui essas referências pela lista confirmada e materializa até `A` alertas com até `E` IDs de evidências. O resumo final materializa contagens por política, `F` fornecedores afetados e os recortes recentes, incluindo os IDs de evidências e os eventos relacionados nos alertas selecionados.

A leitura integrada inclui o custo dos módulos. Em memória, Auditoria ordena os eventos no repository em `O(T log T)`, percorre a lista ligada e copia os registros. Fornecedores copia o catálogo, incluindo as dependências e os históricos, e ordena as avaliações de cada fornecedor em `O(h log h)` para seu histórico de tamanho `h`. O resumo aproveita a classificação retornada pelo serviço. As operações do Dashboard não executam DFS.

O recorte operacional da FIFO usa a mesma coordenação das gravações. Depois de localizar a cabeça pelo algoritmo existente, a contagem percorre `Q` IDs da fila e `A` alertas, incluindo o custo de cópia das `D` referências declaradas do repository. Esse passo custa `O(Q + A + D)` em tempo e espaço com a coleção de alertas, o array e o conjunto de IDs. A busca dos vínculos da cabeça no repository em memória percorre as `E` evidências e materializa apenas os vínculos correspondentes. A resposta contém uma contagem e, quando houver, um alerta com seus vínculos confirmados. O recorte não ordena a fila.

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

| Regra   | Prioridade | Condição e Resposta                                                                                                           | Controle de Referência                             |
| :------ | :--------- | :---------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------- |
| **R01** | P0         | Alterar valor aprovado invalida a aprovação anterior, exige nova aprovação e registra alerta e evento de auditoria.           | Política interna                                   |
| **R02** | P0         | Bloquear autoaprovação, manter a compra pendente e persistir alerta e evento da tentativa antes da resposta HTTP `409`.       | `A.5.3` (Segregação de funções)                    |
| **R03** | P1         | Identifica fornecedor crítico sem avaliação vigente e retorna achado consultivo; persistência de alertas ainda não integrada. | `A.5.19` (Segurança nas relações com fornecedores) |
| **R04** | P1         | Analisa riscos na cadeia com DFS recursiva, tratamento de ciclos e caminho de evidência; retorna achados consultivos.         | `A.5.21` (Cadeia de fornecimento de TIC)           |

- **Trilha de auditoria:** inspirada em `A.8.15` (registros de eventos).

---

## 4. Plano de Testes Mínimos (`console.assert`)

- **Estruturas:** lista vazia, inserção, ordem e atualização de `tail`; fila vazia e comportamento FIFO.
- **Integridade:** rejeição de ID duplicado; teste de revisão sem justificativa somente se a equipe aprovar essa exigência.
- **Políticas:**
  - `R02`: bloqueio de autoprovação, persistência de alerta/auditoria e resposta HTTP `409` posterior.
  - `R01`: alteração de valor aprovado invalidando aprovação vigente e registrando alerta/auditoria.
  - `R03`: fornecedor crítico sem avaliação ou com avaliação vencida.
  - `R04`: dependências com risco direto/indireto, caminho de evidência e ciclos.
- **Fluxo regular:** operação válida concluída sem geração indevida de alertas.

---

## 5. Registro de Uso de IA (Modelo)

| Data         | Módulo / Etapa                        | Sugestão da IA                                                                                                                                             | Decisão                         | Motivo e Validação pela Equipe                                                                                  |
| :----------- | :------------------------------------ | :--------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------ | :-------------------------------------------------------------------------------------------------------------- |
| 02/12/2026   | Documentação inicial                  | Consolidação de escopo, arquitetura e modelos de docs                                                                                                      | Ajustado                        | Adaptado pela equipe para refletir Vite, Supabase e divisão real de tarefas.                                    |
| 03/12/2026   | Banco de dados (Supabase)             | Padronização em inglês `snake_case`, novas tabelas (`purchase_approvals`, `security_assessments`), constraints, FIFO, cadeia de auditoria e RLS restritiva | Ajustado                        | Validado contra `docs/data-model.md`, advisors de segurança do Supabase e decisões confirmadas pela equipe.     |
| 04/12/2026   | Banco de dados (revisão)              | Migration 4 para `suppliers.review_status`, backfill condicional e conciliação da documentação do schema aplicado                                          | Ajustado                        | Aplicada no Supabase `audittrace` como `20261204132506`; consulta confirmou `DEFAULT 'pending'`.                |
| 04/12/2026   | Dashboard / revisão independente      | Codex auxiliou na nova tentativa, na pluralização dos rótulos e no registro das pendências de integração.                                                  | Aplicado na cópia de trabalho   | Validação local em Chrome com falhas simuladas, preservação da aba e identidade, rótulos e teclado.             |
| 05/12/2026   | Dashboard / integração demonstrativa  | Codex implementou a leitura coordenada, os indicadores, a consulta compartilhada com notificações e os testes.                                             | Aplicado na cópia de trabalho   | Suítes locais de domínio, HTTP e frontend executadas. A revisão independente pela equipe permanece pendente.    |
| 04/12/2026   | Auditoria e rastreabilidade           | Implementação da lista ligada, serviço append-only, repositórios para `audit_events`/`evidence` e consulta HTTP do histórico.                              | Ajustado                        | Código e testes `console.assert` revisados localmente; integração remota não executada.                         |
| 03/12/2026   | Compras (Julia)                       | Alternância local de atores demonstrativos, validação de capacidades e testes R01/R02                                                                      | Ajustado para mock da feature   | Testes locais de serviço e HTTP; revisão humana independente ainda pendente.                                    |
| 04/12/2026   | Fornecedores — revisão da PR #38      | Codex auxiliou na composição HTTP, padronização de erros, serialização em memória, cliente compartilhado e testes de regressão.                            | Ajustado em cópia de trabalho   | Contratos e testes locais revisados; serialização não comprova transação Supabase nem substitui revisão humana. |
| 03/12/2026   | Fornecedores — implementação original | Eliana desenvolveu o módulo original; o uso de Copilot foi informado pela equipe, sem confirmação independente no histórico Git consultado.                | Crédito original preservado     | O commit `378593f` identifica a autoria; detalhes da assistência devem ser confirmados com Eliana.              |
| 04/12/2026   | Fornecedores — recuperação e PR #38   | Julia, com auxílio do Codex, recuperou e integrou a contribuição original, preservando os commits de Eliana.                                               | Ajustado                        | O commit `8dc636a` documenta a intervenção; testes e revisão humana devem ser registrados separadamente.        |
| _DD/MM/AAAA_ | _Ex.: Lista ligada_                   | _..._                                                                                                                                                      | _Aceito / Rejeitado / Ajustado_ | _Testado com `console.assert` e revisado em PR._                                                                |

**Contribuição individual.** Victória Maciel implementou o Dashboard demonstrativo e os testes de agregação em `feat/dashboard`. Os ajustes desta revisão foram preparados com assistência do Codex.

**Integração do Dashboard.** A entrega em `feat/dashboard-integration` pertence à frente de arquitetura, UI/UX e integração atribuída a Victória Maciel. O Codex preparou as alterações nesta cópia de trabalho. As contribuições dos módulos de domínio entram pelas interfaces já integradas na PR #42.

**Consolidação demonstrativa em 05/12/2026.** O Codex auxiliou na auditoria da identidade entre módulos, no uso da seleção do cabeçalho em Compras e nas avaliações de Fornecedores, nos links de rastreabilidade e na cobertura de regressão. As mudanças usam os contratos existentes e aguardam revisão independente da equipe.

Na correção pós-revisão, o Codex implementou a projeção comum de vínculos de evidência, a recuperação de consultas pendentes e o reaproveitamento da lista de Alertas no popover. As correções incluem testes automatizados de regressão.

Na segunda rodada da PR #38, as correções propostas por Huann foram aceitas ou ajustadas conforme os contratos atuais. Não se adotou a alternativa de substituir transações reais por uma fila local de Promises; a fila protege apenas uma instância do service. A revisão humana final permanece pendente.

Responsabilidades individuais e coletivas estão em [DIVISAO_DE_TAREFAS.md](DIVISAO_DE_TAREFAS.md). O fluxo de onboarding está em [ONBOARDING.md](ONBOARDING.md).
