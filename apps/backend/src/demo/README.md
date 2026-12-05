# Base demonstrativa integrada

Na sessão inicial há 12 compras, 8 fornecedores, 7 avaliações, 9 dependências, 3 alertas e 3 evidências vinculadas aos alertas e aos respectivos eventos de auditoria. O instante de `now` referencia as datas fictícias; o relógio operacional de Fornecedores avança separadamente e pode ser injetado em testes. A composição rejeita serviços demonstrativos incompletos antes de montar as rotas, sem recorrer aos serviços padrão ou ao Supabase remoto.

As rotas demonstrativas de leitura de Alertas projetam `evidenceIds` e `evidenceAvailable` a partir de `auditService.listEvidence()`, sem alterar o serviço compartilhado nem duplicar registros. Alertas novos sem evidência continuam com lista vazia. A fonte oficial dos vínculos é Auditoria; o modo padrão não recebe essa projeção.

`createSeededDemoServices()` em [scenarios.js](./scenarios.js) cria uma composição nova com `createDemoServices()` e `createSupplierRepository([])`. Não aceita repositories externos, não lê `.env` e não importa o cliente Supabase. Os registros são criados exclusivamente pelos serviços públicos de Compras e Fornecedores; Alertas e Auditoria recebem apenas os efeitos que esses casos de uso realmente produzem. Não há fallback para banco ou dados legados.

Com a autorização da responsável pela arquitetura, [server.js](../server.js) aguarda o inicializador antes de abrir a porta e entrega a composição pronta a [app.js](../app.js), que monta as rotas oficiais. O modo padrão continua usando sua composição anterior; somente `--demo` seleciona esta base. A chamada direta `createApp({ demo: true })` continua criando uma sessão vazia para os testes isolados existentes.

## Carteira e cenários

| ID em repository vazio | Fornecedor | Criticidade | Avaliação | Risco retornado |
| --- | --- | --- | --- | --- |
| SUP-001 | Nexora Cloud | critical | vigente | low |
| SUP-002 | DataShield | critical | vencida | unassessed |
| SUP-003 | Vertex Networks | high | vigente | medium |
| SUP-004 | CoreStack | critical | ausente | unassessed |
| SUP-005 | Lumina Systems | medium | vigente | low |
| SUP-006 | Atlas Hardware | high | vencida | unassessed |
| SUP-007 | Synapse Digital | high | vigente | high |
| SUP-008 | Prime Office | low | vigente | low |

As sete avaliações são relativas ao relógio da sessão: cinco vigentes, duas vencidas. Os cinco critérios booleanos são pontuados pelo serviço, sem gravação direta do risco. Oito fornecedores abrangem três de criticidade `critical`, três `high`, um `medium` e um `low`. Uma avaliação ausente ou vencida gera risco exibido `unassessed`, não uma classificação artificial `critical`.

Nove arestas direcionadas incluem Nexora → Vertex → DataShield → CoreStack, Nexora → Synapse → Atlas, convergência Vertex/Synapse → Atlas e ciclo CoreStack → Nexora. Prime Office permanece isolada. A DFS oficial apresenta **um caminho por fornecedor de risco**, mesmo quando duas rotas convergem; a lista de arestas preserva ambas.

As 12 compras incluem quatro aprovadas, duas rejeitadas e seis `pending_approval`. Entre as seis pendentes, quatro nunca foram aprovadas e duas têm aprovação invalidada pela R01; “nova aprovação” não é um status persistido. Os IDs das compras são UUIDs gerados pelos serviços em cada sessão, retornados no objeto `ids.purchaseIds`. O catálogo de fornecedores e o seletor de Compras devem consultar a mesma composição.

| Chave de `purchaseIds` | Caso | Ator para apresentação |
| --- | --- | --- |
| `r01-live` | Nexora, R$ 48.000,00, aprovada; alterar para R$ 57.000,00 | USR-002 edita; USR-003 reaprova |
| `r02-live` | DataShield, R$ 18.500,00, pendente | USR-004 tenta aprovar a própria compra |
| `network`, `module` | Aprovação invalidada prévia, com alerta e evento R01 | USR-003 pode reaprovar |
| `monitoring` | Tentativa histórica de autoaprovação R02, ainda pendente | USR-004 foi bloqueada |
| `erp`, `storage` | Rejeições com motivo e evento de Auditoria | USR-003 rejeitou |

O inicializador produz três alertas (duas R01, uma R02) e cinco eventos de auditoria (duas rejeições, duas R01, uma R02). O serviço de aprovação atual não escreve evento de auditoria em aprovações legítimas. R03/R04 são consultas ao serviço de Fornecedores e não geram alertas persistidos no código atual. Não foram inventados registros para preencher indicadores.

## Execução e restauração

Na raiz deste worktree, execute `npm run dev:backend:demo` e, em outro terminal, `npm run dev:frontend`. O proxy Vite oficial espera o backend na porta 3000. Confirme `GET /api/health` com a mensagem `in-memory` e o cabeçalho `X-AuditTrace-Persistence: memory-demo`. Execute `node --test apps/backend/src/demo/scenarios.test.js apps/backend/src/demo/scenarios.api.test.js` para validar a base e os endpoints.

Para reiniciar a apresentação, encerre somente o processo do backend demonstrativo e execute `npm run dev:backend:demo` novamente. O servidor cria novos repositories vazios, sem acumular registros da sessão anterior nem apagar dados persistidos. O resultado do inicializador fornece `services` e os IDs efetivos. A API padrão sem `--demo` não deve ser usada para validar esta base. Não chame o inicializador com serviços ou repositories de Supabase.

As rotas de Compras, Fornecedores, Alertas, Auditoria e Políticas foram verificadas pela API oficial com a mesma sessão. `app.js` e `server.js` contêm apenas a injeção da composição demonstrativa e a inicialização antes de `listen`. Não foi necessário alterar `demoServices.js`, Dashboard, serviços de negócio, schemas ou contratos HTTP. O Dashboard atual ainda mostra indicadores estáticos divergentes da API (5 compras e 7 alertas na prévia conferida, contra 12 e 3); Victória deve ajustar o consumo, sem atribuir esses números à nova base.

## Roteiro curto

1. Victória: abrir o Dashboard e confirmar que os indicadores vêm das APIs da sessão, não de constantes estáticas. Conferir 8 fornecedores e 12 compras (4 aprovadas, 2 rejeitadas, 6 pendentes, das quais 2 exigem nova aprovação).
2. Julia: localizar `r01-live` pela descrição, selecionar USR-002 e alterar R$ 48.000,00 para R$ 57.000,00; observar invalidação, alerta e evento. Selecionar USR-003 para reaprovar.
3. Julia: localizar `r02-live`, selecionar USR-004 e tentar aprovar; conferir HTTP 409, compra pendente, alerta e evento. Consultar DataShield e CoreStack para R03; analisar SUP-001 para R04, caminhos indiretos e ciclo.
4. Huann: localizar os alertas R01/R02 vinculados aos IDs de Compras retornados em `purchaseIds`, revisar conforme o fluxo existente e explicar a fila FIFO.
5. Brunna: consultar os eventos dessas compras, incluindo o `previousEventId`, e explicar a lista ligada e a rastreabilidade. Não atribuir eventos de aprovação legítima inexistentes.

O frontend deverá usar os IDs de compra retornados na sessão; eles não são fixos. Os atores são demonstrativos, não autenticação real. Esta base é fictícia e exclusivamente local.

## Uso de IA

Na revisão da PR #44, Codex auxiliou na correção do relógio, validação da composição, vínculo de evidências pelos contratos públicos e projeção de leitura dos alertas demonstrativos, além de testes e documentação direcionados. As correções foram confrontadas com os serviços existentes; revisão humana continua necessária.

Na revisão final, Codex auxiliou a distinguir composição omitida de `null` explícito e a testar falha da consulta complementar após uma revisão já confirmada, sem alterar o contrato de Alertas.

Codex auxiliou na preparação do inicializador, testes e documentação desta branch. As sugestões foram confrontadas com os serviços e verificadas por testes locais; não são atribuídas às implementações originais dos demais integrantes. A revisão automatizada complementa, mas não substitui, revisão humana.
