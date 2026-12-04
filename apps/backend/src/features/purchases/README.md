# Compras — implementação local

## Integração incremental com Fornecedores (04/12/2026)

`createPurchaseService` aceita `getSupplier(supplierId)` injetado na composição. Quando presente, o cadastro consulta a fonte oficial de Fornecedores no backend e rejeita um ID inexistente com `SUPPLIER_NOT_FOUND`/HTTP 404 antes de gravar a compra. A prévia isolada mantém essa dependência ausente explicitamente; a composição integrada temporária injeta a mesma carteira em memória usada pela página de Fornecedores. O teste HTTP integrado confirmou cadastro vinculado, alteração de nome, bloqueio de exclusão vinculada, R01 e R02. Esses resultados não demonstram persistência Supabase ou transações de banco.

O formulário aceita ID manual apenas quando o catálogo responde 404 na prévia isolada explicitamente configurada (`VITE_PURCHASES_ISOLATED_DEMO=true` ou o servidor local dedicado em `127.0.0.1:5174`). Na prévia integrada a ausência da rota é erro e bloqueia o cadastro. A identificação pela porta existe para preservar o processo demonstrativo antigo e seus dados em memória sem reiniciá-lo; deve ser retirada após a substituição definitiva desse servidor.

Esta intervenção foi assistida por Codex e pertence à Julia. Não altera a autoria da implementação original de Fornecedores da Eliana. A montagem na API principal, a equivalência de estados do schema e o mecanismo transacional definitivo permanecem decisões coletivas.

Esta feature implementa cadastro, consulta e listagem, aprovação, edição de valor,
R01 e R02 em JavaScript. O servidor de demonstração é
`node apps/backend/src/features/purchases/demo.server.js`, na porta 3000.
O servidor principal ainda não monta estas rotas; a composição com as features
de alertas/auditoria e a persistência real exige alinhamento com suas responsáveis.

## Estado existente

- `POST /api/purchases`, `GET /api/purchases`, `GET /api/purchases/:purchaseId`,
  `POST /api/purchases/:purchaseId/approvals` e
  `PATCH /api/purchases/:purchaseId` (alteração do valor).
- `GET /api/purchases/:purchaseId/history` lista aprovações e
  `GET /api/purchases/:purchaseId/trace` expõe aprovações, alertas e eventos
  efetivamente fornecidos pelos leitores injetados. Se um leitor externo não
  estiver disponível, seu campo é `null`, não um registro fictício.
- `POST /api/purchases/:purchaseId/rejection` é fluxo demonstrativo **provisório**:
  muda o estado para `rejected` e grava um evento de auditoria, sem criar alerta.
  Nome da rota, motivo opcional e efeito de auditoria dependem de alinhamento.
- `GET /api/purchases/demo-actors` lista atores da demonstração local. Fora
  dessa composição, responde `503`.
- R02 bloqueia a autoaprovação, registra alerta e evento no mock transacional
  antes da resposta 409 e mantém a compra pendente.
- R01 invalida a aprovação vigente somente quando o valor de uma compra aprovada
  muda. O histórico é mantido; a compra volta a pendente, gera alerta/evento e
  pode receber uma nova aprovação.
- A página de compras consulta a API e oferece cadastro, detalhe, aprovação,
  edição do valor, busca, filtros, ordenação e paginação locais. O layout interno
  segue `AuditTrace_Compras_Isolada.html`, disponibilizado pela Victória:
  cabeçalho da página, quatro indicadores, tabela, filtros, abas, paginação,
  modais e seletor demonstrativo no rodapé. Não foram copiados o App Shell nem
  os dados, scripts e regras simuladas do HTML. Os IDs de ator são simulados;
  não há autenticação ou permissões reais.
- A página reutiliza o cliente HTTP e os componentes visuais compartilhados.
  Cadastro, edição e análise exibem falhas no contexto da operação, preservando
  os campos e o modal quando é possível corrigir ou repetir a tentativa. A
  edição usa o mesmo diálogo acessível da análise; a seleção de outro pedido
  descarta imediatamente o histórico anterior e ignora respostas atrasadas.
  Valor em reais deve usar vírgula decimal (por exemplo, `12,50`).
- A composição demonstrativa usa o tratamento HTTP compartilhado também para
  JSON malformado; isso não altera a composição da API principal.

## Limites da demonstração

O repositório `repository.memory.js` e o mock `governance.memory.js` armazenam
dados apenas durante o processo Node. Reiniciar o servidor apaga os dados. O
mock de transação prepara alterações e as confirma ao final do callback, mas
**não é uma transação PostgreSQL**. Não há fallback silencioso para ele:
`demo.server.js` e `preview.server.js` o escolhem explicitamente. Com Vite, a
página usa o servidor de API na porta 3000; a pré-visualização integrada serve
a página e a API na porta 5174. A montagem no `app.js` principal segue pendente.

IDs são strings opacas sensíveis a maiúsculas/minúsculas, sem espaços nas
extremidades; a API os rejeita em vez de normalizar silenciosamente. O limite
monetário provisório é 1 a 999.999.999.999 centavos (`numeric(12,2)`).
`description` e `businessJustification` permanecem opcionais conforme o
contrato proposto. Todas essas decisões exigem confirmação coletiva.

## Alternância e permissões demonstrativas

`actors.demo.js` define um diretório local injetado por `demo.app.js` nos dois
servidores de prévia. Os IDs `USR-001` a `USR-003` acompanham o mock do App
Shell; `USR-004` é um ator adicional com dupla capacidade para demonstrar R02.
São fixtures, não usuários do Supabase nem perfis oficiais. O frontend carrega
a lista pela API, sem manter outra lista de atores. A seleção fica no estado
local da página de Compras: não toca na `identityStore` global, em outras
páginas nem nos dados do servidor. Ao trocar o ator, modais de operação são
fechados, o motivo de rejeição é limpo e o formulário de cadastro é remontado.
Durante uma escrita, a troca fica bloqueada. Ao voltar à rota, o ator local
retorna ao solicitante padrão; as compras persistem enquanto o processo Node
estiver ativo.

| Ator | Capacidades locais |
| --- | --- |
| `USR-001` auditor | Consulta compras e registros disponíveis; não escreve. |
| `USR-002` solicitante | Cria e altera as próprias compras; não decide. |
| `USR-003` aprovador | Decide compras de terceiros; não cria nem altera. |
| `USR-004` solicitante/aprovador | Cria, altera as próprias compras e decide compras de terceiros; aprovação própria ativa R02. |

O botão e o modal de cadastro aparecem somente para quem pode solicitar.
O solicitante dispõe de um filtro local **Minhas solicitações**, sem restringir
a visibilidade pela API. A tabela mostra primeiro compras pendentes para o
aprovador na ordenação por cadastro, com detalhes e ações no modal conforme o
perfil. Os quatro indicadores mantêm a mesma composição visual para todos os
perfis; ações e permissões demonstrativas variam. O indicador de
reaprovação usa o histórico já exposto por `GET /:purchaseId/history` para
cada compra pendente: só conta aprovações efetivamente invalidadas. Se a
consulta falhar, indica indisponibilidade, sem inventar resultados. O ator
duplo mantém a ação de autoaprovação **apenas para demonstrar R02**, não como
recomendação de produto. O auditor pode consultar histórico, alertas e eventos
relacionados às compras, sem ações de escrita.

Compras consulta `GET /api/suppliers` pelo `apiClient` compartilhado, quando a
rota da feature de Fornecedores estiver composta. A resposta `{ data: Supplier[] }`
fornece nomes para tabela, detalhes, pesquisa e filtro; a seleção no cadastro
preserva o ID original. A rota ainda não existe na API demonstrativa isolada:
somente nesse caso (HTTP 404) permanece a entrada manual de ID, identificada
como não validada, para preservar a prévia. Outras falhas de consulta impedem
o cadastro e são mostradas; fornecedor ausente na lista é sinalizado, sem nome
inventado. A verificação de existência no backend continua pendente da
composição pública de Fornecedores. A tabela marca políticas não carregadas
como **Não disponível**; para a compra selecionada, utiliza apenas alertas
efetivamente retornados pelo trace.
Não importa os fornecedores fictícios ou eventos fabricados do HTML. A aba de
rejeitadas preserva o fluxo demonstrativo, embora não exista no HTML de
referência. A paginação apresenta seis linhas por página, conforme o HTML.

No modal, descrição e justificativa aparecem como não informadas quando
ausentes. A rejeição permanece um fluxo demonstrativo provisório; o motivo
opcional é enviado ao backend e registrado no evento de auditoria do mock.

O backend demonstrativo valida ID, existência e capacidade. Ator desconhecido
recebe `404 ACTOR_NOT_FOUND`; falta de capacidade recebe `403 ACTOR_FORBIDDEN`;
autoaprovação por quem **possui** capacidade de aprovar recebe `409
SELF_APPROVAL_FORBIDDEN`, após alerta e auditoria no mock. Assim, ausência de
permissão e R02 são resultados distintos. O `actorId` continua sendo declarado
pelo cliente: estas verificações **não são autenticação nem autorização segura
de produção**. Sem o diretório injetado, R02 e validação de IDs continuam,
mas não há checagem de capacidade. A integração futura com a identidade
coletiva depende de alinhamento com Victória; a troca de fixture por usuários
do banco depende de Bruna e não é pressuposta aqui. O seed v2 usa outros IDs.

### Roteiro de apresentação

1. Escolha `USR-002`, crie uma compra de `R$ 4.500,00` com `SUP-001` e mostre
   que está pendente, sem ação de aprovação para esse perfil.
2. Escolha `USR-003`, abra o mesmo pedido e aprove pelo modal.
3. Retorne a `USR-002`, altere para `R$ 5.200,00` e mostre R01, histórico,
   alerta, auditoria e necessidade de nova decisão.
4. Volte a `USR-003`, re-aprove e compare as duas aprovações históricas.
5. Escolha `USR-004`, crie outra compra e tente aprová-la: a API responde
   `409` por R02 e preserva a compra pendente e os efeitos do mock.
6. Escolha `USR-001` para consultar sem ações de escrita.
7. Navegue para outra página e verifique que a seleção local não mudou a
   identidade global do App Shell.

A integração Supabase depende da tabela de aprovações na branch de schema v2,
dos campos finais, da estratégia transacional e do alinhamento com as
responsáveis por banco, alertas, auditoria e integração.
O mock faz pré-validação antes de aplicar operações síncronas em memória; isso
não garante atomicidade entre serviços nem equivale a transação PostgreSQL.

## Complexidade e validação

`Map` permite consulta por ID em O(1) médio. Listagem e filtros percorrem
`n` compras em O(n); busca na página também é O(n) no número de compras
(desconsiderando o comprimento das strings). Ordenar `k` resultados custa
O(k log k), depois de indexar a ordem de inserção em O(n). O histórico de
aprovações por compra é um array: localizar a aprovação vigente custa O(a),
onde `a` é o número de aprovações daquela compra.
O diretório constrói um `Map` em O(u) tempo/espaço para `u` atores; consulta
um ator em O(1) médio e listagem copia O(u) itens. A troca local procura em
O(u), sem percorrer ou alterar compras. Listar/filtrar compras usa O(n) tempo
e espaço para as cópias; ordenar `k` visíveis custa O(k log k) tempo e O(k)
espaço adicional. A linha do tempo junta `m=a+l+e` aprovações, alertas e
eventos em O(m log m) tempo e O(m) espaço, além do custo dos leitores externos.
Identificar reaprovações faz até `p` consultas HTTP de histórico para `p`
compras pendentes. No cliente, examinar os respectivos históricos custa
O(a_total) tempo e O(a_total + p) espaço, onde `a_total` é o total de aprovações
retornadas; no mock, cada consulta copia O(a) aprovações. O indicador não usa
dados fixos. A alternativa de agregar essa projeção na listagem reduziria as
requisições, mas alteraria o contrato HTTP compartilhado e exige alinhamento.
O filtro por fornecedor constrói um `Set` de até `n+s` IDs em O(n+s)
tempo/espaço, com `n` compras e `s` fornecedores retornados. O catálogo é
indexado num `Map` em O(s) tempo/espaço; consultar o nome de uma linha custa
O(1) médio. Pesquisar fornecedores no cadastro custa O(s) por alteração da
busca; filtrar compras examina O(n) linhas. A paginação usa `slice` de até seis
registros em O(6) tempo/espaço. Uma consulta HTTP ao catálogo alimenta nomes,
filtro e seleção; políticas não recebem dados inventados.
Arrays para buscar um ator custariam O(u) em cada operação do backend; usar o
estado global do App Shell quebraria o isolamento da demonstração. Nenhuma
estrutura acadêmica foi acrescentada artificialmente. Fila, lista ligada e
DFS continuam sob responsabilidade dos respectivos módulos da equipe.

Execute `node --test apps/backend/src/features/purchases/*.test.js` para
verificar casos de regra, falha de auditoria e fluxo HTTP. Há
`console.assert` para a transição R01 e para a consulta em `Map`.
O teste de clonagem após rejeição verifica que mutar a resposta não altera o
registro do `Map`; o teste de JSON malformado verifica HTTP 400 com envelope
de erro. A proteção contra respostas atrasadas do histórico usa contador de
requisições e cancelamento: O(1) em tempo e espaço adicionais por troca de
seleção ou ator, além do custo da consulta HTTP e dos dados retornados.

## Registro de IA

Assistência de IA foi usada para implementar e testar o protótipo local de
compras, a regra R01/R02, a rota HTTP e a página. A equipe deve revisar os
campos, estados, comportamento de rejeição, transações e integração antes
da incorporação ao produto; estes pontos não foram atribuídos como decisões
aprovadas.
Em 03/12/2026, a IA também sugeriu o diretório demonstrativo, checagens de
capacidade no serviço, roteiro de R01/R02 e testes de alternância. Essas
sugestões foram adaptadas à feature e verificadas em testes locais; a revisão
humana independente da equipe continua pendente.
No refinamento visual da mesma data, a IA auxiliou a destacar a Central de
aprovações, o modal de análise e o indicador de reaprovação derivado do
histórico; o fluxo foi conferido na prévia local, sem validar integração real.
Na revisão incremental dos apontamentos de Huann, a IA auxiliou a corrigir a
seleção e o histórico, padronizar os diálogos, posicionar mensagens de erro,
reutilizar o cliente HTTP e cobrir a clonagem defensiva e o JSON malformado.
As mudanças foram submetidas a testes locais e à inspeção visual da prévia;
integrações coletivas e revisão humana seguem necessárias.
Na adaptação do HTML oficial, a IA auxiliou a traduzir a estrutura visual para
React e CSS restrito à feature, preservando as operações reais. A fidelidade
visual e a adequação dos campos indisponíveis ainda requerem avaliação humana.
Em 04/12/2026, a IA auxiliou a corrigir o contraste local dos botões e o
espaçamento da busca, além de consumir o catálogo HTTP de Fornecedores com
fallback explicitamente demonstrativo quando a rota não existe. A validação
definitiva de IDs no backend, a composição coletiva e a persistência em banco
seguem pendentes de alinhamento e testes integrados.
