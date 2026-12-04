# AuditTrace — contexto técnico do projeto

**Retrato conferido em 03/12/2026 com a documentação atual e a implementação integrada em `develop`.** Este contexto é um resumo sujeito a mudanças; confirme o estado da branch que está sendo revisada nos documentos e no código.

## 1. Produto e responsabilidades

AuditTrace — Procurement Risk & Compliance: projeto acadêmico da formação DiverseDEV (Ada Tech, em parceria com Mercado Eletrônico), focado em auditoria e governança de compras corporativas, riscos de fornecedores, alertas, evidências e trilha de auditoria. A proposta inclui referências GRC e segurança da informação inspiradas na ISO/IEC 27001:2022; não representa certificação, autenticação real nem plataforma pronta para produção.

| Integrante | Responsabilidade acordada                                                                            |
| ---------- | ---------------------------------------------------------------------------------------------------- |
| Victória   | Arquitetura, infraestrutura, integração, Design System, App Shell, Dashboard e entrada da plataforma |
| Julia      | Compras, governança, aprovação, R01/R02                                                              |
| Eliana     | Fornecedores, GRC, políticas, R03/R04, dependências e DFS                                            |
| Bruna      | Banco de dados, auditoria, evidências e lista ligada                                                 |
| Huann      | Alertas, FIFO, severidade e revisão                                                                  |

Cada integrante desenvolve sua funcionalidade respeitando as interfaces públicas dos demais. Alterações em contratos ou módulos alheios precisam de coordenação.

## 2. Stack e organização

- Monorepo npm workspaces: `apps/frontend` (`@audittrace/frontend`), `apps/backend` (`@audittrace/backend`), lockfile central na raiz.
- Node.js 24.19.0 (`.nvmrc`), JavaScript/ES Modules; React com JSX, Vite, Tailwind CSS v4, shadcn/ui, Radix, Lucide, React Router e Zustand.
- Express e Supabase/PostgreSQL. Arquitetura **React → Express → Supabase**. Não acessar diretamente o banco pelo frontend.
- O backend integrado atualmente registra apenas `GET /api/health`; não há cliente Supabase nem integração de API no frontend em `develop`. Os demais endpoints são propostas de `docs/api-contracts.md`.
- ESLint e Prettier; finais de linha LF; sem dependências ou artefatos de build versionados. `reviewer/` contém este material versionado.
- Nomes internos em inglês, camelCase para JS, snake_case no modelo de banco proposto, interface e commits em português brasileiro. Rotas frontend em português, exceto `/dashboard`; endpoints de domínio em inglês sob `/api`, conforme contratos.
- Organização por funcionalidades, interfaces públicas por módulo, repositórios internos à feature; composição em `app.js`, inicialização em `server.js`. No backend atual, a feature de alertas tem service e repositório em memória, mas ainda não está composta em rotas HTTP. Evitar dependências circulares, event bus ou abstrações genéricas sem necessidade.
- Proposta de envelopes HTTP: `{ data: ... }` e `{ error: { code, message, details? } }`. Confirmar implementação atual e contratos. Não expor stack traces nem segredos.
- Configuração proposta no backend: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`; credencial privilegiada exclusivamente no servidor, sem log ou versionamento. Ausência de configuração deve ser explícita quando uma operação depende do banco. Não usar mock como fallback silencioso.

## 3. Regras de negócio

| Regra                           | Comportamento essencial                                                                                                                                               |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R01 — integridade da aprovação  | Alteração de valor após aprovação invalida a aprovação anterior, retorna a compra ao fluxo pendente e gera alerta e evento de auditoria.                              |
| R02 — segregação de funções     | Solicitante não pode aprovar a própria compra. Bloquear, persistir tentativa, alerta e auditoria antes de retornar HTTP 409.                                          |
| R03 — segurança de fornecedores | Fornecedor crítico sem avaliação de segurança válida gera alerta; critérios exatos de criticidade, validade e expiração dependem de alinhamento.                      |
| R04 — risco indireto            | Identificar riscos na rede de dependências dos fornecedores por DFS; direção das arestas, condições de risco e formato dos caminhos devem seguir contratos aprovados. |

- Aprovação financeira não é recomendação definitiva de contratação.
- Revisar/encerrar alerta não significa eliminar o risco.
- Severidade, prioridade de implementação (P0/P1) e estado de revisão são conceitos distintos.
- Atores e papéis são simulados (solicitante, aprovador, auditor/revisor); não equivalem a autenticação/autorização de segurança. Não confie no frontend como única barreira de regra de negócio, especialmente R02.
- R01 e R02 exigem consistência das gravações relacionadas; não confundir chamadas independentes ao Supabase com transação real. R02 não pode perder o registro da tentativa por rollback decorrente do próprio 409. Estratégia transacional depende de alinhamento (ex.: RPC ou transação PostgreSQL real).
- Evidência adicional estruturada em R02 é uma proposta a alinhar, não obrigação já confirmada. A evidência proposta registraria ator/solicitante, compra, regra e resultado e vincularia alerta/evento.

## 4. Estruturas e requisitos acadêmicos

A equipe escolheu fila FIFO e lista ligada próprias (objetos e funções, sem classes), Map, Set, grafo de dependências e DFS recursiva. Confirmar enunciado oficial: a atividade exige pelo menos três estruturas, uma implementação própria e recursão ou justificativa, conforme contexto discutido. A escolha da equipe vai além do mínimo.

- FIFO: início/fim, inserção e remoção O(1), consulta O(1); conversão para array O(n), armazenamento O(n).
- Lista ligada: append por referência ao fim O(1); percursos O(n). O escopo global ou por compra ainda deve ser confirmado.
- Map/Set: lookup/inserção esperados em tempo médio constante, conforme implementação/hipóteses; cópias e percursos adicionam custo. Não prometer pior caso O(1) sem fundamento.
- DFS: lista de adjacência, conjunto de visitados e controle de ciclos. Travessia O(V+E) se cada vértice/aresta for processado uma vez; materializar múltiplos caminhos, copiar arrays ou repetir travessias pode aumentar tempo e espaço. A recursão também consome pilha.
- Integração efetiva ao domínio na entrega final; SQL é persistência complementar, não substituto de estruturas que devem ser demonstradas.
- Documentar justificativa, alternativas, complexidade temporal/espacial, casos testados, contribuição individual e decisões sobre uso de IA. Testes acadêmicos com `console.assert` e mecanismo que torne falhas detectáveis.

## 5. Interfaces de módulos (referências para conferir)

Os nomes abaixo resumem contratos propostos/discutidos. Use as assinaturas completas e os estados da documentação atual; não implemente todos indiscriminadamente.

| Módulo       | Operações de referência                                                                                        |
| ------------ | -------------------------------------------------------------------------------------------------------------- |
| Compras      | list/get/create, changePurchaseAmount, approvePurchase, rejectPurchase (confirmar contrato)                    |
| Fornecedores | list/get, recordSecurityAssessment, analyzeDependencies, findRiskPaths, runRiskChecks                          |
| Políticas    | list/get                                                                                                       |
| Alertas      | Implementado: `createAlert`, `getAlert`, `listAlerts`; propostos nos contratos: `peekNextAlert`, `reviewAlert` |
| Auditoria    | appendAuditEvent, listAuditEvents, createEvidence, listEvidence                                                |
| Dashboard    | getDashboardSummary (payload ainda a alinhar)                                                                  |

- A implementação atual de alertas usa `createInMemoryAlertRepository` (mock) e exige uma dependência `alertQueue` com `enqueue`; não há implementação/composição da fila no backend atual. O contrato documenta persistência e operações futuras, que não devem ser descritas como integração já concluída.
- A fila deve ser reconstruível deterministicamente após reinicialização. Resolver empates de ordenação e sincronização entre memória e persistência; confirmar estados elegíveis para a fila e política de concorrência. Não alegar atomicidade entre banco e memória.
- Filtros/ordenação de apresentação não alteram a ordem operacional da fila.
- Registro de revisão preserva autor, decisão, dados exigidos e evento de auditoria conforme contrato. Revisão exclusiva da cabeça e justificativa obrigatória em todos os casos ainda dependem de alinhamento.
- Auditoria append-only pela aplicação e eventual trigger não significa trilha inviolável. Não permitir edição/exclusão pelo fluxo operacional. Evidências devem ter vinculação válida conforme schema aprovado.

## 6. Banco e integração — pendências históricas

`docs/architecture.md` e `docs/data-model.md` descrevem o schema existente da PR #2 com oito tabelas em português (`usuarios`, `politicas_grc`, `fornecedores`, `fornecedor_dependencias`, `pedidos_compra`, `eventos_auditoria`, `alertas`, `evidencias`), trigger append-only e política RLS aberta. Esses documentos são a referência de persistência documentada; não há schema, seed ou adaptador Supabase no código atualmente integrado em `develop`.

O modelo em inglês proposto contém `users`, `policies`, `suppliers`, `supplier_dependencies`, `purchase_orders`, `purchase_approvals`, `security_assessments`, `audit_events`, `alerts`, `evidence`. Confirmar alterações com Bruna. IDs textuais e representação monetária em centavos inteiros na API foram propostas de integração; validar contrato e conversão do decimal do banco. Não renomear, destruir ou migrar tabelas por conta própria. Não tratar RLS aberta como configuração de produção; chave privilegiada pode contornar RLS.

## 7. Frontend

As seis rotas presentes são Visão geral (`/dashboard`), Compras (`/compras`), Fornecedores (`/fornecedores`), Alertas (`/alertas`), Auditoria (`/auditoria`) e Políticas e padrões (`/politicas-e-padroes`). `/` redireciona para `/dashboard`; a seleção de ator simulado fica no App Shell, sem rota `/acesso`. As páginas são demonstrativas/placeholder e não indicam integração com os endpoints propostos. Dependências ficam em Fornecedores, não como módulo independente.

O Design System e o App Shell estão integrados em `develop`. Reutilizar `src/shared/components/ui/`, componentes compartilhados, tokens CSS, BrandLogo, PageHeader, RiskBadge, StatusBadge, EmptyState e LoadingState. Sidebar, header, breadcrumbs, popover de notificações e identidade Zustand. Mocks isolados até integração com API. Não copiar lógica simulada do HTML de referência como regra de negócio.

O Dashboard atual é um placeholder, sem abas ou KPIs integrados; propostas de interface não devem ser descritas como funcionalidade pronta. Interface pt-BR, tema claro, responsiva e acessível conforme os critérios de UI do projeto. Cyan/Lime são acentos decorativos: não usar isoladamente para informar risco ou texto de baixo contraste. Preservar o SVG de referência da marca (vetorizado de imagem, não vetor oficial confirmado).

## 8. Decisões abertas — não bloquear automaticamente

- Severidades/estados definitivos e critérios de classificação por regra. PR #12 relatou defaults R01 high, R02 critical, R03 high, R04 medium; são provisórios, não requisitos aprovados.
- `requestApproval` versus criação pendente/`approvePurchase`: confirmar necessidade de etapa separada com Julia.
- Evidência estruturada automática de R02 e estratégia transacional compartilhada.
- Revisão exclusiva da cabeça FIFO, justificativas, reidratação e critérios precisos da fila.
- Critérios de R03/R04 e direção/formato de caminhos de dependência.
- Payload de Dashboard, endpoint de atores e endpoints de domínio ainda não implementados.
- Matriz GUT (gravidade × urgência × tendência): proposta complementar de priorização gerencial, nunca substituição automática da FIFO ou da severidade; adiar se não aprovada.
- RLS, schema/seed e persistência real: dependem do alinhamento com Bruna e módulos consumidores.

## 9. Fluxo Git

`main` para entrega integrada, `develop` para integração, tarefas partem de `develop` e PRs retornam a ela; promoção `develop → main`. Bootstrap inicial autorizado foi exceção. Solicitar revisão de outro integrante e preservar contribuições individuais. Não fazer push direto em branches compartilhadas. Conventional Commits em português, sem escopos entre parênteses, conforme padrão adotado. Confirme as regras atuais em `CONTRIBUTING.md`.
