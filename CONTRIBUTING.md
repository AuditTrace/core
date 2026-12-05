# Contribuindo com o AuditTrace

Este guia complementa [AGENTS.md](AGENTS.md) e [ONBOARDING.md](docs/ONBOARDING.md). Para cada assunto, use como referências: [README](README.md) para apresentação/execução; [architecture](docs/architecture.md) para decisões técnicas; [data model](docs/data-model.md) para persistência; [contratos HTTP](docs/api-contracts.md) e [contratos entre módulos](docs/module-contracts.md) para interfaces; [MANUAL_TECNICO](docs/MANUAL_TECNICO.md) para requisitos acadêmicos/GRC; [DIVISAO_DE_TAREFAS](docs/DIVISAO_DE_TAREFAS.md) para ownership.

## Configurar o ambiente

1. Instale Node.js **24.19.0** e uma versão de npm aceita por `engines` no `package.json` (npm **11 ou superior**). `.nvmrc` fixa a referência do Node.
2. Clone o repositório privado e entre na pasta AuditTrace.
3. Execute `npm install` na raiz. O npm Workspaces centraliza dependências e `package-lock.json`.
4. Para conectar repositories locais ao Supabase, copie `apps/backend/.env.example` para `apps/backend/.env` e preencha `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`. `PORT` é opcional (padrão `3000`). O servidor inicia mesmo sem configuração Supabase; operações que precisem do cliente falham com `503 SUPABASE_UNAVAILABLE`. Não adicione credenciais reais ao repositório, frontend, logs ou respostas.

O backend usa o carregador nativo `--env-file-if-exists` do Node 24 nos scripts de desenvolvimento e produção. O arquivo local é opcional; não é necessário instalar `dotenv`.

O banco Supabase ainda está sendo ajustado. Trabalhe com interfaces/mocks quando a dependência real não estiver pronta; não conecte ao ambiente remoto sem autorização específica da equipe. A existência de `develop` não cria nem pressupõe um projeto Supabase separado.

## Instalar e executar

Na raiz do monorepo:

```sh
npm install
npm run dev:frontend
```

Em outro terminal:

```sh
npm run dev:backend
```

O frontend usa o proxy `/api` do Vite para o backend no desenvolvimento. Outros comandos úteis:

```sh
npm run lint
npm run format
npm run format:check
npm run build
npm run start:backend
```

`npm run dev` é um atalho para `npm run dev:frontend`; não inicia o backend. Execute `dev:frontend` e `dev:backend` em terminais separados. Este é o conjunto de scripts da raiz; para o quick start, consulte também [README.md](README.md#como-clonar-e-instanciar-o-projeto).

### Demonstração integrada

A base exclusiva de apresentação inicia com 12 compras, 8 fornecedores, 7 avaliações, 9 dependências e 3 alertas. Somente `dev:backend:demo` executa o inicializador antes de abrir a API; os serviços de Compras, Fornecedores, Alertas e Auditoria compartilham as mesmas instâncias em memória, sem acesso ao Supabase remoto. Reiniciar esse backend restaura os registros iniciais. As datas dos cenários usam o instante de inicialização como referência, mas o relógio operacional de Fornecedores continua avançando. Cada alerta inicial possui evidência vinculada ao evento de auditoria correspondente.

Para demonstrar Compras, Fornecedores, Alertas, Auditoria e Políticas com a mesma API local, execute `npm run dev:backend:demo` no terminal do backend e `npm run dev:frontend` no segundo terminal. O formulário de Compras carrega o catálogo da API. `VITE_PURCHASES_ISOLATED_DEMO` habilita o campo manual apenas no roteiro da prévia isolada de Compras.

Abra o endereço `Local` informado pelo Vite, pois a porta do frontend pode variar. Nesse endereço, consulte `/api/health` e confirme que a mensagem contém `in-memory` antes de iniciar o roteiro.

1. Selecione Mariana (`USR-002`) no cabeçalho, crie um pedido em `/compras` e selecione `SUP-001` no catálogo. Troque para Rafael (`USR-003`) para aprovar, volte a Mariana e altere o valor. Confira a aprovação invalidada e abra os registros relacionados pelos links do histórico.
2. Selecione Joana (`USR-004`) no cabeçalho e crie outro pedido. Com Joana ainda ativa, abra o pedido, clique em **Demonstrar R02** e confirme a tentativa. Confira o bloqueio e siga os links do alerta e do evento.
3. Em `/alertas`, consulte os dados da API, revise o alerta na cabeça da FIFO e confira o próximo. A revisão usa a identidade do cabeçalho.
4. Em `/auditoria?fonte=api`, consulte os eventos e abra o detalhe para ver as evidências dos casos e da revisão.
5. Em `/fornecedores`, registre uma avaliação e use **Executar R03 e R04** na aba **Dependências e riscos**. Em `/politicas-e-padroes`, consulte o catálogo retornado pela API. Os achados de Fornecedores são consultivos. Para conferir o vínculo com Compras, atualize um fornecedor e reabra a página de Compras para ver o nome no seletor.

O backend local fica na porta `3000` usada pelo proxy do Vite. No modo padrão, a composição mantém o comportamento próprio de cada módulo; somente `npm run dev:backend:demo` inicializa a base demonstrativa integrada e populada descrita acima. Reiniciar esse backend demonstrativo restaura a base inicial. Execute `npm run test:backend` para repetir o fluxo HTTP automatizado.

Em uma verificação de desenvolvimento, utilidades do Tailwind em um JSX criado com o Vite em execução ficaram ausentes do CSS servido, mesmo após recarregar a página. Se isso ocorrer, reinicie o servidor do frontend com `npm run dev:frontend` como solução temporária. A causa da divergência visual observada originalmente permanece sem confirmação.

O frontend usa `fetch` por `apps/frontend/src/shared/api/apiClient.js`, com `/api` como base e proxy Vite em desenvolvimento. Para outra implantação, `VITE_API_BASE_URL` pode indicar a origem/base pública do backend; nunca use essa variável para credenciais. O cliente devolve `data` e lança `ApiError` para erros padronizados. Consulte [api-contracts.md](docs/api-contracts.md#infraestrutura-compartilhada-implementada) para exemplos e códigos.

Os testes automatizados da infraestrutura rodam separadamente dos testes acadêmicos:

```sh
npm run test:infra
```

Eles usam o runner nativo `node:test`, endpoints em loopback e respostas HTTP simuladas; não precisam de credenciais nem de acesso Supabase. Falhas de teste retornam código de saída diferente de zero. Os testes das estruturas e algoritmos acadêmicos continuam sob responsabilidade dos módulos.

`npm run build` compila o frontend; o backend JavaScript não possui etapa de build configurada atualmente.

Não instale ferramentas globalmente. Instale dependências somente no workspace correto e atualize o lockfile raiz.

## Branches e commits

- `main` contém a versão estável e validada. `develop` é a branch de integração das funcionalidades e dos testes conjuntos.
- **Exceção de bootstrap:** a PR inicial `feat/project-foundation` é direcionada a `main`. Depois de aprovada e integrada, a equipe cria `develop` a partir da `main` atualizada.
- Para tarefas seguintes, use o fluxo **Issue → branch → PR → revisão independente → merge**: abra/assuma uma Issue; atualize `develop`; crie a branch; implemente e valide; abra PR para `develop`; obtenha revisão independente; integre somente após aprovação.
- Branches de tarefa devem partir de `develop` e usar os prefixos `feat/*`, `fix/*`, `chore/*`, `docs/*` ou `refactor/*`. Não faça push diretamente em `main` ou `develop`.
- Depois que as funcionalidades estiverem integradas e validadas em `develop`, abra PR de `develop` para `main`; faça o merge somente após revisão e validação integrada.
- A revisão por pelo menos uma pessoa diferente do autor antes de qualquer merge é convenção obrigatória da equipe. O plano atual do GitHub não aplica rulesets ao repositório privado, então a revisão não é bloqueada automaticamente.
- O repositório é privado. Issues e PRs são o registro compartilhado do escopo, da revisão e da integração. Não adotaremos o Git Flow completo com branches de release e hotfix neste momento.
- Mantenha mudanças focadas e evite alterar arquivos ou módulos de outra responsabilidade sem alinhamento.
- Use Conventional Commits em português, no formato `tipo: descrição`, sem escopo entre parênteses. Exemplos:

```text
feat: registra aprovação de compra
fix: bloqueia autoaprovação do solicitante
docs: esclarece contrato da fila de alertas
chore: organiza configuração do backend
```

Escolha o tipo conforme a natureza da mudança (`feat`, `fix`, `docs`, `chore`, `refactor`, `test`). Escreva uma descrição objetiva e específica.

## Desenvolver por módulos

- Trabalhe na feature atribuída e exponha somente a interface pública documentada em `docs/module-contracts.md`, usando `index.js` como superfície pública.
- Mantenha repositories dentro da feature responsável. `core` é reservado a contratos JSDoc e mecanismos genuinamente compartilhados.
- Regras ficam na feature responsável; não centralize lógica em um `engine.js` nem crie event bus/container de injeção.
- Se um contrato precisar mudar, alinhe com seus consumidores e atualize a documentação antes de integrar. Não acesse detalhes internos de outra feature.
- Para contrato HTTP e formato das respostas, use `docs/api-contracts.md`; não replique esses contratos como se fossem APIs internas.

## Mocks e integração

- Mantenha mocks separados de repositories reais, seed e dados Supabase. Identifique explicitamente que são dados em memória e descartáveis.
- Um mock deve ter as mesmas assinaturas, formato de retorno e códigos de erro da implementação real.
- Selecione mock explicitamente na composição em `app.js`. Erro de persistência nunca aciona mock como fallback silencioso.
- Frontend comunica-se com Express. Para desenvolvimento isolado, fixtures do frontend devem reproduzir os envelopes de `api-contracts.md`, sem consulta direta ao banco.
- Ao integrar o schema, substitua somente adaptadores/mocks na composição e mantenha consumidores usando os mesmos contratos.

## Revisão de código

Abra PR para cada conjunto coerente de mudanças. Descreva tarefa, motivação, implementação, validações, alterações de contrato/modelo e impactos/dependências em outros módulos. Solicite revisão de ao menos outro integrante e resolva comentários antes do merge.

Para uma pré-revisão técnica antes de abrir a PR ou para conferir correções, siga [reviewer/README.md](reviewer/README.md). O parecer do agente é auxiliar: confirme os achados na documentação/código atuais e solicite a revisão independente obrigatória de outro integrante.

A revisão pré-merge por pessoa diferente do autor é uma convenção obrigatória da equipe. O ruleset de proteção/revisão não está sendo aplicado pelo plano atual do GitHub; a ausência de bloqueio automático não dispensa a revisão. Se a PR alterar contratos, schema ou outro módulo, inclua os respectivos responsáveis na discussão/revisão.

## Testes e validações

Antes de marcar a tarefa pronta para revisão, execute na raiz:

```sh
npm run lint
npm run format:check
npm run build
git diff --check
```

Verifique também o fluxo alterado. Para backend, inicialize o servidor e confira endpoints/integrações envolvidos; para frontend, teste a tela/rota e o proxy quando pertinente. Para estruturas acadêmicas e algoritmos, execute os casos `console.assert`, incluindo casos vazios e de ciclo para DFS. Informe validações não executadas e o motivo; não instale ferramentas globais para contornar limitações.

## Contribuições individuais e uso de IA

Descreva na PR a contribuição individual, decisões relevantes, testes e módulos afetados. Registre o uso significativo de IA no registro de IA do projeto e revise todo conteúdo assistido: a equipe continua responsável pela correção, segurança e autoria do trabalho entregue.

## Checklist da contribuição

- [ ] Mudança pertence à responsabilidade da pessoa ou foi alinhada com quem mantém o módulo.
- [ ] Contratos compartilhados foram respeitados ou atualizados com os consumidores.
- [ ] Mocks não estão sendo apresentados como persistência real nem como fallback.
- [ ] Nenhuma credencial, arquivo `.env`, build ou dependência instalada foi incluída.
- [ ] Validações foram executadas e seus resultados estão na PR.
- [ ] README/documentação técnica e registro de IA foram atualizados quando aplicável.
- [ ] Revisão por outro integrante foi solicitada.
