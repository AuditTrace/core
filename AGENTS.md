# Orientações para desenvolvimento do AuditTrace

## 1. Contexto e escopo

O AuditTrace é um projeto acadêmico de apoio à decisão para riscos e conformidade em compras. O MVP cobre compras, fornecedores, políticas, alertas, auditoria e dashboard, com R01–R04 e os requisitos acadêmicos do README. Não apresente o sistema como ERP, certificação oficial ou autenticação real.

## 2. Stack e arquitetura

- Monorepo npm Workspaces. Frontend em `apps/frontend`; backend em `apps/backend`.
- Frontend: React, Vite, JavaScript/JSX, Tailwind CSS v4, shadcn/ui, React Router e Zustand quando houver estado compartilhado real.
- Backend: Node.js **24.19.0** como referência, Express, JavaScript com ES Modules; Supabase/PostgreSQL como persistência. npm deve satisfazer `engines` do `package.json` (npm 11 ou superior).
- Fluxo obrigatório: React → Express → Supabase. Não consultar o banco diretamente do browser.
- Organização feature-based. Cada módulo expõe sua superfície pública por `index.js`; repositories pertencem à feature que os utiliza.
- `app.js` compõe e conecta implementações. Use `core` somente para contratos e mecanismos genuinamente compartilhados; não centralize regras em `engine.js`, nem crie event bus ou container de DI.

## 3. Referências obrigatórias

Antes de alterar contratos, regras ou persistência, consulte:

- [README.md](README.md): escopo, R01–R04, estruturas acadêmicas e registro de IA.
- [docs/architecture.md](docs/architecture.md): limites e decisões arquiteturais.
- [docs/data-model.md](docs/data-model.md): schema existente, modelo alvo e pendências.
- [docs/api-contracts.md](docs/api-contracts.md): contratos HTTP.
- [docs/module-contracts.md](docs/module-contracts.md): contratos internos entre features.
- [docs/MANUAL_TECNICO.md](docs/MANUAL_TECNICO.md): requisitos acadêmicos, algoritmos, GRC e registro de IA.
- [docs/DIVISAO_DE_TAREFAS.md](docs/DIVISAO_DE_TAREFAS.md): referência de responsabilidades individuais e coletivas.
- [docs/ONBOARDING.md](docs/ONBOARDING.md): entrada e fluxo inicial de trabalho da equipe.
- [CONTRIBUTING.md](CONTRIBUTING.md): ambiente, Git, revisão e fluxo de contribuição.

Diferencie sempre implementação existente, proposta e decisão pendente. Não trate exemplos ou protótipos como regras aprovadas.

## 4. Responsabilidades

Use [docs/DIVISAO_DE_TAREFAS.md](docs/DIVISAO_DE_TAREFAS.md) como fonte única das atribuições individuais. Não infira mudança de ownership a partir de uma tarefa ou contrato isolado.

## 5. Limites dos módulos

- Uma feature não importa arquivos internos, repositories ou controllers de outra feature. Use somente as interfaces públicas descritas em `docs/module-contracts.md`.
- A feature que possui a regra orquestra seu caso de uso. Compras coordena R01/R02; fornecedores coordena R03/R04; alertas coordena a revisão; auditoria não depende de módulos de negócio.
- R01 inclui invalidação da aprovação, nova aprovação necessária, alerta e evento de auditoria. R02 bloqueia a autoaprovação, mantém a compra pendente e persiste alerta e evento antes de o controller responder HTTP `409`.
- Detalhes ainda pendentes de R03/R04, estados, rejeição, FIFO e escopo da lista ligada permanecem pendentes; consulte o Manual Técnico e os contratos antes de assumir uma interpretação.
- Alterações de schema pertencem à responsável por banco; alinhe a interface com ela antes de depender de campos ainda propostos.
- Não altere módulo ou contrato compartilhado sob responsabilidade de outra pessoa sem discussão e alinhamento explícitos.

## 6. Contratos e mocks

- Use JavaScript, objetos simples, funções e JSDoc para contratos. TypeScript não é obrigatório.
- Atualize a documentação compartilhada junto com qualquer mudança compatível de interface, após alinhamento com os módulos consumidores.
- Mocks precisam respeitar argumentos, retornos e códigos de erro do contrato real; mantenha-os identificados e separados do seed e dos dados persistidos.
- Selecione mocks explicitamente na composição da aplicação. Nunca use mock como fallback silencioso para erro de persistência.
- Ao integrar um repository real, substitua a dependência na composição; não reescreva regra, controller ou consumidores do contrato.

## 7. Nomes e organização

- Código JavaScript, nomes de funções, contratos internos e endpoints: inglês.
- Interface e rotas de navegação: português; `/dashboard` é exceção intencional.
- PostgreSQL alvo: tabelas/colunas em inglês `snake_case`; preserve identificadores textuais existentes. A integrante de banco realiza os ajustes de schema/seed.
- Commits em português no formato Conventional Commits `tipo: descrição`, sem escopo entre parênteses.
- Prefira arquivos e abstrações que atendam a uma necessidade real; não crie módulos vazios.

## 8. Requisitos acadêmicos e uso de IA

- Use arrays, objetos, `Map` e `Set` de forma efetiva onde o problema exigir.
- Lista ligada de auditoria e fila FIFO de alertas próprias, implementadas com funções e objetos, sem classes.
- R04 requer DFS recursiva com tratamento de ciclos em JavaScript.
- Cubra algoritmos com `console.assert` e documente complexidade Big O.
- Registre contribuições individuais e uso significativo de IA no registro do projeto/PR. Revise, valide e adapte qualquer sugestão antes de incorporá-la; não atribua conteúdo não verificado à equipe.
- O protótipo Figma é rascunho. Seed fictício deve representar R01–R04, sem depender de dados ou mudanças no Figma.

## 9. Segurança

- Não coloque chaves privilegiadas, credenciais, tokens ou arquivos `.env` no Git, em logs, respostas HTTP ou frontend.
- Credenciais privilegiadas Supabase são exclusivamente server-side. Nunca use prefixo `VITE_` para segredo.
- A política RLS permissiva documentada na PR #2 deve ser substituída antes de usar banco compartilhado. `actorId` é simulado e não representa autenticação/autorização.
- A existência da branch `develop` não implica um projeto, banco ou ambiente Supabase separado.
- Não acesse nem altere Supabase remoto fora de uma tarefa explicitamente autorizada.

## 10. Qualidade e conclusão de tarefas

Antes de pedir revisão, execute e registre os resultados de:

1. `npm run lint`.
2. `npm run format:check`.
3. `npm run build`.
4. `git diff --check`.
5. Verificação de inicialização/fluxo afetado; para estruturas e algoritmos, execute os casos `console.assert` relevantes. Em tarefas de API, verifique o endpoint e os contratos envolvidos.

Se ambiente ou dependência impedir uma validação, informe a limitação sem instalar ferramentas globais ou alterar versões por conta própria. Não declare validação como aprovada se não foi executada.

## 11. Git e revisão

- Siga o fluxo descrito em [CONTRIBUTING.md](CONTRIBUTING.md): `main` é estável; `develop` integra funcionalidades e testes conjuntos; branches `feat/*`, `fix/*`, `chore/*`, `docs/*` e `refactor/*` partem de `develop` e abrem PR para `develop`.
- A exceção inicial é `feat/project-foundation` → `main`. Depois do merge aprovado dessa PR, a equipe cria `develop` a partir de `main`.
- Após validação integrada em `develop`, abra PR de `develop` para `main`. Não faça push diretamente em `main` ou `develop`.
- Antes de qualquer merge, exija ao menos uma revisão independente. Isso é convenção obrigatória da equipe: o plano atual do GitHub não aplica rulesets ao repositório privado.
- Não adotaremos o Git Flow completo com branches de release ou hotfix neste momento. Nunca inclua credenciais, builds ou dependências instaladas.

Para uma pré-revisão técnica antes da PR ou para conferir correções, use as instruções em [reviewer/README.md](reviewer/README.md). O agente auxilia a revisão; a documentação técnica vigente e a revisão independente por uma pessoa continuam sendo as referências e etapas oficiais.

## 12. Mudanças compartilhadas

Qualquer mudança em contrato interno/HTTP, modelo de dados, convenção de erros, segurança, transações ou dependência entre features exige alinhamento com os módulos afetados e atualização dos documentos correspondentes antes da integração.
