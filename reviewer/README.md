# AuditTrace Code Reviewer

Instruções versionadas para um agente de pré-revisão técnica do AuditTrace. **Versão 1.0 — 03/12/2026.** Disponível a todos os integrantes para revisar mudanças locais, PRs e correções.

## Conteúdo

| Arquivo | Finalidade |
|---|---|
| `AGENT.md` | Instruções do agente, processo de revisão, severidade e formato do parecer. |
| `PROJECT_CONTEXT.md` | Contexto do produto, arquitetura, implementação confirmada, propostas e decisões pendentes. |
| `REVIEW_CHECKLIST.md` | Critérios práticos de revisão e aprendizados históricos das PRs #9 e #12. |
| `README.md` | Como configurar e utilizar. |

## Uso rápido no Codex

1. Abra o repositório AuditTrace no Codex.
2. Envie um dos prompts abaixo. As instruções e arquivos de contexto estão em `reviewer/`; o agente também deve consultar a documentação atual do repositório.
3. Analise o parecer e confirme os achados. Depois das correções, peça nova revisão e execute as validações aplicáveis.

### Prompt — revisar minha implementação antes da PR

```text
Atue como AuditTrace Code Reviewer. Leia integralmente
reviewer/AGENT.md, reviewer/PROJECT_CONTEXT.md e
reviewer/REVIEW_CHECKLIST.md.

Consulte o AGENTS.md e os contratos/documentos atuais do repositório.
Realize uma pré-revisão das minhas alterações em relação à develop,
incluindo commits, staged, unstaged e arquivos novos pertinentes.
Identifique o escopo incremental e priorize bugs, contratos, integridade,
complexidade acadêmica, testes e impactos de integração.
Apresente arquivo/linha, impacto, correção, validações e parecer.
Apenas revise: não altere arquivos, não troque de branch, não instale
pacotes e não publique comentários ou aprovações.
```

### Prompt — revisar PR de outro integrante

```text
Atue como AuditTrace Code Reviewer, lendo
reviewer/AGENT.md, reviewer/PROJECT_CONTEXT.md e
reviewer/REVIEW_CHECKLIST.md, além da documentação atual do repositório.
Revise a PR #NUMERO em relação à base correta. Identifique título,
descrição, escopo e commits; caso o acesso esteja indisponível, registre
isso e utilize apenas as referências verificáveis.
Siga o formato de relatório do AGENT.md. Considere entregas incrementais.
Não altere arquivos, branches ou dados nem publique o parecer automaticamente.
```

### Prompt — conferir correções solicitadas

```text
Siga as instruções do AuditTrace Code Reviewer. Revise o novo diff da PR
#NUMERO, conferindo especificamente os apontamentos anteriores que
vou fornecer. Verifique se foram resolvidos e se as mudanças introduziram
regressões. Informe testes executados, pendências e parecer atualizado.
Não realize alterações nem publique aprovação automaticamente.
```

## Uso em outros agentes

- Em um agente personalizado, use `reviewer/AGENT.md` como instruções e disponibilize `reviewer/PROJECT_CONTEXT.md` e `reviewer/REVIEW_CHECKLIST.md` como contexto. Peça explicitamente que ele consulte os documentos vigentes do repositório.
- Em uma conversa comum, peça a leitura dos três arquivos em `reviewer/` e use os prompts acima, ajustando os caminhos conforme a ferramenta.
- Se não houver acesso ao repositório, forneça o diff, os arquivos relevantes, a descrição da tarefa e os contratos relacionados. A revisão fica limitada ao material disponível.

Estes arquivos fornecem instruções e contexto; não instalam um agente executável, criam uma integração de GitHub nem configuram permissões automaticamente. A forma de cadastrar instruções depende da ferramenta utilizada. Não pressupõem a disponibilidade de um recurso específico de agente personalizado.

## Manutenção do contexto

Os documentos técnicos do repositório e as decisões confirmadas pela equipe são a fonte de verdade. Atualize estes arquivos quando contratos, schema, regras ou responsabilidades mudarem; marque propostas como pendentes até aprovação. Os achados das PRs #9 e #12 são aprendizados históricos, não uma afirmação de que os problemas permanecem abertos.

O contexto foi conferido com os documentos do projeto e a implementação integrada em `develop` em 03/12/2026. É um retrato sujeito a mudanças; confirme sempre o estado da branch revisada. Nenhuma credencial ou dado real de fornecedor foi incluído.
