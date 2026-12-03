# Compras — implementação local

Esta feature implementa cadastro, consulta e listagem, aprovação, edição de valor,
R01 e R02 em JavaScript. O servidor de demonstração é
`node apps/backend/src/features/purchases/demo.server.js`, na porta 3000.
O servidor principal ainda não monta estas rotas; a composição com as features
de alertas/auditoria e a persistência real exige alinhamento com suas responsáveis.

## Estado existente

- `POST /api/purchases`, `GET /api/purchases`, `GET /api/purchases/:purchaseId`,
  `POST /api/purchases/:purchaseId/approvals` e
  `PATCH /api/purchases/:purchaseId` (alteração do valor).
- R02 bloqueia a autoaprovação, registra alerta e evento no mock transacional
  antes da resposta 409 e mantém a compra pendente.
- R01 invalida a aprovação vigente somente quando o valor de uma compra aprovada
  muda. O histórico é mantido; a compra volta a pendente, gera alerta/evento e
  pode receber uma nova aprovação.
- A página de compras consulta a API e oferece cadastro, detalhe, aprovação,
  edição do valor, busca, filtros e ordenação local. Os IDs de ator são simulados;
  não há autenticação ou permissões reais.

## Limites da demonstração

O repositório `repository.memory.js` e o mock `governance.memory.js` armazenam
dados apenas durante o processo Node. Reiniciar o servidor apaga os dados. O
mock de transação prepara alterações e as confirma ao final do callback, mas
**não é uma transação PostgreSQL**. Não há fallback silencioso para ele:
`demo.server.js` o escolhe explicitamente. A página requer esse servidor na
porta 3000 enquanto a montagem no `app.js` principal estiver pendente.

A rejeição de compra não foi implementada: estado resultante, justificativa,
efeitos de auditoria e endpoint permanecem decisões compartilhadas pendentes
nos contratos. A integração Supabase depende da tabela proposta de aprovações,
dos campos finais, da estratégia transacional e do alinhamento com as
responsáveis por banco, alertas, auditoria e integração.

## Complexidade e validação

`Map` permite consulta por ID em O(1) médio. Listagem e filtros percorrem
`n` compras em O(n); busca na página também é O(n) no número de compras
(desconsiderando o comprimento das strings). Ordenar `k` resultados custa
O(k log k), depois de indexar a ordem de inserção em O(n). O histórico de
aprovações por compra é um array: localizar a aprovação vigente custa O(a),
onde `a` é o número de aprovações daquela compra.

Execute `node --test apps/backend/src/features/purchases/*.test.js` para
verificar casos de regra, falha de auditoria e fluxo HTTP. Há
`console.assert` para a transição R01 e para a consulta em `Map`.

## Registro de IA

Assistência de IA foi usada para implementar e testar o protótipo local de
compras, a regra R01/R02, a rota HTTP e a página. A equipe deve revisar os
campos, estados, comportamento de rejeição, transações e integração antes
da incorporação ao produto; estes pontos não foram atribuídos como decisões
aprovadas.
