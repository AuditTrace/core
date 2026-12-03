# Arquitetura do AuditTrace

**Status:** arquitetura proposta para o MVP. Este documento concilia a fundação local com a implementação de banco documentada na PR #2. A descrição da PR é referência de trabalho existente; não significa que seu SQL tenha sido reaplicado ou alterado nesta etapa.

## Decisões confirmadas para o MVP

- Monorepo npm Workspaces: frontend em `apps/frontend`, backend em `apps/backend`.
- JavaScript com ES Modules; React, Vite, Tailwind CSS v4, shadcn/ui, React Router e Zustand no frontend; Node.js e Express no backend.
- Caminho de dados **React → Express → Supabase/PostgreSQL**. O frontend consome a API; não consulta o Supabase diretamente.
- Código e endpoints em inglês; interface em português. A nomenclatura proposta para novas tabelas e colunas PostgreSQL é inglês em `snake_case`.
- Commits em português no padrão Conventional Commits, sem escopos entre parênteses.
- Prefixo `/api`, sem versionamento inicial, uma instância do backend no MVP e atores simulados, sem autenticação real.
- Os identificadores textuais existentes são preservados. Repositories isolam seu formato e os nomes do banco dos contratos em inglês da aplicação.
- Valores em `numeric(12,2)` no PostgreSQL e inteiros em centavos nos contratos da API.
- Políticas predefinidas e consultivas. R01 e R02 continuam regras operacionais do fluxo de compras; R03 e R04 produzem achados/alertas consultivos.
- Lista ligada de auditoria e fila FIFO de alertas próprias, implementadas em JavaScript com funções e objetos, sem classes.
- R04 usa DFS recursiva em JavaScript com tratamento de ciclos e retorna um caminho de evidência por fornecedor de risco identificado.
- O PostgreSQL é a fonte de verdade dos dados persistidos. Arrays, objetos, `Map`, `Set`, lista ligada, fila e DFS têm responsabilidades algorítmicas próprias e não são substituídos por consultas do banco.
- Filtros e ordenações visuais não alteram a ordem FIFO.

## Estado existente na PR #2

A PR documenta e fornece `database/schema.sql`, `database/seed.sql` e `docs/banco-de-dados.md`. O schema atualmente entregue tem oito tabelas com nomes em português: `usuarios`, `politicas_grc`, `fornecedores`, `fornecedor_dependencias`, `pedidos_compra`, `eventos_auditoria`, `alertas` e `evidencias`. Seus identificadores de negócio são `text`; `fornecedor_dependencias.id` é `bigint identity`. `pedidos_compra.valor` é `numeric(12,2)`. Essa é a estrutura existente, não a nomenclatura acordada para o modelo alvo.

### Nomenclatura alvo proposta

O modelo alvo usa `users`, `policies`, `suppliers`, `supplier_dependencies`, `purchase_orders`, `purchase_approvals`, `security_assessments`, `audit_events`, `alerts` e `evidence`, com colunas em inglês `snake_case`. `users`, `policies`, `suppliers`, `supplier_dependencies`, `purchase_orders`, `audit_events`, `alerts` e `evidence` correspondem às oito tabelas já entregues, mas seus nomes ingleses são uma proposta de ajuste de schema a ser realizada pela integrante responsável. `purchase_approvals` e `security_assessments` são novas tabelas propostas. Não renomear nem alterar schema/seed como parte desta documentação. Ver [data-model.md](./data-model.md) para o mapeamento detalhado e as lacunas.

O schema tem FKs para relações explícitas, uma aresta de dependência não autorreferente e um trigger que bloqueia `UPDATE` e `DELETE` em `eventos_auditoria`. A PR também inclui uma política RLS aberta a `anon` e `authenticated`, identificada no SQL como somente para desenvolvimento. Essa política precisa ser substituída antes de usar o banco por clientes ou ambientes compartilhados; o comentário não limita sua aplicação. A tabela e o trigger existentes serão mapeados para `audit_events` no modelo alvo, preservando a proteção append-only.

A documentação da PR demonstra acesso direto do frontend com variáveis `VITE_SUPABASE_*`. Isso não faz parte da arquitetura conciliada: o frontend usa a API Express. Nenhuma credencial privilegiada pode ser enviada ao browser. O arquivo e os dados iniciais da PR devem ser preservados como trabalho existente; suas lacunas e propostas complementares estão descritas em [data-model.md](./data-model.md).

O protótipo atual do Figma é um rascunho, não uma fonte de requisitos ou dados definitivos. O seed deve conter dados fictícios coerentes com R01–R04, mesmo que o protótipo mude; fixtures não definem novas regras de negócio.

## Organização e responsabilidades

Manter organização por feature. A estrutura indica responsabilidades, não arquivos vazios a criar:

```text
apps/frontend/src/
├── app/                   # configuração da aplicação e rotas
├── features/              # dashboard, purchases, suppliers, alerts, audit, policies
├── shared/                # componentes realmente reutilizados
├── lib/                   # utilitários compartilhados
└── styles/

apps/backend/src/
├── app.js                 # Express, middlewares e montagem de rotas
├── server.js              # inicialização HTTP
├── routes/                # montagem das rotas de features
├── features/
│   ├── purchases/
│   ├── suppliers/
│   ├── alerts/
│   ├── audit/
│   ├── policies/
│   └── dashboard/
├── shared/http/           # convenções HTTP reutilizadas quando necessárias
└── infra/supabase/        # cliente/configuração e adaptadores de persistência
```

| Camada           | Responsabilidade                                                                                   | Limite                                                |
| ---------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Routes           | Ligar métodos e paths a controllers e validação de entrada.                                        | Não conter regras nem SQL.                            |
| Controllers      | Traduzir HTTP em chamadas de caso de uso e mapear o resultado para HTTP.                           | Não conhecer tabelas ou respostas brutas do Supabase. |
| Services         | Aplicar regras e coordenar repositories e efeitos de um caso de uso.                               | Não retornar objetos Express.                         |
| Repositories     | Consultar/gravar no Supabase e mapear colunas/tipos do banco para objetos do domínio e vice-versa. | Não decidir regras R01–R04 nem implementar DFS.       |
| Validações       | Conferir formato, tipos, campos permitidos e limites da entrada.                                   | Não substituir regras de domínio.                     |
| Algoritmos puros | Operar sobre dados JavaScript simples e retornar resultados previsíveis.                           | Não acessar rede, Express ou banco.                   |

Um fluxo simples pode usar menos camadas. Não criar cinco arquivos por feature por convenção.

### Contratos internos e dependências

- Controllers recebem e devolvem contratos HTTP documentados em [api-contracts.md](./api-contracts.md).
- Services recebem objetos de domínio em inglês, por exemplo `{ purchaseId, actorId, amountCents }`.
- Repositories têm contratos por domínio. Enquanto o schema existente da PR usar nomes portugueses, mapeiam-no para o modelo inglês; após o ajuste de banco proposto, continuam isolando persistência e convertem `numeric(12,2)` para centavos inteiros.
- Services podem coordenar operações públicas de outra feature; features não importam internals umas das outras. Compras/fornecedores podem solicitar persistência de alertas e auditoria; alertas e auditoria não dependem de compras/fornecedores.
- Não introduzir event bus. Coordenação explícita no service do caso de uso é suficiente para o MVP.
- O cliente Supabase e qualquer segredo de serviço ficam no backend. O frontend fala com Express pelo proxy/API.

## Regras de negócio

- **R01 — alteração após aprovação:** atualizar o valor aprovado invalida a aprovação correspondente, exige nova aprovação e registra evidência de auditoria. A tabela existente `pedidos_compra` (`purchase_orders` no modelo alvo) não guarda histórico suficiente; `purchase_approvals` é proposta para complementar o modelo.
- **R02 — autoaprovação:** comparar ator aprovador e solicitante, bloquear a aprovação e persistir tentativa, alerta e evento de auditoria. Não criar aprovação válida.
- **R03 — fornecedor crítico sem avaliação atual:** identificar avaliação inexistente ou vencida para fornecedor classificado como crítico; produzir evidência e alerta consultivo. `security_assessments` e a classificação de criticidade em `suppliers` são propostas; critério de criticidade ainda pendente.
- **R04 — risco indireto em dependências:** construir o grafo com as relações persistidas, percorrê-lo usando DFS recursiva em JavaScript, detectar ciclos e retornar um caminho de evidência por fornecedor de risco encontrado.

As compras pertencem a `purchases`; fornecedores, avaliações e análise de dependências a `suppliers`; fila e revisão a `alerts`; eventos e lista ligada a `audit`; catálogo consultivo a `policies`.

## Estruturas acadêmicas e persistência

O banco conserva dados duráveis; as estruturas próprias realizam os algoritmos exigidos pelo projeto:

- Arrays/objetos representam registros, lotes, vizinhos e resultados. `Map` indexa fornecedores/adjacências; `Set` acompanha visitados e nós na pilha lógica da DFS.
- DFS com `V` fornecedores e `E` dependências: tempo `O(V + E)` e espaço auxiliar `O(V)`, além da representação do grafo `O(V + E)`. Tratar ciclos por conjunto de caminho ativo. Testar fornecedor isolado, risco transitivo, ramificação e ciclo.
- Lista ligada de auditoria em nós `{ value, next }` e referências `head`/`tail`: anexar `O(1)`, percorrer `O(n)`. Carregar eventos persistidos na ordem acordada.
- Fila FIFO em nós `{ value, next }` e referências `front`/`rear`: enfileirar/desenfileirar `O(1)`. Reconstituir itens pendentes usando ordem persistida determinística. Ordenações de tela não reordenam a fila.
- Implementar estruturas com funções e objetos, sem classes; testes acadêmicos usam `console.assert` e a documentação registra Big O.
- Atualizar uma projeção em memória somente após a persistência confirmar. Ao iniciar/reiniciar, reidratar estruturas do banco. Com a instância única do MVP, a fila em memória atende o processo; persistência define a ordem durável.

## Consistência, transações e segurança

Gravações que formam um único resultado de negócio devem confirmar juntas: compra, invalidação/aprovação e evento de auditoria em R01; evento e alerta da tentativa bloqueada em R02; alerta/evidência/evento de uma verificação concluída; revisão de alerta e evento. No bloqueio R02, confirmar o registro da tentativa antes de responder `409`; não lançar erro que reverta a transação já gravada.

Chamadas separadas do cliente Supabase não são uma transação conjunta. Antes da implementação, escolher uma operação transacional no limite do caso de uso, por função PostgreSQL/RPC ou conexão PostgreSQL com transação explícita. Manter o trigger append-only existente em `eventos_auditoria` (mapeado para `audit_events` no modelo alvo); ele impede edição/remoção comum, mas não substitui validação de inserção, autorização ou proteção contra operações privilegiadas. A equipe precisa definir escopo/ordenação da cadeia e garantir que inserções concorrentes apontem ao último evento.

**Segurança obrigatória de integração:** substituir a política RLS `dev_acesso_total` permissiva antes de conectar clientes a um banco compartilhado. Enquanto o MVP não tiver autenticação real, não representar RLS como autorização por ator simulado. Credenciais privilegiadas (por exemplo, service-role/secret) devem existir exclusivamente no ambiente server-side do backend, nunca em `VITE_*`, bundles, logs ou respostas. O cliente pode receber apenas dados já autorizados pela API. A chave pública do frontend não é segredo, mas também exige RLS restritiva se vier a ser usada. [Supabase: proteção de dados](https://supabase.com/docs/guides/database/secure-data) · [Supabase: RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Vite: env e modos](https://vite.dev/guide/env-and-mode)

`actorId` simulado identifica um ator para as regras, não autentica nem autoriza uma chamada. Funções PostgreSQL, se adotadas, precisam de permissões de execução explícitas.

## Desenvolvimento em paralelo

| Frente                                              | Responsabilidade                                                        | Contratos a alinhar                                                                 |
| --------------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Arquitetura, infraestrutura, dashboard e integração | Montagem Express, conexão Supabase, integração, agregados do dashboard. | Transações, configuração server-side, envelope HTTP e mapeamentos dos repositories. |
| Compras e governança                                | Compras, aprovações, R01/R02 e consumo de políticas.                    | Estado e histórico de aprovação, centavos, resultado do bloqueio.                   |
| Fornecedores, GRC, riscos e políticas               | Criticidade, avaliações, dependências, R03/R04 e catálogo.              | Campos/validade da avaliação, arestas e caminho DFS.                                |
| Auditoria e rastreabilidade                         | Eventos, lista ligada, consulta e evidências.                           | Escopo/ordem da cadeia, eventos e referências.                                      |
| Alertas e revisão                                   | Persistência, fila FIFO e revisão.                                      | Estados, ordem persistida, evidência e atomicidade.                                 |

Cada frente usa os contratos públicos e tabelas existentes; propostas novas só passam a ser usadas após aprovação. A integração combina interfaces no backend sem dependência de internals entre features.

## Pendências de aprovação da equipe

1. Confirmar criticidade (valores permitidos e critério para classificar) e campos mínimos/validade das avaliações de segurança.
2. Aprovar tabelas propostas `purchase_approvals` e `security_assessments`, seus campos, estados e cardinalidade do histórico.
3. Definir estados permitidos existentes/propostos para compras, revisão de fornecedor, alerta, severidade e aprovação, compatíveis com seed e UI.
4. Definir tipo/direção de `fornecedor_dependencias`, condição de risco R04 e caminho quando houver mais de uma evidência.
5. Definir cadeia de auditoria global ou por entidade/compra, ordenação FIFO após reinício e coordenação de gravações concorrentes.
6. Escolher transação por RPC Supabase ou conexão PostgreSQL explícita e política de permissões correspondente.
7. Escolher como o backend carrega variáveis server-only em desenvolvimento; os templates de ambiente não carregam valores por si mesmos.
8. Definir deduplicação/gatilhos de alertas, evidências canônicas (incluindo a tabela existente `evidencias`) e estados de revisão.
9. Definir se compras podem existir sem fornecedor, aceitação de valor zero, limite de `amountCents`, ator simulado e paginação.
10. Confirmar que R01/R02 são controles operacionais, enquanto R03/R04 são consultivas, como adotado nesta proposta.
