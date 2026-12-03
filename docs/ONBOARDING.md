# Onboarding — AuditTrace

Guia prático para novos integrantes e membros da equipe começarem a desenvolver no projeto de forma padronizada.

## Documentos essenciais

Use o documento correspondente ao assunto:

- [README.md](../README.md) — apresentação, escopo e quick start.
- [CONTRIBUTING.md](../CONTRIBUTING.md) — instalação, scripts, branches, commits e revisão.
- [AGENTS.md](../AGENTS.md) — orientações para agentes de IA.
- [DIVISAO_DE_TAREFAS.md](./DIVISAO_DE_TAREFAS.md) — ownership dos integrantes.
- [MANUAL_TECNICO.md](./MANUAL_TECNICO.md) — requisitos acadêmicos, estruturas, algoritmos, Big O, GRC e registro de IA.
- [architecture.md](./architecture.md) — arquitetura e decisões técnicas.
- [data-model.md](./data-model.md) — schema existente, modelo alvo e pendências.
- [api-contracts.md](./api-contracts.md) — contratos HTTP.
- [module-contracts.md](./module-contracts.md) — interfaces públicas entre features.

---

## 1. Clonar o repositório

Clone o projeto já renomeando a pasta para `AuditTrace`:

```bash
git clone https://github.com/AuditTrace/core.git AuditTrace
cd AuditTrace
```

> Consulte o [README.md](../README.md#como-clonar-e-instanciar-o-projeto) para o quick start; os comandos completos e as validações estão em [CONTRIBUTING.md](../CONTRIBUTING.md).

---

## 2. Fluxo de trabalho no Git

Use este fluxo normal depois da integração inicial: **Issue → branch a partir de `develop` → PR para `develop` → revisão independente → merge → PR `develop` para `main` após validação integrada**.

1. **Abrir (ou assumir) uma Issue no GitHub:**
   Descreva claramente a tarefa ou bug, atribua a você mesmo (`Assignee`) e adicione uma label (`feat`, `fix`, `docs`) para evitar trabalho duplicado na equipe.
2. **Atualize `develop` e crie uma branch de tarefa:**
   ```bash
   git switch develop
   git pull --ff-only origin develop
   git switch -c feat/central-alertas
   ```
   Use `feat/*`, `fix/*`, `chore/*`, `docs/*` ou `refactor/*`, com nomes descritivos. Se preferir, inclua o número da issue ou crie a branch pela própria issue no GitHub. Faça push somente da sua branch de tarefa; nunca diretamente em `main` ou `develop`.
3. **Resolva a tarefa, teste e commite usando Conventional Commits (mensagens em português):**
   Valide os testes (`console.assert`) antes de subir e faça commits pequenos e claros:
   - `feat:` nova funcionalidade (ex.: `feat: implementar fila FIFO de alertas`)
   - `fix:` correção de bug (ex.: `fix: impedir autoprovação na regra R02`)
   - `docs:` documentação (ex.: `docs: atualizar guia de onboarding`)
   - `test:` testes (ex.: `test: adicionar casos com console.assert na lista ligada`)
   - `refactor:` refatoração sem mudança de comportamento
4. **Envie a branch e abra um Pull Request para `develop`:**
   ```bash
   git push -u origin feat/central-alertas
   ```
   Na descrição da PR, resuma o que foi feito e vincule a issue usando `Closes #<número>` para fechá-la quando o merge acontecer. Use o template do repositório e confirme que a base da PR é `develop`.
5. **Revisão independente e merge:**
   Solicite revisão de pelo menos um integrante diferente do autor; inclua também quem mantém contratos ou módulos impactados. Resolva os comentários antes de integrar a PR em `develop`.
6. **Promova a integração validada:**
   Depois dos testes conjuntos em `develop`, abra PR de `develop` para `main`. Peça revisão independente e faça merge somente quando a versão integrada estiver validada.

### Exceção de bootstrap

A primeira integração da fundação ocorre por PR de `feat/project-foundation` diretamente para `main`. Após a revisão e o merge dessa PR, a equipe cria `develop` a partir da `main` atualizada. Esta exceção não altera o fluxo das tarefas seguintes.

A revisão antes de cada merge é convenção obrigatória da equipe; o plano atual do GitHub não aplica rulesets ao repositório privado. `develop` é uma branch Git de integração e não cria automaticamente um projeto ou ambiente Supabase separado. Este processo não adota branches de release ou hotfix do Git Flow completo.

---

## 3. Regras técnicas para criar os módulos

- **Código em inglês:** nomeie variáveis, funções, arquivos e identificadores em inglês (ex.: `alertQueue`, `approvePurchase`), mantendo consistência com os contratos do projeto.
- **Arquitetura feature-based:** regras ficam nas features responsáveis; `core` contém apenas contratos e mecanismos genuinamente compartilhados. Não crie um `engine.js` central.
- **Estruturas do zero sem classes:** a lista ligada (histórico de auditoria) e a fila FIFO (alertas) devem ser implementadas com funções e objetos, sem usar `class`.
- **Contratos compartilhados:** use [module-contracts.md](./module-contracts.md) para comunicação entre features e [api-contracts.md](./api-contracts.md) para HTTP. `evaluatePolicies(event, context)` no Manual Técnico é um rascunho, não contrato aprovado.
- **Stack:** React/Vite/JavaScript no frontend; Node.js 24.19.0, Express e ES Modules no backend; Supabase/PostgreSQL como persistência. Comandos em README e CONTRIBUTING.
- **MVP sem autenticação real:** atores são simulados. Não implemente autorização por papéis sem decisão da equipe.
- **Mocks:** selecione-os explicitamente, mantenha-os separados do seed e nunca os use como fallback silencioso para falha de persistência.

---

## 4. Checklist antes de abrir o Pull Request

- [ ] Testes com `console.assert` executados e passando para o módulo alterado.
- [ ] Regras e contratos aprovados respeitados; questões pendentes (valor zero, justificativa e estados) não foram decididas unilateralmente.
- [ ] Código limpo, funções pequenas e sem dependências circulares entre UI e `core`.
- [ ] `console.assert`, Big O, justificativa de estruturas e registro de uso de IA atualizados quando aplicável.

---

## 5. Canais de comunicação

- **WhatsApp:** [Grupo da equipe](https://chat.whatsapp.com/GYOfI3o8pUKKKnLVc5H69A)
- **Discord:** [Servidor da equipe](https://discord.gg/BXsfVHuaq)
