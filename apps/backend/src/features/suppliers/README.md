# Fornecedores — recuperação incremental

Implementação original da Eliana preservada na base `feat/fornecedores-grc` (`378593f`, `667db88`, `6f8d1f9`, `2f66799`). A intervenção posterior de recuperação, revisão e integração foi assistida por Codex; não substitui a autoria original nem a revisão humana.

## Contrato disponível

`index.js` expõe `createSupplierRepository`, `createSupplierService`, `createSupplierRoutes` e `findRiskPaths`. O service aceita um repository com `listSuppliers`, `getSupplier`, `saveSupplier`, `deleteSupplier` e `getNextSupplierId`; `await` permite implementações que retornem Promise. `createSupplierService(repository, { clock, hasPurchaseForSupplier })` aceita um verificador injetado para impedir exclusão de fornecedor vinculado a compras. A composição deve injetar a mesma fonte de fornecedores usada por Compras.

As rotas são montadas sob `/api` e devolvem `{ data: ... }`: `GET/POST /suppliers`, `GET/PATCH/DELETE /suppliers/:supplierId`, `POST /suppliers/:supplierId/security-assessments`, `POST/DELETE /suppliers/:supplierId/dependencies[/.../:relatedSupplierId]`, `GET /suppliers/:supplierId/dependency-analysis`, `POST /suppliers/:supplierId/risk-checks` e `GET /policies`. Erros de entrada, inexistência e conflito usam 400, 404 e 409 conforme o caso.

O repository atual usa `Map` e dados fictícios em memória. Não há persistência Supabase nesta recuperação. A geração `SUP-num` só garante uma sequência dentro da instância em memória; não é solução concorrente para o banco. O mapeamento de `reviewStatus` (`Pending`/`Reviewed`) para os estados da versão atual do schema depende de decisão coletiva. Não converter `Reviewed` em `approved` automaticamente.

## R03, R04 e complexidade

R03 sinaliza consultivamente fornecedor crítico sem avaliação vigente. R04 percorre dependências dirigidas por DFS recursiva, registra riscos diretos/indiretos e ciclos, sem bloquear compras. `Map` indexa fornecedores e adjacência; `Set` rastreia nós explorados, achados e arestas de ciclo. `activePath`/`activeIndexes` detectam ciclos na pilha de recursão. A implementação registra uma evidência de caminho por fornecedor de risco, não enumera todos os caminhos possíveis.

Com `V` fornecedores e `E` relações, a travessia básica custa O(V + E) em tempo e espaço auxiliar. Cópias dos caminhos de risco e ciclos acrescentam até O(V) por achado/aresta de retorno; no pior caso, tempo O(V(V + E)) e espaço de saída O(V² + EV). A pilha recursiva usa até O(V). Uma enumeração de todos os caminhos simples teria custo potencialmente exponencial e não é o contrato atual.

## Validação e limites

Os testes usam `node:test`, `node:assert/strict` e `console.assert` acompanhado de asserção que falha o processo. Cobrem R03, avaliação de cinco critérios, R04 direto/indireto, convergência, ciclo, autoaresta, vazio, entrada inválida e IDs fora do padrão. A correção de datas usa o dia civil local e o instante atual para avaliações feitas hoje; não modifica a semântica do instante armazenado.

A API principal monta as rotas de Fornecedores e Políticas com uma única instância de service/repository por processo; as respostas demonstrativas usam o cabeçalho `X-AuditTrace-Persistence: memory-demo`. O frontend reutiliza o `apiClient` compartilhado. Todas as mutações do service são serializadas em uma fila de Promises por instância, inclusive validação e gravação. A fila continua após falhas, mas não coordena múltiplos processos ou instâncias e não substitui transações no Supabase. `saveSupplier` em memória também recusa ID duplicado no cadastro. Os testes de concorrência usam `Promise.all` e `Promise.allSettled`.

Para integrar definitivamente ainda é necessário alinhar schema/estados, repository Supabase, tratamento transacional e identidade. Esta implementação em memória não comprova persistência no banco remoto.
