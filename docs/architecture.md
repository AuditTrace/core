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
- Node.js 24.19.0 como referência (`.nvmrc`); npm conforme `engines` no `package.json` (11 ou superior). Scripts raiz distinguem frontend e backend.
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
├── shared/
│   ├── api/                # cliente HTTP comum
│   └── ...                 # componentes e estado realmente compartilhados
├── lib/                   # utilitários compartilhados
└── styles/

apps/backend/src/
├── app.js                 # Express, middlewares e montagem de rotas
├── server.js              # inicialização HTTP
├── config/supabase.js     # cliente Supabase server-only
├── routes/                # montagem das rotas de features
├── features/
│   ├── purchases/
│   ├── suppliers/
│   ├── alerts/
│   ├── audit/
│   ├── policies/
│   └── dashboard/
└── shared/http/           # envelopes e tratamento HTTP compartilhados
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

### App Shell do frontend

As rotas públicas `/` e `/acesso` usam `features/public-site`, com layout e estilos próprios. O fluxo de acesso confirma um ator da lista local na store de identidade, compartilhada com o header operacional. A store mantém somente o identificador escolhido no `localStorage` e usa o ator padrão se a preferência salva for inválida ou indisponível. O acesso direto às rotas operacionais continua disponível.

`app/layouts/SharedLayout` reúne o header global, a navegação lateral e a área de conteúdo com breadcrumbs e `Outlet`. Desktop e `Sheet` mobile renderizam os mesmos grupos e links de `navigation.js`. A preferência de largura no desktop usa a chave existente no `localStorage`. A abertura do `Sheet` é estado local e independe dessa preferência.

O menu de identidade continua usando a store de atores simulados, e o popover de notificações mostra os alertas em aberto da API. O layout mantém esses controles no header e as páginas sob suas rotas atuais. `shared/components/TraceMascot` centraliza as cinco variantes SVG e é usado no popover e na página 404. Cada tela fornece o texto, a navegação e o contexto de acessibilidade. A biblioteca e os usos estão na [especificação de interface](./ui-specification.md#trace).

### Contratos internos e dependências

- Controllers recebem e devolvem contratos HTTP documentados em [api-contracts.md](./api-contracts.md).
- Services recebem objetos de domínio em inglês, por exemplo `{ purchaseId, actorId, amountCents }`.
- Repositories têm contratos por domínio. Enquanto o schema existente da PR usar nomes portugueses, mapeiam-no para o modelo inglês; após o ajuste de banco proposto, continuam isolando persistência e convertem `numeric(12,2)` para centavos inteiros.
- Services podem coordenar operações públicas de outra feature; features não importam internals umas das outras. Compras/fornecedores podem solicitar persistência de alertas e auditoria; alertas e auditoria não dependem de compras/fornecedores.
- Não introduzir event bus. Coordenação explícita no service do caso de uso é suficiente para o MVP.
- O cliente Supabase e qualquer segredo de serviço ficam no backend. O frontend fala com Express pelo proxy/API.
- `getSupabaseClient()` cria e reutiliza uma instância server-side sob demanda. A ausência de configuração não impede o servidor de iniciar; uma operação que solicitar o cliente recebe indisponibilidade explícita. Nenhum repository ou consulta de tabela é definido por essa infraestrutura.
- `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` são carregados pelo Node a partir do `.env` local do backend quando existente. A chave de service role nunca usa prefixo `VITE_` e não pode ser devolvida em respostas ou logs.
- O cliente HTTP frontend usa `fetch`, `/api` por padrão e pode receber uma URL pública alternativa por `VITE_API_BASE_URL`. Ele normaliza `{ data }` e `{ error }`; essa variável não deve conter credenciais.
- Respostas Express seguem `{ data }` e erros `{ error: { code, message, details? } }`. Erros inesperados são apresentados como `INTERNAL_ERROR`, sem detalhes internos. Rotas inexistentes e JSON inválido usam o mesmo envelope.

### Demonstração integrada

Na base exclusiva da apresentação, `--demo` inicializa antes de `listen` 12 compras, 8 fornecedores, 7 avaliações, 9 dependências, 3 alertas, 5 eventos de auditoria e 3 evidências. A composição verifica os serviços de Compras, Fornecedores, Alertas, Auditoria e Dashboard antes de montar as rotas. Os serviços compartilham instâncias em memória, e reiniciar o backend recria os registros iniciais sem tocar o Supabase remoto. O instante inicial referencia as datas dos cenários, enquanto o relógio operacional de Fornecedores avança durante a sessão. Auditoria registra, por sua interface pública, evidências ligadas aos IDs reais dos três alertas e respectivos eventos.

Alertas, Compras e Dashboard usam a mesma projeção de evidências da composição demonstrativa. Na revisão, a consulta aos vínculos termina antes da primeira gravação, sob o mesmo coordenador. O repository Supabase de Alertas está disponível na superfície pública da feature. Sua montagem na API depende da decisão sobre a composição persistida.

`npm run dev:backend:demo` ativa a composição em memória da API oficial em `127.0.0.1:3000`. Cada processo começa com a base exclusiva descrita acima; reiniciar restaura esse estado. No modo padrão (`npm run dev:backend`), Auditoria usa o repository Supabase e Fornecedores e Políticas continuam usando a composição em memória da PR #38. O cabeçalho `X-AuditTrace-Persistence: memory-demo` identifica a API no modo demo e as rotas de Fornecedores e Políticas em memória no modo padrão.

Compras e a Central de Alertas usam o mesmo serviço de Alertas, repository em memória e fila FIFO. O serviço de Auditoria e sua cadeia global são compartilhados entre Compras, revisão de alertas e consultas da API. A composição local serializa as chamadas desses módulos. Compras prepara suas alterações e o novo alerta é gravado numa cópia privada do repository. Após a gravação da auditoria, a composição confirma a compra, publica o repository e enfileira o alerta. Uma falha na gravação do alerta ou da auditoria descarta as alterações preparadas. Copiar os alertas existentes em cada criação custa `O(n + E)` em tempo e espaço para `n` alertas e `E` vínculos de evidência. A coordenação se limita ao processo demonstrativo. A estratégia de transação PostgreSQL continua pendente.

Compras consulta o mesmo serviço de Fornecedores que atende o catálogo e a consulta de Políticas. A exclusão de fornecedor verifica os pedidos do repository de Compras. A criação da compra e a exclusão do fornecedor passam pela mesma fila de execução no demo. As consultas internas acessam as dependências sem adquirir a fila novamente.

As evidências dos casos R01/R02 aparecem em `evidenceData` no detalhe dos eventos da API. A evidência demonstrativa R01 inclui o ID da aprovação invalidada e os valores anterior e novo em centavos. O serviço de Auditoria mantém o repository de evidências em memória na composição, mas o contrato HTTP disponível consulta apenas eventos e suas evidências incorporadas.

Compras e Alertas verificam a existência dos atores no mesmo diretório demonstrativo. O diretório reaproveita os IDs `USR-001` a `USR-003` do App Shell e acrescenta `USR-004` para a simulação R02. Compras seleciona o ator em seu próprio formulário. Alertas envia a identidade do App Shell. O seed v2 tem outro conjunto de usuários, independente dos atores da demonstração.

O catálogo de Fornecedores, as avaliações e a análise R03/R04 reutilizam a implementação da PR #38. R03 e R04 devolvem achados consultivos. Integrá-los a Alertas e Auditoria depende de uma estratégia compartilhada de persistência e atomicidade. Os estados de compras e aprovações coincidem com o schema v2. A persistência de Compras ainda precisa de repositories, conversão para `numeric(12,2)`, IDs com FKs válidas e alinhamento sobre valor zero, aceito pelo schema. Para Alertas, a integração depende do alinhamento de estados e decisões, do vínculo de evidências e da reidratação FIFO por `queue_position`.

O Dashboard lê `GET /api/dashboard/summary` por meio do `apiClient`. O servidor monta o resumo usando a composição em memória da PR #42. O App Shell reutiliza o resumo no Dashboard e a listagem ativa da API na Central de Alertas. Nas demais rotas, o popover consulta `GET /api/alerts?status=Open` quando é aberto e exibe até quatro registros. A Central republica a listagem ao confirmar uma revisão e ao recarregar do servidor. Na prévia `/dashboard?fonte=demo` e no modo de fixture da Central, o popover continua consultando a API de Alertas.

O Panorama exibe o resumo executivo. A aba Atividade operacional (`aba=atividade`) mostra ocorrências, a fila e a trilha recente. Panorama e Atividade compartilham `GET /api/alerts/queue/snapshot`, cujo recorte contém a contagem e a cabeça da FIFO da mesma execução no coordenador compartilhado. A contagem exclui IDs de alertas revisados fora da cabeça. A Central consulta `GET /api/alerts/next`, que usa a mesma operação de leitura da cabeça e identifica a fila vazia por `error.details.reason`. Falhas de rota, disponibilidade e comunicação permanecem erros recuperáveis. A prévia com `fonte=demo` usa dados ilustrativos e encaminha para a Central para consultar a fila operacional.

Riscos e controles (`aba=riscos`) seleciona situação e política na URL para a distribuição e a matriz. Os links da matriz usam o código exato em `politica` na Central, inclusive para códigos fora do catálogo, preservando a busca textual em `busca`. A cobertura continua usando o denominador de alertas registrados em todos os estados por política. A exposição por fornecedor continua usando alertas abertos de todas as políticas, conforme o resumo integrado. Os achados consultivos seguem na análise de Fornecedores.

Compras carrega o diretório de atores do backend e inicia com o primeiro solicitante apto. O App Shell preserva a identidade escolhida na store demonstrativa com três atores. O diretório de Compras tem um quarto ator com capacidades combinadas, `USR-004`, necessário para demonstrar R02. Uma seleção comum depende de alinhar o catálogo do App Shell com esse diretório e de usar as capacidades retornadas pelo serviço em Compras. O fluxo atual mantém as duas seleções.

O `apiClient` usa `/api` por padrão. No desenvolvimento, o Vite encaminha para `127.0.0.1:3000`. O servidor padrão respondeu `503 DASHBOARD_UNAVAILABLE` no resumo e `404` nas rotas integradas de Compras e Alertas. Com o backend desligado, o log do Vite registrou `ECONNREFUSED 127.0.0.1:3000` e o Dashboard exibiu a ação de nova tentativa. A consulta da cabeça da fila, a listagem de Alertas e o resumo compartilham o limite de oito segundos já usado para a cabeça da fila. Reiniciar o resumo cancela a tentativa anterior no cliente. A serialização e o trabalho que já começou no backend seguem o ciclo da operação no servidor.

A integração da composição e dos testes HTTP pertence à frente de arquitetura e integração de Victória Maciel. O Codex auxiliou na análise dos contratos, na composição demonstrativa e nas verificações locais, reutilizando as implementações de Compras, Alertas e Auditoria da equipe. Também auxiliou na correção da confirmação parcial e nos testes HTTP com falha controlada nos repositories em memória. A revisão independente continua sendo uma etapa da equipe.

Na consolidação com a PR #38, a contribuição de Victória Maciel na frente de integração incluiu a ligação de Compras ao catálogo de Fornecedores e a proteção contra a exclusão de fornecedores vinculados. O Codex auxiliou na composição, na revisão dos contratos e na validação dos achados consultivos. Também auxiliou a converter o ensaio HTTP de exclusão concorrente em teste versionado. A suíte cobre as duas ordens entre criação de compra e exclusão de fornecedor. A implementação de Fornecedores e da DFS é de Eliana, com continuidade e integração de Julia Neves registradas na PR #38 e no Manual Técnico.

## Regras de negócio

- **R01 — alteração após aprovação:** alterar valor invalida a aprovação correspondente, exige nova aprovação e registra alerta e evento de auditoria. A tabela existente `pedidos_compra` (`purchase_orders` no modelo alvo) não guarda histórico suficiente; `purchase_approvals` é proposta para complementar o modelo.
- **R02 — autoaprovação:** comparar ator aprovador e solicitante, bloquear a aprovação, manter a compra pendente e persistir alerta e evento de auditoria antes da resposta HTTP `409`. Não criar aprovação válida.
- **R03 — fornecedor crítico sem avaliação atual:** a hipótese inicial considera avaliação inexistente ou vencida. Critério de criticidade, suficiência e validade continuam pendentes; a verificação produz alerta consultivo conforme os critérios aprovados.
- **R04 — risco indireto em dependências:** usar DFS recursiva em JavaScript, detectar ciclos e retornar um caminho de evidência por fornecedor de risco. Critério de risco, sentido das relações e detalhes da análise continuam pendentes.

As compras pertencem a `purchases`; fornecedores, avaliações e análise de dependências a `suppliers`; fila e revisão a `alerts`; eventos e lista ligada a `audit`; catálogo consultivo a `policies`. O escopo da lista ligada (por compra ou global) segue pendente, como detalhado em [MANUAL_TECNICO.md](./MANUAL_TECNICO.md).

## Estruturas acadêmicas e persistência

O banco conserva dados duráveis; as estruturas próprias realizam os algoritmos exigidos pelo projeto:

- Arrays/objetos representam registros, lotes, vizinhos e resultados. `Map` indexa fornecedores/adjacências; `Set` acompanha visitados e nós na pilha lógica da DFS.
- DFS com `V` fornecedores e `E` dependências: tempo `O(V + E)` e espaço auxiliar `O(V)`, além da representação do grafo `O(V + E)`. Tratar ciclos por conjunto de caminho ativo. Testar fornecedor isolado, risco transitivo, ramificação e ciclo.
- Lista ligada de auditoria em nós `{ value, next }` e referências `head`/`tail`: anexar `O(1)`, percorrer `O(n)`. Carregar eventos persistidos na ordem acordada.
- Fila FIFO em nós `{ value, next }` e referências `front`/`rear`: enfileirar/desenfileirar `O(1)`. Reconstituir itens pendentes usando ordem persistida determinística. Ordenações de tela não reordenam a fila.
- Implementar estruturas com funções e objetos, sem classes; testes acadêmicos usam `console.assert` e a documentação registra Big O.
- Atualizar uma projeção em memória somente após a persistência confirmar. Ao iniciar/reiniciar, reidratar estruturas do banco. Com a instância única do MVP, a fila em memória atende o processo; persistência define a ordem durável.

## Consistência, transações e segurança

Gravações que formam um único resultado de negócio devem confirmar juntas: em R01, compra atualizada, aprovação invalidada, alerta e evento de auditoria; em R02, alerta e evento da tentativa bloqueada; além de alerta/evidência/evento de uma verificação concluída e revisão de alerta/evento. No bloqueio R02, persistir alerta e auditoria antes de responder `409`; não lançar erro que reverta a tentativa já gravada.

Chamadas separadas do cliente Supabase não são uma transação conjunta. Antes da implementação, escolher uma operação transacional no limite do caso de uso, por função PostgreSQL/RPC ou conexão PostgreSQL com transação explícita. Manter o trigger append-only existente em `eventos_auditoria` (mapeado para `audit_events` no modelo alvo); ele impede edição/remoção comum, mas não substitui validação de inserção, autorização ou proteção contra operações privilegiadas. A equipe precisa definir escopo/ordenação da cadeia e garantir que inserções concorrentes apontem ao último evento.

**Segurança obrigatória de integração:** substituir a política RLS `dev_acesso_total` permissiva antes de conectar clientes a um banco compartilhado. Enquanto o MVP não tiver autenticação real, não representar RLS como autorização por ator simulado. Credenciais privilegiadas (por exemplo, service-role/secret) devem existir exclusivamente no ambiente server-side do backend, nunca em `VITE_*`, bundles, logs ou respostas. O cliente pode receber apenas dados já autorizados pela API. A chave pública do frontend não é segredo, mas também exige RLS restritiva se vier a ser usada. [Supabase: proteção de dados](https://supabase.com/docs/guides/database/secure-data) · [Supabase: RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Vite: env e modos](https://vite.dev/guide/env-and-mode)

`actorId` simulado identifica um ator para as regras, não autentica nem autoriza uma chamada. Funções PostgreSQL, se adotadas, precisam de permissões de execução explícitas.

## Desenvolvimento em paralelo

[docs/DIVISAO_DE_TAREFAS.md](./DIVISAO_DE_TAREFAS.md) é a fonte de ownership das cinco pessoas e de suas contribuições. Cada feature mantém suas regras e repositories e expõe somente a superfície pública documentada em [module-contracts.md](./module-contracts.md). Alterações de dados persistidos seguem [data-model.md](./data-model.md); chamadas HTTP seguem [api-contracts.md](./api-contracts.md).

Cada frente pode desenvolver contra mocks que respeitem essas interfaces. Integração combina implementações por `app.js`, sem imports de internals ou dependências circulares. Propostas de schema/contrato passam a ser usadas após o alinhamento dos responsáveis e consumidores.

## Pendências de aprovação da equipe

1. Confirmar criticidade (valores permitidos e critério para classificar) e campos mínimos/validade das avaliações de segurança.
2. Aprovar tabelas propostas `purchase_approvals` e `security_assessments`, seus campos, estados e cardinalidade do histórico.
3. Definir estados permitidos existentes/propostos para compras, revisão de fornecedor, alerta, severidade e aprovação, compatíveis com seed e UI.
4. Definir tipo/direção de `fornecedor_dependencias`, condição de risco R04 e caminho quando houver mais de uma evidência.
5. Confirmar com a equipe a cadeia global definida no schema v2 da PR #13 (ainda não integrada a `develop`), a ordenação FIFO após reinício e a coordenação de gravações concorrentes. A feature de Auditoria segue provisoriamente a raiz global única do schema.
6. Escolher transação por RPC Supabase ou conexão PostgreSQL explícita e política de permissões correspondente.
7. Escolher como o backend carrega variáveis server-only em desenvolvimento; os templates de ambiente não carregam valores por si mesmos.
8. Definir deduplicação/gatilhos de alertas, evidências canônicas (incluindo a tabela existente `evidencias`) e estados de revisão.
9. Definir se compras podem existir sem fornecedor, aceitação de valor zero, limite de `amountCents`, ator simulado e paginação.
10. Confirmar que R01/R02 são controles operacionais, enquanto R03/R04 são consultivas, como adotado nesta proposta.
