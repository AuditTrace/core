# Divisão de Tarefas e Responsabilidades — AuditTrace

Guia para orientar o que cada integrante da equipe deve implementar, testar e entregar no projeto.

Este documento é a referência de ownership. Decisões técnicas ficam em [architecture.md](architecture.md), interfaces em [module-contracts.md](module-contracts.md) e regras/pendências acadêmicas em [MANUAL_TECNICO.md](MANUAL_TECNICO.md). As tarefas de interface e backend podem cooperar, mas cada módulo mantém uma pessoa responsável por sua integração.

## Equipe

- **Bruna Brozzi** — [@BrunaStefany](https://github.com/BrunaStefany)
- **Eliana** — [@Eliana100](https://github.com/Eliana100)
- **Huann Almeida** — [@huannvictor](https://github.com/huannvictor)
- **Julia Neves** — [@junevz](https://github.com/junevz)
- **Victória Maciel** — [@victorialm-dev](https://github.com/victorialm-dev)

---

## Victória Maciel — Arquitetura, UI/UX e integração

- Configuração inicial do ambiente e das dependências.
- Definição da arquitetura e organização das pastas.
- Definição dos contratos de dados e tipos compartilhados.
- Design System e identidade visual.
- Configuração do Tailwind CSS e shadcn/ui.
- Layout, sidebar, header e rotas.
- Landing institucional e fluxo de seleção de identidade demonstrativa.
- Componentes visuais reutilizáveis.
- Gerenciamento de estado compartilhado.
- Dashboard e indicadores dinâmicos.
- Revisão de código e integração dos módulos.
- Coordenação da validação e integração de GRC com Eliana, responsável por fornecedores e políticas.

## Julia Neves — Compras e governança

- Cadastro e listagem de solicitações de compra.
- Consulta e edição de pedidos.
- Fluxo de aprovação e rejeição.
- Identificação dos atores simulados usados nos fluxos; autenticação e permissões reais não fazem parte do MVP.
- Política R01 — Invalidação da aprovação após alteração de valor.
- Política R02 — Bloqueio de autoprovação.
- Filtros, busca e ordenação de pedidos.
- Views, componentes e modais de compras.
- Testes das regras de negócio.

## Eliana — Fornecedores, GRC e riscos

- Cadastro e listagem de fornecedores.
- Avaliação dos critérios de segurança inspirados na ISO 27001.
- Classificação de riscos.
- Modelagem das dependências entre fornecedores.
- Algoritmo recursivo de análise de riscos indiretos.
- Política R03 — Avaliação de segurança ausente/vencida como hipótese inicial; criticidade, suficiência e validade detalhadas pendentes de alinhamento.
- Política R04 — Análise de riscos indiretos na cadeia; critério de risco e semântica das dependências pendentes de alinhamento.
- Visualização das dependências.
- Aba de Políticas e Padrões (Policies & Standards).
- Mapeamento das políticas internas e suas referências aos controles da ISO 27001.
- Views, componentes e modais de fornecedores.
- Testes do módulo e tratamento de dependências circulares.

## Bruna Brozzi — Auditoria e rastreabilidade

- Implementação da lista ligada do zero.
- Registro e consulta de eventos de auditoria.
- Preservação dos dados históricos.
- Controle de duplicidade de eventos.
- Consulta das evidências relacionadas às ocorrências.
- Busca, filtros e ordenação do histórico.
- Timeline de auditoria.
- Views e componentes de auditoria.
- Testes da lista ligada.
- Comparação de algoritmos de busca e desempenho, caso haja tempo.
- Gerenciamento do banco de dados e criação do Supabase.

## Huann Almeida — Central de alertas e revisão

- Implementação da fila FIFO do zero.
- Geração e gerenciamento de alertas.
- Classificação das ocorrências por severidade.
- Fluxo de revisão de alertas.
- Registro de decisões e justificativas.
- Controle dos status das ocorrências.
- Associação entre alertas, políticas e evidências.
- Filtros e ordenação visual; não alteram a ordem da fila FIFO.
- Views, componentes e modais de alertas.
- Testes da fila e do fluxo de revisão.

---

## Responsabilidades coletivas

- Validação dos requisitos e regras de negócio.
- Testes com `console.assert`.
- Documentação da complexidade Big O.
- Justificativa das estruturas de dados utilizadas e alternativas consideradas.
- Registro da utilização de IA.
- Atualização do `README.md`.
- Commits individuais e revisão de pull requests.
- Integração e testes dos fluxos completos.
- Apresentação e defesa técnica.

O fluxo de branches, destinos de PR, revisão e integração está definido em [CONTRIBUTING.md](../CONTRIBUTING.md) e resumido em [ONBOARDING.md](ONBOARDING.md). Use esta divisão como referência de ownership, não como definição paralela do fluxo Git.
