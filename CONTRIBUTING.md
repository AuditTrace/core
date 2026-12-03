# Contribuindo com o AuditTrace

Este guia complementa [AGENTS.md](AGENTS.md) e os documentos em `docs/`. Antes de implementar uma regra ou alterar uma interface, consulte o [README](README.md), [architecture](docs/architecture.md), [data model](docs/data-model.md), [contratos HTTP](docs/api-contracts.md) e [contratos entre módulos](docs/module-contracts.md).

## Configurar o ambiente

1. Instale Node.js **24.19.0** e npm **11 ou superior**, conforme `.nvmrc` e `package.json`.
2. Clone o repositório privado e entre na pasta AuditTrace.
3. Execute `npm install` na raiz. O npm Workspaces centraliza dependências e `package-lock.json`.
4. Se a tarefa necessitar variáveis locais, copie o `.env.example` aplicável para um `.env` ignorado pelo Git. Não adicione credenciais reais ao repositório.

O banco Supabase ainda está sendo ajustado. Trabalhe com interfaces/mocks quando a dependência real não estiver pronta; não conecte ao ambiente remoto sem autorização específica da equipe.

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

Não instale ferramentas globalmente. Instale dependências somente no workspace correto e atualize o lockfile raiz.

## Branches e commits

- Crie uma branch de tarefa a partir da base atual acordada pela equipe. Use prefixos claros, como `feat/`, `fix/`, `docs/` ou `chore/`.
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

A revisão pré-merge é uma convenção obrigatória da equipe. O ruleset de proteção/revisão não está sendo aplicado pelo plano atual do GitHub; a ausência de bloqueio automático não dispensa a revisão.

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
