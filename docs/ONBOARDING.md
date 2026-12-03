# Onboarding — AuditTrace

Guia prático para novos integrantes e membros da equipe começarem a desenvolver no projeto de forma padronizada.

## Documentos essenciais

Antes de codar, confira os três arquivos base do repositório:

- [README.md](../README.md) — visão geral do projeto, stack e comandos de clone/execução.
- [DIVISAO_DE_TAREFAS.md](./DIVISAO_DE_TAREFAS.md) — o que cada integrante da equipe faz e responsabilidades coletivas.
- [MANUAL_TECNICO.md](./MANUAL_TECNICO.md) — estruturas de dados, complexidade Big O, contratos, regras GRC e plano de testes.

---

## 1. Clonar o repositório

Clone o projeto já renomeando a pasta para `AuditTrace`:

```bash
git clone https://github.com/AuditTrace/core.git AuditTrace
cd AuditTrace
```

> Consulte o [README.md](../README.md#como-clonar-e-instanciar-o-projeto) para ver os pré-requisitos e comandos de execução no Windows, Linux e macOS.

---

## 2. Fluxo de trabalho no Git

Para evitar conflitos entre os integrantes, siga este fluxo em todas as entregas (**Issue → Branch → Implementação → PR → Revisão e Merge**):

1. **Abrir (ou assumir) uma Issue no GitHub:**
   Descreva claramente a tarefa ou bug, atribua a você mesmo (`Assignee`) e adicione uma label (`feat`, `fix`, `docs`) para evitar trabalho duplicado na equipe.
2. **Atualize a `main` local e crie a branch (pode ser em português):**
   ```bash
   git checkout main
   git pull origin main
   git checkout -b feat/central-alertas
   ```
   Use prefixos padrão e nomes descritivos em português para facilitar o entendimento da equipe (ex.: `feat/compras`, `feat/fornecedores`, `feat/auditoria`, `feat/central-alertas`, `fix/fila-fifo`, `docs/atualizar-manual`). Se preferir, inclua o número da issue (ex.: `feat/12-fila-fifo`) ou crie a branch direto pela própria issue no GitHub.
3. **Resolva a tarefa, teste e commite usando Conventional Commits (mensagens em português):**
   Valide os testes (`console.assert`) antes de subir e faça commits pequenos e claros:
   - `feat:` nova funcionalidade (ex.: `feat: implementar fila FIFO de alertas`)
   - `fix:` correção de bug (ex.: `fix: impedir autoprovação na regra R02`)
   - `docs:` documentação (ex.: `docs: atualizar guia de onboarding`)
   - `test:` testes (ex.: `test: adicionar casos com console.assert na lista ligada`)
   - `refactor:` refatoração sem mudança de comportamento
4. **Envie a branch e abra um Pull Request para `main`:**
   ```bash
   git push -u origin feat/central-alertas
   ```
   Na descrição da PR, resuma o que foi feito e vincule a issue usando `Closes #<número>` para fechá-la automaticamente quando o merge acontecer.
5. **Revisão e aprovação (merge):**
   Solicite revisão de **Huann Almeida (`@huannvictor`)** ou **Victória Maciel (`@victorialm-dev`)**. Se forem solicitados ajustes, basta commitar e fazer push na mesma branch; após a aprovação, a PR é mergeada na `main` e a branch pode ser apagada.

---

## 3. Regras técnicas para criar os módulos

- **Código em inglês:** nomeie variáveis, funções, arquivos e identificadores em inglês (ex.: `alertQueue`, `approvePurchase`), mantendo consistência com os contratos do projeto.
- **Core em JavaScript puro:** toda lógica de negócio, estruturas de dados e motor de políticas deve ficar isolada de React e componentes de UI.
- **Estruturas do zero sem classes:** a lista ligada (histórico de auditoria) e a fila FIFO (alertas) devem ser implementadas com funções e objetos, sem usar `class`.
- **Contratos compartilhados:** siga os campos mínimos das entidades (`User`, `Purchase`, `Supplier`, `AuditEvent`, `Alert`, `Review`) e o retorno de `evaluatePolicies(event, context)` definidos no [MANUAL_TECNICO.md](./MANUAL_TECNICO.md).
- **Stack do projeto:** front-end em **Vite (React)** com Tailwind CSS / shadcn/ui e back-end no **Supabase**.

---

## 4. Checklist antes de abrir o Pull Request

- [ ] Testes com `console.assert` executados e passando para o módulo alterado.
- [ ] Regras de negócio e invariantes respeitados (IDs únicos, valores em centavos, justificativa obrigatória na revisão).
- [ ] Código limpo, funções pequenas e sem dependências circulares entre UI e `core`.
- [ ] Análise Big O, justificativa de estruturas e registro de uso de IA atualizados quando aplicável.

---

## 5. Canais de comunicação

- **WhatsApp:** [Grupo da equipe](https://chat.whatsapp.com/GYOfI3o8pUKKKnLVc5H69A)
- **Discord:** [Servidor da equipe](https://discord.gg/BXsfVHuaq)
