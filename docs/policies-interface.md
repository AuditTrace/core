# Interface de Políticas e padrões

## Implementação e contribuições

A referência local de `origin/develop` em `f91b6a7` contém o schema v2 e disponibiliza a rota de Políticas como placeholder. O backend dessa revisão tem `GET /api/health` e responde 404 para `GET /api/policies`. As consultas ao GitHub durante o trabalho não conseguiram confirmar o estado atual da PR #11 e de suas revisões.

- **Eliana** implementou o catálogo, a página inicial e `GET /api/policies` em `origin/feat/fornecedores-grc` (`2f66799`). A nova interface aproveita os nomes de catálogo, as referências GRC, os cinco campos de resposta e os conceitos de R03/R04. O serviço dessa branch retorna achados de Fornecedores e os caminhos de risco. A integração com alertas e os critérios finais seguem em alinhamento.
- **Julia** implementou o fluxo demonstrativo de Compras e R01/R02 em `origin/feat/purchases` (`3e34949`). A interface descreve os efeitos observados nesse serviço e nos contratos de Compras. As referências locais não mostraram contribuições recentes da Julia em Fornecedores.
- **Entrega de Victória com apoio de IA**. A interface em pt-BR segue o protótipo HTML e o padrão de interação da Auditoria (`40533a0`), reaproveitando o App Shell e o Design System da base. O apoio de IA incluiu comparação das referências, implementação da interface, validação do consumidor HTTP e testes locais. As atribuições vigentes estão na [divisão de tarefas](./DIVISAO_DE_TAREFAS.md).

## Dados e navegação

`/politicas-e-padroes` abre a demonstração. A interface lê `aba=referencias`, `busca`, `modulo=compras|fornecedores` e `fonte=api`. O parâmetro legado `aba=references` também abre a segunda aba. Ao trocar de fonte, o catálogo fecha o painel, descarta a seleção e cancela a consulta em andamento. Os filtros são preservados.

O consumidor chama o cliente compartilhado em `GET /api/policies`. A forma observada na PR #11 é `{ data: [{ code, name, description, iso27001Reference, active }] }`. O código identifica a política, os quatro campos textuais devem ser preenchidos e `active` é booleano. A interface rejeita respostas com formato inválido ou códigos duplicados e permite nova tentativa. Uma lista vazia é um resultado válido.

A API fornece o conjunto de registros e seus campos textuais. Para códigos conhecidos, a interface acrescenta contexto explicativo de uma única fonte local. O módulo e o tipo de controle são descritivos. As severidades apresentadas seguem os defaults atuais do módulo de Alertas. Em R04, a implementação de Fornecedores também pode retornar um achado de severidade alta. Para códigos novos, o detalhe apresenta os campos disponíveis; severidade e módulo aparecem como não informados.

O painel descreve as evidências esperadas ou os dados associados ao achado. A navegação para ocorrências específicas depende de uma consulta que relacione política, alerta e evento ou evidência. As referências são conceituais e têm finalidade acadêmica.

## Integração da PR #11

Ao resolver a integração com a PR #11, preservar a página desta entrega e o import público de `features/policies` no roteador. Aproveitar o endpoint de leitura após revisão e conferência do envelope. Verificar o serviço no ambiente integrado com respostas de sucesso, lista vazia e erro, e confirmar com Eliana os critérios pendentes e a compatibilidade da API. Manter a demonstração selecionável de forma explícita. Rever a fonte inicial após a validação do endpoint integrado.

## Validação local

- Node.js 24.19.0 e npm 11.17.0. `npm run lint`, `npm run format:check`, `npm run build` e `git diff --check` passaram.
- `node --test apps/frontend/test/policyCatalog.test.js` passou com 4 testes. `npm run test:infra` passou com 19 testes.
- No Chrome headless, o catálogo e o painel foram verificados em 320, 390, 768, 1024 e 1440 px. O roteiro cobriu navegação por abas, busca, filtro, vazio, os quatro detalhes, entrada e retorno de foco, alternância de fonte e histórico da URL.
- O backend local da base retornou 404. Respostas sintéticas locais verificaram sucesso, carregamento, nova tentativa, formato inválido, duplicidade, vazio e descarte de resposta atrasada.
