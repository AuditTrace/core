# Arquitetura da informação — AuditTrace

**Status:** proposta de produto baseada nas decisões confirmadas para o planejamento de UI/UX. Os caminhos de página e a organização abaixo não alteram contratos HTTP, modelo de dados ou regras de negócio. A implementação atual ainda contém placeholders nos módulos; consulte [api-contracts.md](./api-contracts.md), [module-contracts.md](./module-contracts.md) e [data-model.md](./data-model.md) para suporte previsto e lacunas.

## Objetivo e público-alvo

O AuditTrace é um projeto acadêmico de apoio à decisão para riscos e conformidade em compras. A arquitetura organiza as informações para que participantes da demonstração possam consultar pedidos, fornecedores, alertas, eventos, evidências e políticas relacionadas. O público inclui solicitantes e aprovadores simulados, pessoas que acompanham fornecedores e riscos e pessoas que consultam alertas e auditoria.

O produto demonstra fluxos e regras R01–R04; não é ERP, certificação oficial, sistema de autenticação nem mecanismo de autorização real. A identidade escolhida representa o ator enviado a operações demonstrativas.

## Limites e classificação

Os rótulos abaixo distinguem decisão de produto, proposta de navegação e suporte técnico. **Confirmada** não significa implementada.

| Classificação      | Significado neste documento                                                              |
| ------------------ | ---------------------------------------------------------------------------------------- |
| **Confirmada**     | Decisão de produto aprovada nesta etapa; ainda pode precisar de implementação.           |
| **Proposta**       | Organização ou rota sugerida para orientar documentação posterior; não altera contratos. |
| **Pendente**       | Depende de definição ou alinhamento com responsáveis técnicos/de negócio.                |
| **Fora do escopo** | Não faz parte do MVP descrito.                                                           |

### Decisões confirmadas

- Uma única organização demonstrativa. Não há troca de organização, isolamento multiempresa ou entidade organizacional proposta.
- Área pública com landing institucional e seleção de identidade simulada cadastrada no banco e consultada pelo backend. Troca de identidade pela opção no header da área operacional.
- Área operacional com App Shell compartilhado e navegação agrupada em **Principal**, **Gestão de Compras** e **Governança e Riscos**.
- Seis módulos: **Visão geral**, **Compras**, **Fornecedores**, **Alertas**, **Auditoria** e **Políticas e padrões**.
- Navegação secundária por abas internas; abas e filtros devem ser representáveis na URL.
- Interface em português brasileiro, tema claro inicial e abordagem desktop-first adaptável ao mobile.
- Dashboard compartilhado, catálogo de políticas somente leitura, grafo de dependências no escopo inicial e navegação contextual entre entidades.

### Propostas e limites

- As rotas de detalhe e os nomes dos parâmetros de consulta abaixo são propostas de informação. Não representam endpoints nem estados de negócio.
- Páginas, drawers e modais são padrões de navegação; sua seleção final por interação será especificada em [ui-specification.md](./ui-specification.md).
- A raiz `/` hoje redireciona a `/dashboard`. A landing em `/` é uma decisão confirmada de produto, mas sua substituição na rota atual ainda não foi implementada.
- Autenticação real, permissões reais, múltiplas organizações, configuração de motor de políticas e edição/exclusão de eventos de auditoria estão fora do escopo.

## Mapa de navegação

```text
Área pública
├── /                       Landing institucional
└── /acesso                 Seleção de identidade simulada

Área operacional — App Shell
├── Principal
│   └── /dashboard          Visão geral
├── Gestão de Compras
│   ├── /compras            Compras (abas por query parameter)
│   ├── /compras/:purchaseId Detalhe da compra (proposta)
│   ├── /fornecedores       Fornecedores (abas por query parameter)
│   └── /fornecedores/:supplierId Detalhe do fornecedor (proposta)
└── Governança e Riscos
    ├── /alertas            Alertas (abas por query parameter)
    ├── /alertas/:alertId   Detalhe do alerta (proposta)
    ├── /auditoria          Trilha/evidências (abas por query parameter)
    ├── /politicas-e-padroes Catálogo (abas por query parameter)
    └── /politicas-e-padroes/:policyCode Detalhe da política (proposta)
```

As rotas operacionais principais preservam os paths já registrados em `apps/frontend/src/app/App.jsx`. `/`, `/acesso` e as rotas de detalhe são estrutura proposta; não existem atualmente no roteador. O detalhe de auditoria/evidência pode permanecer contextual por drawer ou ganhar rota dedicada após especificação da complexidade e dos contratos.

## Inventário funcional

| Módulo                  | Abas e conteúdos propostos                                                                                | Detalhes e interfaces                                                                                                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Visão geral**         | Indicadores organizacionais; distribuição de alertas; acompanhamento R01–R04; alertas e eventos recentes. | Atalhos contextuais variam conforme o papel demonstrativo, sem implicar autorização. Formato dos indicadores pendente.                                                 |
| **Compras**             | Todos os pedidos; pendentes; aprovados; rejeitados somente se esse estado for confirmado.                 | Criar, consultar e alterar valor. Edição geral e rejeição dependem de aprovação contratual. Detalhe: Visão geral, Aprovações, Alertas e Histórico.                     |
| **Fornecedores**        | Fornecedores; Avaliações de segurança; Dependências.                                                      | Cadastro/edição e gerenciamento de relações dependem de contratos. Detalhe: Visão geral, Segurança, Dependências, Compras e Histórico. Grafo na visão de dependências. |
| **Alertas**             | Fila de revisão; Todos os alertas; Revisados.                                                             | Detalhe proposto com descrição, evidências, histórico e resultado da revisão. Revisar somente a cabeça da FIFO segue pendente.                                         |
| **Auditoria**           | Trilha de auditoria; Evidências.                                                                          | Eventos append-only; consulta contextual por entidade. Drawer ou página dedicada conforme complexidade.                                                                |
| **Políticas e padrões** | Regras de controle; Referências GRC.                                                                      | Catálogo somente leitura. Detalhe proposto com objetivo, critérios, referências e ocorrências relacionadas; campos/consulta dependem de alinhamento.                   |

## URL e navegação contextual

As abas e os filtros de apresentação devem ser recuperáveis por query parameters para permitir recarregar, compartilhar e voltar à mesma consulta. Exemplo ilustrativo: `/alertas?aba=todos&severidade=...`. Os nomes e valores finais são decisões de UI; filtros que precisarem ser executados no servidor também exigem contrato HTTP. A URL não define estados de domínio nem altera a fila FIFO.

Links entre entidades devem levar à informação relacionada preservando, quando aplicável, o contexto de origem: filtros, aba, entidade atual e consulta. Exemplos de relações a suportar conforme dados/contratos disponíveis:

- compra → fornecedor, aprovação, alerta, política e eventos;
- fornecedor → dependências, avaliação, compras, alertas e eventos;
- alerta → regra/política, entidade relacionada, evidências e evento de auditoria;
- evento/evidência → entidade e alerta relacionados;
- política → alertas/ocorrências e entidades associadas.

Nem todas essas consultas têm endpoint HTTP definido. A navegação visual não deve inventar respostas ou vínculos ausentes.

## Responsabilidades e alinhamentos

As atribuições completas e exclusivas permanecem em [DIVISAO_DE_TAREFAS.md](./DIVISAO_DE_TAREFAS.md). Referência resumida para os alinhamentos desta arquitetura:

| Responsável     | Área de responsabilidade conforme a divisão existente     | Alinhamentos de interface relevantes                                                 |
| --------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Victória Maciel | Arquitetura, UI/UX, rotas, shell, dashboard e integração. | Navegação, query parameters, estrutura do dashboard e atalhos demonstrativos.        |
| Julia Neves     | Compras, fluxo de aprovação/rejeição e R01/R02.           | Estados, rejeição, edição e detalhe/aprovações de compras.                           |
| Eliana          | Fornecedores, GRC, avaliações e R03/R04.                  | Criticidade, avaliações, direção/semântica do grafo e achados DFS.                   |
| Huann Almeida   | Alertas, fila FIFO e revisão.                             | Estados/severidades, ordem persistida, revisão e evidências do alerta.               |
| Bruna Brozzi    | Auditoria, rastreabilidade e banco de dados.              | Escopo/ordem da trilha, consulta de evidências e viabilidade dos campos persistidos. |

Interfaces que dependem de contratos compartilhados devem ser alinhadas com os responsáveis afetados, conforme [AGENTS.md](../AGENTS.md) e [CONTRIBUTING.md](../CONTRIBUTING.md). Esta tabela não muda ownership.

## Lacunas técnicas registradas

As lacunas abaixo orientam alinhamentos; não são propostas de alteração de contrato neste documento.

| Lacuna                                                                                                          | Alinhamento principal                                                  |
| --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Consulta HTTP de usuários simulados; `role` versus `roles`; persistência do ator escolhido.                     | Victória com responsáveis de API/dados.                                |
| Formato de `DashboardSummary`, semântica das métricas, agregados por regra e origem dos atalhos por perfil.     | Victória e responsáveis de compras, fornecedores, alertas e auditoria. |
| Estados/rejeição de compras, escopo de edição, histórico/consulta de aprovações.                                | Julia; Bruna para persistência.                                        |
| Cadastro/edição de fornecedores; criticidade, estados e campos de avaliação.                                    | Eliana; Bruna para persistência.                                       |
| Payload completo do grafo, direção das arestas, critério de risco e formato dos caminhos/ciclos DFS.            | Eliana; Bruna para dados.                                              |
| Estados, severidades, decisões e detalhes de revisão de alertas; revisão exclusiva da cabeça.                   | Huann; Bruna para persistência/eventos.                                |
| Reidratação determinística da FIFO e escopo/ordenação da lista ligada.                                          | Huann e Bruna.                                                         |
| Consulta HTTP de evidências, detalhe/histórico de alertas e detalhes/indicadores de políticas.                  | Huann, Bruna e Eliana conforme entidade.                               |
| Filtros/consultas para links contextuais entre compras, fornecedores, alertas, políticas, eventos e evidências. | Responsáveis das features envolvidas, coordenados por Victória.        |

Veja também as pendências consolidadas em [api-contracts.md](./api-contracts.md), [module-contracts.md](./module-contracts.md), [data-model.md](./data-model.md) e [MANUAL_TECNICO.md](./MANUAL_TECNICO.md).
