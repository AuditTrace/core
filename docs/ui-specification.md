# Especificação de interface — AuditTrace

**Status** · O App Shell segue o mockup aprovado. A especificação dos módulos orienta a implementação futura e os contratos de referência estão em [api-contracts.md](./api-contracts.md), [module-contracts.md](./module-contracts.md) e [data-model.md](./data-model.md). As telas operacionais atuais são placeholders.

## Princípios de interface

- Textos, navegação, datas e feedback em português brasileiro.
- Tema claro com os tokens de identidade do AuditTrace. O App Shell usa a paleta índigo, ciano e verde-lima do guia de marca.
- Desktop-first e adaptável ao mobile, preservando acesso às funções principais em telas estreitas.
- Linguagem adequada a um projeto acadêmico de apoio à decisão. Não apresentar o produto como ERP, certificação oficial, autenticação ou autorização real.
- A interface consome a API Express; não se conecta diretamente ao Supabase.
- Distinguir a operação solicitada, o processamento e o resultado confirmado pelo backend.

## Estrutura global

### Área pública

- **Landing (`/`)** reúne apresentação institucional, pilares, funcionalidades em layout bento, fluxo de compras e links para `/acesso`. O componente `DashboardPreview` usa uma captura estática ilustrativa, com dados fictícios. Após a integração da branch de Dashboard, atualize a imagem e suas dimensões no componente e remova a máscara que cobre o ponto verde da captura provisória.
- **Acesso (`/acesso`)** apresenta a demonstração com a Trace em pose neutra, uma seleção nativa de identidades e um botão de confirmação que encaminha para `/dashboard`. A lista é compartilhada com o header operacional. A preferência inicial usa o último ator confirmado no navegador ou o padrão da store. O endpoint e os campos para uma consulta futura ao backend aguardam definição.

### App Shell operacional

- O header branco ocupa a largura da aplicação. À esquerda ficam o controle de navegação e a assinatura do AuditTrace, com o subtítulo “Procurement Risk & Compliance” a partir de `md`. À direita ficam notificações e o menu de identidade simulada.
- A sidebar usa gradiente índigo, um anel verde-lima à esquerda e um disco translúcido ciano à direita. Os arcos se sobrepõem no rodapé, com geometria adaptada ao modo recolhido. A composição segue o mockup aprovado sem o ponto verde isolado.
- Mercado Eletrônico identifica a organização do cenário acadêmico sob o rótulo “Ambiente de demonstração”. O bloco usa as iniciais ME como placeholder textual até obter um arquivo oficial verificável para esse uso. O cenário é fictício e independente da empresa.
- A navegação mantém os grupos definidos na [arquitetura de informação](./information-architecture.md). O item ativo tem fundo translúcido e ícone verde-lima. No modo recolhido, os ícones e as iniciais ficam centralizados e os links têm tooltips.
- Os breadcrumbs ficam no início do conteúdo e indicam a página atual. Páginas de detalhe poderão refletir a hierarquia da entidade quando houver nomes disponíveis.

Em telas abaixo de `lg`, o controle do header abre a navegação expandida em um `Sheet`, com os mesmos rótulos e destinos do desktop. A área de links tem rolagem própria. Em telas de até `42rem` de altura, os arcos ficam mais discretos para preservar a legibilidade dos links durante a rolagem. Os controles exibem foco por teclado e as transições respeitam a preferência por movimento reduzido.

### Trace

A biblioteca v1 reúne cinco SVGs em `apps/frontend/src/assets/trace/`. A versão confusa usa a composição personalizada para o erro 404. A versão comemorando usa a composição personalizada com dois grupos de brilhos.

| Variante de `TraceMascot` | SVG                          | Uso nesta etapa                                                                             |
| ------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------- |
| `neutral`                 | `neutra.svg`                 | Painel institucional da página de acesso demonstrativo.                                     |
| `wave`                    | `acenando-olhos-abertos.svg` | Disponível para uso futuro.                                                                 |
| `happyWave`               | `acenando-feliz.svg`         | Mini-banner de boas-vindas no popover, com contagem dinâmica, e ilustração do estado vazio. |
| `confused`                | `confusa-404.svg`            | Página 404, ao lado da mensagem e do link de retorno à visão geral.                         |
| `celebrating`             | `comemorando.svg`            | Disponível para uso futuro.                                                                 |

`TraceMascot` centraliza os arquivos e aceita `variant`, `size` (número em pixels ou valor CSS), `className` e `alt`. Use `alt=""` para ilustrações que acompanham texto descritivo, como a 404 e o popover. Forneça um texto alternativo contextual quando a imagem tiver significado próprio. `EmptyState` permite escolher a mascote via `mascotVariant` e aceita `mascotAlt`. Sem uma variante, ele exibe o ícone original.

O Dashboard nesta branch é um placeholder. O uso de uma saudação fica para quando a visão geral estiver implementada. As poses com lupa, notebook, checklist, caderno e caneta e sinal de atenção ficam no arquivo experimental. Asas flexionadas e os refinamentos da lupa e da prancheta ficam para uma etapa futura. O Studio, a prancha, os JSONs e os rasters permanecem em `references/`, fora da aplicação e do Git.

## Estado de navegação na URL

Abas e filtros de listagem devem ser serializados em query parameters para permitir recarregar e compartilhar a consulta. Os parâmetros abaixo são exemplos de interface, não contrato de servidor:

```text
/compras?aba=todos&busca=...
/fornecedores?aba=dependencias
/alertas?aba=fila&severidade=...
/auditoria?aba=evidencias
```

O navegador deve suportar avançar/voltar e recarga preservando a consulta representada na URL. Ao abrir uma entidade relacionada, preservar o contexto de origem quando possível; ao retornar, restaurar a consulta anterior. Os nomes finais e o comportamento para valores inválidos de query parameters devem ser definidos na implementação.

Filtros ou ordenações visuais não reordenam nem consomem a FIFO. Se um filtro for enviado à API, os parâmetros permitidos precisam ser acordados no contrato HTTP. A URL não é fonte de verdade para estado de domínio.

## Dashboard compartilhado

A visão geral é comum à organização demonstrativa e pode apresentar:

- indicadores de compras e aprovações pendentes;
- alertas, incluindo distribuição por severidade;
- quantidade de fornecedores críticos, se criticidade e critério forem aprovados;
- monitoramento R01–R04 sem inventar índice de conformidade ou fórmula não definida;
- alertas recentes e eventos recentes;
- atalhos contextuais conforme perfil/papel demonstrativo.

O endpoint e a função de dashboard são propostos, mas `DashboardSummary` não tem formato definido. As métricas precisam ter denominador, janela temporal, regra de contagem e fonte acordados antes de receber valores apresentados como indicadores. Atalhos por perfil personalizam navegação e não representam permissões.

### Pendências de integração do Dashboard com o backend

- Usar um `eventType` estruturado para definir ícones e marcadores em `AuditTimeline.jsx`, hoje identificados por substrings do título.
- Alinhar os status, as severidades e os identificadores demonstrativos aos contratos do backend.
- Ordenar eventos de auditoria e alertas recentes por timestamps estruturados.
- Conectar `getDashboardSummary()` ao endpoint definitivo do Dashboard após o alinhamento do payload. A rota proposta está nos [contratos HTTP](./api-contracts.md).

## Módulos e interações

### Compras

- Abas: Todos os pedidos, Pendentes e Aprovados; “Rejeitados” só aparece como estado confirmado após alinhamento.
- Operações previstas na proposta técnica: criar, consultar, aprovar e alterar valor.
- Edição geral e rejeição aguardam aprovação de escopo e contratos.
- Detalhe planejado: Visão geral, Aprovações, Alertas e Histórico. Dados podem ser distribuídos em páginas/abas; não exibir histórico de aprovação como disponível até existir consulta correspondente.
- Em R01, mostrar a invalidação, a necessidade de nova aprovação, o alerta e o evento apenas após confirmação do backend.
- Em R02, permitir enviar a tentativa de autoaprovação ao backend; apresentar o HTTP `409` e a referência ao alerta/evento retornada. Não desabilitar localmente a tentativa por comparação entre solicitante e ator.

### Fornecedores

- Abas: Fornecedores, Avaliações de segurança e Dependências.
- Detalhe planejado: Visão geral, Segurança, Dependências, Compras e Histórico.
- Cadastro, edição e gerenciamento de relações dependem de contratos ainda ausentes.
- R03: exibir avaliações e achados de acordo com critérios que forem aprovados; a interface não decide criticidade nem vencimento.
- R04: consultar o backend e visualizar o grafo desde o MVP. O payload completo, a direção das relações e o critério de risco ainda precisam ser definidos.

#### Grafo de dependências

Controles de zoom e movimentação devem permitir navegar a visualização sem substituir operações por gesto. Selecionar um nó deve apresentar o fornecedor e permitir seguir sua consulta. Caminhos de risco retornados pela DFS devem ser destacados visualmente; ciclos devem ser apresentados quando e como o formato do contrato definir.

Fornecer alternativa textual acessível com lista de fornecedores, relações e caminhos de risco comunicados pela mesma resposta do backend. A informação não pode depender somente de posição, forma ou cor.

### Alertas

- Abas: Fila de revisão, Todos os alertas e Revisados.
- Detalhe planejado: descrição, evidências, histórico e resultado da revisão.
- Diferenciar visualmente a posição da fila da ordenação de apresentação. Filtros e ordenações visuais não alteram FIFO.
- A revisão apenas do primeiro alerta está pendente de alinhamento; até lá, não apresentar como regra confirmada nem impedir revisões com base apenas na interface.
- Enviar a revisão ao backend e exibir confirmação/erro conforme sua resposta. Não inventar decisões, estados, justificativa obrigatória ou resultado.

### Auditoria

- Abas: Trilha de auditoria e Evidências.
- Eventos são apresentados sem ações de edição ou exclusão.
- Consultas contextualizadas por entidade preservam a origem e os filtros de navegação quando possível.
- O filtro de entidade na URL usa tipo e ID. Links antigos com apenas o ID são resolvidos quando há um único tipo correspondente. Datas de calendário inválidas na URL são ignoradas, e o período é aplicado no horário de Brasília.
- Detalhe de evento/evidência pode ser drawer para consulta breve ou página dedicada se a quantidade de informação justificar. A seleção final depende dos contratos e do conteúdo.
- Exibir a ordem da trilha conforme definição futura do escopo e da ordenação da lista ligada.

### Políticas e padrões

- A rota `/politicas-e-padroes` oferece as abas **Regras de controle** e **Referências e padrões** no componente Radix compartilhado. O cabeçalho, a indicação da aba ativa e os badges seguem o refinamento visual dos módulos.
- O catálogo somente leitura permite buscar por código, nome ou descrição e filtrar por módulo. Aba, busca, módulo e fonte podem ser compartilhados pela URL.
- O painel lateral apresenta objetivo, condições, comportamento, evidências esperadas e referências. A ação que abriu o painel recebe o foco no fechamento.
- A API é a fonte inicial e usa o cliente compartilhado. Se o endpoint estiver indisponível, o catálogo mostra um erro com opção de nova tentativa. **Abrir demonstração** ou `?fonte=demo` seleciona explicitamente o catálogo local.
- A [nota de implementação](./policies-interface.md) registra a origem do catálogo, o formato consumido e as pendências de integração.

## Páginas, drawers e modais

- **Página dedicada:** preferida para detalhes complexos, conteúdo com várias abas e contexto que precisa de URL própria, como compra, fornecedor ou grafo.
- **Drawer:** consulta rápida de evento, evidência ou entidade relacionada quando a pessoa precisa manter a lista de origem visível.
- **Modal:** confirmações pontuais e ações curtas que não exigem um fluxo de formulário complexo. Não usar modal para esconder transições ou regras pendentes.
- A decisão concreta por interação será feita na implementação com base em volume de dados, profundidade de navegação e acessibilidade.

## Feedback e estados de tela

Para cada consulta ou ação, prever estados de carregamento, vazio, erro e sucesso sem criar estados de negócio novos:

- **Carregamento:** indicar que a consulta/ação está em andamento e evitar enviar a mesma ação repetidamente enquanto aguarda.
- **Vazio:** explicar que não há itens para aquela consulta, sem inferir que não existem dados fora do filtro.
- **Erro:** mensagem em português, clara e recuperável quando apropriado. Não exibir stack trace, SQL, chaves ou detalhes internos; preservar código de erro para tratamento da interface.
- **Sucesso:** confirmar a operação somente após a resposta bem-sucedida do backend. Atualizar a lista/detalhe e preservar o contexto da consulta.
- **Conflito de regra:** explicar o resultado devolvido pela API. Para R02, indicar que a tentativa foi bloqueada e disponibilizar as referências retornadas, se os destinos puderem ser consultados.

## Acessibilidade

- Toda função de navegação e ação deve ser operável por teclado, com foco visível e ordem de foco previsível.
- Usar nomes acessíveis e rótulos visíveis para navegação, abas, filtros, controles do grafo, botões e campos.
- Manter contraste suficiente conforme critérios de acessibilidade adotados na implementação; não comunicar severidade, estado ou caminho de risco somente por cor.
- Comunicar atualizações assíncronas e erros a leitores de tela sem mover foco de forma inesperada.
- O grafo precisa de alternativa textual navegável por teclado; zoom/movimentação não podem ser os únicos meios de acessar nós e relações.
- Drawers e modais devem manter foco e permitir fechamento por teclado sem perda inesperada do contexto.

## Identidade demonstrativa e papéis

O header exibe e permite trocar o ator simulado da lista local. A consulta de atores ao backend é planejada. A UI pode usar o papel demonstrativo para sugerir atalhos contextuais, conforme a decisão de produto, mas não deve ocultar ações como controle de autorização nem alegar que um ator está autenticado.

O menu oferece **Voltar à página inicial** abaixo das identidades, após um separador e com o ícone de casa. A ação usa o mesmo padrão de foco e seleção dos itens do menu. Ao ativá-la, o menu fecha e a landing (`/`) abre sem recarregar a aplicação, preservando a identidade demonstrativa.

O identificador demonstrativo fica salvo no navegador após a confirmação em `/acesso` ou a troca pelo header. A representação técnica de `role` versus `roles` e os dados de identidade que a API vai fornecer precisam de alinhamento. As ações continuam submetidas ao backend e às regras de domínio, incluindo as validações de R01/R02.

## Pendências para detalhamento

As lacunas técnicas e seus responsáveis de alinhamento estão centralizados em [information-architecture.md](./information-architecture.md). Para esta especificação, dependem especialmente de definição: campos/contratos de identidade; métricas e formato do dashboard; estados e edição/rejeição de compras; avaliações e criticidade; payload/direção do grafo; estados e FIFO de alertas; consulta de evidências e detalhes; escopo da lista ligada; filtros de navegação contextual. Esta lista não aprova alterações nos contratos existentes.
