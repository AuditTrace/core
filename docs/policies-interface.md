# Interface de Políticas e padrões

## Implementação e contribuições

A PR #38 incorporou o catálogo e o endpoint de Políticas à `develop`. A PR #42 integrou esse endpoint ao ambiente demonstrativo compartilhado com Compras, Fornecedores, Alertas e Auditoria.

- **Eliana** implementou o catálogo, a página inicial e `GET /api/policies` em `origin/feat/fornecedores-grc` (`2f66799`). A interface aproveita os nomes de catálogo, as referências GRC, os cinco campos de resposta e os conceitos de R03/R04. O serviço retorna achados de Fornecedores e caminhos de risco. A integração com alertas e os critérios finais seguem em alinhamento.
- **Julia** implementou o fluxo demonstrativo de Compras e R01/R02 em `origin/feat/purchases` (`3e34949`) e integrou o trabalho de Fornecedores e Políticas na PR #38, preservando os commits da Eliana. A interface reaproveita as referências ISO e a navegação contextual para Fornecedores dessa PR.
- **Entrega de Victória com apoio de IA**. A interface em pt-BR segue o protótipo HTML e o padrão de interação da Auditoria (`40533a0`), reaproveitando o App Shell e o Design System da base. O apoio de IA incluiu comparação das referências, implementação da interface, validação do consumidor HTTP e testes locais. Nesta atualização, o Codex auxiliou na resolução do conflito, na seleção explícita da fonte e na validação integrada. As atribuições vigentes estão na [divisão de tarefas](./DIVISAO_DE_TAREFAS.md).

## Dados e navegação

O refinamento global conserva o catálogo completo da PR #40 e usa o `PageHeader` compartilhado, as abas Radix com o indicador sublinhado e os badges compartilhados de severidade e situação. A suíte de navegador verifica a troca de abas, a recuperação da consulta e o foco do painel durante a navegação contextual.

`/politicas-e-padroes` consulta a API por padrão. **Abrir demonstração** acrescenta `fonte=demo` à URL e usa somente o catálogo local, sem precisar do backend. **Consultar API** retorna à fonte padrão. Links com `fonte=api` também consultam a API. A interface lê `aba=referencias`, `busca` e `modulo=compras|fornecedores`. O parâmetro legado `aba=references` também abre a segunda aba. Ao trocar de fonte, o catálogo fecha o painel, descarta a seleção e cancela a consulta em andamento. Os filtros são preservados.

O consumidor chama o cliente compartilhado em `GET /api/policies`. O endpoint retorna `{ data: [{ code, name, description, iso27001Reference, active }] }`. O código identifica a política, os quatro campos textuais devem ser preenchidos e `active` é booleano. A interface rejeita respostas com formato inválido ou códigos duplicados e permite nova tentativa. Uma lista vazia é um resultado válido. Falhas na consulta são exibidas no modo API, sem troca automática para a demonstração.

A API fornece o conjunto de registros e seus campos textuais. Para códigos conhecidos, a interface acrescenta contexto explicativo de uma única fonte local. O módulo e o tipo de controle são descritivos. As severidades apresentadas seguem os defaults atuais do módulo de Alertas. Em R04, a implementação de Fornecedores também pode retornar um achado de severidade alta. Para códigos novos, o detalhe apresenta os campos disponíveis; severidade e módulo aparecem como não informados.

O painel descreve as evidências esperadas ou os dados associados ao achado. R03 e R04 oferecem links para avaliações de segurança e análise de dependências, respectivamente. Esses links abrem o módulo de Fornecedores, que consulta a própria API. A navegação para ocorrências específicas depende de uma consulta que relacione política, alerta e evento ou evidência. A aba de referências apresenta o mapeamento acadêmico de controles da ISO/IEC 27001:2022.

## Execução local

1. Execute `npm run dev:backend:demo` em um terminal. O backend integrado usa a porta `3000`, acessada pelo proxy do Vite.
2. Execute `npm run dev:frontend` em outro terminal e abra `/politicas-e-padroes` no endereço indicado pelo Vite.
3. Confira os registros R01–R04 do endpoint `GET /api/policies`. O backend identifica a origem com `X-AuditTrace-Persistence: memory-demo`, inclusive para esse catálogo no modo padrão.

Para executar apenas a demonstração isolada de Políticas, inicie o frontend e abra `/politicas-e-padroes?fonte=demo`.

## Validação original da PR #40

- Node.js 24.19.0 e npm 11.17.0. `npm run lint`, `npm run format:check`, `npm run build` e `git diff --check` passaram.
- `node --test apps/frontend/test/policyCatalog.test.js` passou com 4 testes. `npm run test:infra` passou com 19 testes.
- No Chrome headless, o catálogo e o painel foram verificados em 320, 390, 768, 1024 e 1440 px. O roteiro cobriu navegação por abas, busca, filtro, vazio, os quatro detalhes, entrada e retorno de foco, alternância de fonte e histórico da URL.
- Antes da incorporação da PR #38, o backend local retornava 404. Respostas sintéticas locais verificaram sucesso, carregamento, nova tentativa, formato inválido, duplicidade, vazio e descarte de resposta atrasada.
