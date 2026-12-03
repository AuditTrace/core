# Manual Técnico — AuditTrace

Modelo de referência técnica consolidando estruturas de dados, complexidade Big O, contratos de domínio, regras GRC (ISO/IEC 27001:2022), plano de testes e registro de IA.

> [!NOTE]
> Documento em revisão — criado como modelo para validação da equipe antes do versionamento final.

---

## 1. Estruturas de Dados e Complexidade (Big O)

A lógica central (`core`) deve funcionar em JavaScript puro, sem dependências de React, para ser testável diretamente.

| Estrutura | Uso no Projeto | Complexidade Principal | Observações |
| :--- | :--- | :--- | :--- |
| **Map** | Indexação de pedidos, fornecedores e alertas por ID | $O(1)$ médio* | *Assumindo tabela hash; ECMAScript não garante $O(1)$. |
| **Set** | IDs únicos e controle de nós visitados na DFS | $O(1)$ médio* | Evita ciclos e duplicidades. |
| **Lista ligada própria** | Histórico de eventos por pedido (`head` e `tail`) | Inserir na cauda: $O(1)$ <br> Leitura recursiva: $O(n)$ | Implementada do zero com funções e objetos (sem classes). Usar acumuladora sem copiar array a cada passo. |
| **Fila FIFO** | Alertas aguardando revisão | Enfileirar / desenfileirar: $O(1)$ | Implementada com nós ligados ou índices (evitar `Array.shift()` como operação central). |
| **Array / Object** | Políticas, critérios e listagens | Varredura: $O(n)$ | Uso geral para coleções pequenas e iterações. |

### Algoritmo de Risco na Cadeia de Fornecedores (`DFS`)

- **Representação:** listas de adjacência (`dependencies[]` em cada fornecedor).
- **Funcionamento:** busca em profundidade (`DFS`) recursiva, visitando cada fornecedor uma única vez com `Set` e registrando predecessores para reconstruir o caminho até o risco e evitar ciclos.
- **Complexidade:** $O(V + E)$ em tempo e $O(V)$ em espaço auxiliar (onde $V$ são fornecedores e $E$ são dependências).

---

## 2. Modelo de Dados e Contrato do Motor

### Entidades Mínimas

| Entidade | Campos Essenciais |
| :--- | :--- |
| `User` | `id`, `name`, `roles` |
| `Purchase` | `id`, `requesterId`, `supplierId`, `amountCents`, `approvedAmountCents`, `approvalStatus` |
| `Supplier` | `id`, `name`, `criticality`, `riskLevel`, `dependencies[]`, `assessment` |
| `AuditEvent` | `id`, `type`, `entityId`, `actorId`, `timestamp`, `payload` |
| `Alert` | `id`, `policyId`, `entityId`, `severity`, `evidenceIds[]`, `status`, `blocking`, `review` |
| `Review` | `reviewerId`, `decision`, `justification`, `timestamp`, `evidenceIds[]` |

### Contrato do Motor de Políticas

`evaluatePolicies(event, context)` recebe o evento e o estado necessário, aplica as políticas pertinentes e retorna resultados estruturados contendo:
- `policyId`, `violated`, `severity`, `blocking`, `evidenceIds`, `affectedEntities` e `recommendation`.

### Invariantes para Validar

- IDs únicos e referências existentes.
- Valores positivos em centavos (`amountCents`).
- Aprovação sempre vinculada ao valor vigente.
- Justificativa não vazia ao registrar revisão de alerta.
- Evidências referenciando eventos reais (incluindo tentativas bloqueadas).

---

## 3. Mapeamento GRC (Políticas × ISO/IEC 27001:2022)

> Políticas didáticas inspiradas em controles selecionados da ISO/IEC 27001:2022; não representam certificação oficial.

| Regra | Prioridade | Condição e Resposta | Controle de Referência |
| :--- | :--- | :--- | :--- |
| **R01** | P0 | Alterar valor aprovado invalida a aprovação anterior, gera alerta e exige nova aprovação. | Política interna |
| **R02** | P0 | Solicitante tenta aprovar o próprio pedido: bloquear ação, manter pendência e registrar tentativa. | `A.5.3` (Segregação de funções) |
| **R03** | P1 | Fornecedor crítico sem avaliação suficiente: gerar alerta e encaminhar para revisão. | `A.5.19` (Segurança nas relações com fornecedores) |
| **R04** | P1 | Dependência direta ou indireta crítica: gerar alerta com caminho completo e evidências. | `A.5.21` (Cadeia de fornecimento de TIC) |

- **Trilha de auditoria:** inspirada em `A.8.15` (registros de eventos).

---

## 4. Plano de Testes Mínimos (`console.assert`)

- **Estruturas:** lista vazia, inserção, ordem e atualização de `tail`; fila vazia e comportamento FIFO.
- **Integridade:** rejeição de ID duplicado; revisão sem justificativa.
- **Políticas:**
  - `R02`: bloqueio de autoprovação e registro da tentativa.
  - `R01`: alteração de valor aprovado invalidando aprovação vigente.
  - `R03`: fornecedor crítico sem avaliação gerando alerta.
  - `R04`: DFS com dependências compartilhadas, ciclos e risco crítico indireto.
- **Fluxo regular:** operação válida concluída sem geração indevida de alertas.

---

## 5. Registro de Uso de IA (Modelo)

| Data | Módulo / Etapa | Sugestão da IA | Decisão | Motivo e Validação pela Equipe |
| :--- | :--- | :--- | :--- | :--- |
| 02/12/2026 | Documentação inicial | Consolidação de escopo, arquitetura e modelos de docs | Ajustado | Adaptado pela equipe para refletir Vite, Supabase e divisão real de tarefas. |
| *DD/MM/AAAA* | *Ex.: Lista ligada* | *...* | *Aceito / Rejeitado / Ajustado* | *Testado com `console.assert` e revisado em PR.* |
