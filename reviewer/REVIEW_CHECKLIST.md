# AuditTrace — checklist de pré-revisão

Use apenas os critérios pertinentes ao escopo da tarefa. Um item não aplicável não é falha; uma proposta ainda não aprovada é pendência de alinhamento. Registre as evidências dos testes e achados, não apenas marcas de checklist.

## 1. Escopo e integração

- [ ] A branch base e o diff foram identificados corretamente; a descrição da tarefa foi consultada ou sua indisponibilidade informada.
- [ ] A mudança atende à tarefa incremental sem invadir responsabilidades de outros módulos.
- [ ] Interfaces públicas, parâmetros, retornos, estados e erros respeitam contratos vigentes.
- [ ] Propostas pendentes não foram convertidas em regras definitivas sem alinhamento.
- [ ] Dependências de outras PRs e possíveis conflitos foram identificados.
- [ ] Funcionalidades de futuras PRs não foram cobradas como se pertencessem ao escopo atual.

## 2. Código, dados e segurança

- [ ] Funções e módulos têm responsabilidades claras; não há duplicação relevante, abstração prematura ou dependência circular.
- [ ] Entradas obrigatórias e opcionais são validadas, inclusive tipos, ausência, valores nulos, IDs e campos inesperados pertinentes.
- [ ] Estados, referências e identificadores permanecem consistentes; avaliar duplicidade e colisão de IDs entre instâncias/reinicializações quando aplicável.
- [ ] Erros esperados recebem tratamento coerente; falhas inesperadas não expõem credenciais, stack traces ou detalhes internos.
- [ ] Persistência e atualização das projeções em memória respeitam a ordem definida; falhas parciais não são ignoradas.
- [ ] Atomicidade alegada corresponde a transação real; operações HTTP independentes não são transação.
- [ ] Mocks estão isolados e são selecionados explicitamente; não substituem banco real silenciosamente após falha.
- [ ] Frontend não acessa Supabase diretamente nem armazena segredo privilegiado; identidade demonstrativa não é apresentada como autenticação.
- [ ] Não há arquivos `.env`, credenciais, `node_modules`, build ou dados indevidos versionados.

## 3. Estruturas acadêmicas e complexidade

- [ ] Estruturas próprias são implementadas com funções/objetos, sem classes, conforme escolha acadêmica do projeto.
- [ ] Estruturas resolvem um problema do domínio na entrega final. Se esta PR implementa apenas a estrutura, a integração futura está identificada.
- [ ] Complexidade documentada considera operações auxiliares, cópias, deduplicação, ordenação, saída produzida e espaço adicional.
- [ ] Justificativa da estrutura e alternativas são compreensíveis; não há substituição da estrutura acadêmica por SQL ou estrutura pronta que elimine sua demonstração.
- [ ] Casos de teste cobrem vazio, unidade, múltiplos elementos, limites, reinserção, erros e duplicidade quando pertinentes.

### FIFO (Alertas)

- [ ] `enqueue`, `dequeue` e `peek` não percorrem a fila e mantêm O(1).
- [ ] Cabeça, cauda e tamanho permanecem coerentes após inserção, remoção, esvaziamento, reinserção e `clear`, se disponível.
- [ ] `peek` não remove o item; `dequeue` remove o mais antigo.
- [ ] Se `null` representa fila vazia, a API não aceita `null`/`undefined` de forma ambígua; validar ou usar resultado distinguível.
- [ ] `toArray`, se disponível, não altera a fila; custo O(n) em tempo e espaço para a cópia da sequência.
- [ ] No fluxo integrado, a criação persiste primeiro e enfileira após sucesso; dependência obrigatória não pode ser omitida silenciosamente.
- [ ] Avaliar falha de `save`, falha de enfileiramento após persistência, duplicidade e recuperação/reidratação. Não ocultar alerta persistido por retorno enganoso; alinhar a recuperação com a arquitetura.
- [ ] Reconstrução usa ordem estável, inclusive desempate, com estados elegíveis aprovados.
- [ ] Filtros e ordenação de tela não alteram a ordem operacional. Não impor revisão exclusiva da cabeça até confirmação.

### Lista ligada (Auditoria)

- [ ] Append usa referência de cauda se a operação é documentada como O(1).
- [ ] Cabeça/cauda permanecem coerentes em lista vazia e após inserções.
- [ ] Travessia e projeções não alteram indevidamente registros anteriores.
- [ ] Auditoria é append-only no fluxo de aplicação; não apresentar isso como inviolabilidade criptográfica.
- [ ] Estratégia de hidratação e escopo global/por compra seguem definição aprovada.

### Map, Set e DFS

- [ ] Map/Set têm finalidade concreta: indexação, deduplicação, visitados ou adjacência.
- [ ] Cópias defensivas evitam alteração acidental de registros por consumidores, conforme contrato.
- [ ] DFS respeita a direção das arestas e critérios aprovados; termina diante de ciclos, dependências repetidas e autoarestas (se aceitas).
- [ ] Testar nó isolado, risco direto/indireto, ciclo, convergência de caminhos e ausência de risco.
- [ ] Distinguir visita global de rastreamento de caminhos; não suprimir caminhos exigidos pelo contrato nem enumerar todos por acidente.
- [ ] Complexidade O(V+E) é válida para uma travessia que processa cada vértice/aresta uma vez; incluir custo de caminhos materializados, cópias e recursão.

## 4. Regras de negócio e contratos

- [ ] R01 invalida aprovação anterior e retorna compra a estado pendente quando o valor aprovado muda, com alerta e auditoria consistentes.
- [ ] R02 bloqueia autoaprovação no backend; tentativa, alerta e auditoria permanecem registrados antes do HTTP 409. Não perder esses registros por rollback do próprio bloqueio.
- [ ] R03/R04 seguem criticidade, validade, critérios de risco e direção de dependência efetivamente aprovados.
- [ ] `createAlert` não reporta sucesso operacional sem a fila obrigatória; se a PR oferece apenas mock/estrutura isolada, isso está explicitado e não é confundido com integração completa.
- [ ] `listAlerts({ filters } = {})` respeita filtros do contrato aplicável; ausência temporária deve ser explícita e alinhada antes de consumidores dependerem da assinatura.
- [ ] Revisão registra responsável, decisão e auditoria conforme contrato; fechamento de alerta não significa risco resolvido.
- [ ] Severidade não é confundida com P0/P1 ou estado de revisão; defaults por regra são provisórios até alinhamento.
- [ ] GUT, evidência automática de R02 e decisões sobre fila ainda não aprovadas não são exigidas como regras definitivas.

## 5. Frontend e integração HTTP

- [ ] Componentes e tokens compartilhados são reutilizados; alterações no layout global são justificadas.
- [ ] Rotas, links, estados de carregamento/vazio/erro e acessibilidade por teclado são coerentes; não criar links quebrados.
- [ ] Layout responsivo sem overflow indevido; foco visível, rótulos acessíveis, contraste, movimento reduzido quando pertinente.
- [ ] Não duplicar regras de negócio no frontend; cliente HTTP trata falhas de rede, HTTP e respostas inesperadas conforme contrato implementado.
- [ ] Não implementar retries automáticos de escrita sem idempotência definida; respeitar cancelamento quando aplicável.
- [ ] Dados demonstrativos são explicitamente mocks e não se confundem com resposta real da API.

## 6. Testes e validação

- [ ] Testes acadêmicos incluem `console.assert` e mecanismo para que uma assertion falsa cause exceção ou saída não zero.
- [ ] A suíte tem comando reproduzível; evitar editar scripts compartilhados sem coordenação se houver outras PRs concorrentes.
- [ ] Testes cobrem fluxos de sucesso e falha, inclusive dependências, persistência, entradas opcionais e casos extremos relevantes.
- [ ] `npm run lint`, `npm run format:check`, `npm run build`, `git diff --check` foram executados quando disponíveis; registrar resultado ou motivo da não execução.
- [ ] Verificações visuais/funcionais foram realizadas para mudanças de UI, quando possível. Build não substitui teste de comportamento.
- [ ] Não afirmar que teste passou apenas porque revisão estática não detectou erro.

Exemplo simples para manter `console.assert` e detectar falha em Node:

```js
function check(condition, message) {
  console.assert(condition, message)
  if (!condition) {
    throw new Error(message)
  }
}

check(queue.peek() === null, 'Fila vazia deve retornar null')
```

O exemplo interrompe no primeiro erro. Se a equipe preferir executar todas as assertions, pode acumular falhas e definir `process.exitCode = 1` ao final. Não alterar globalmente `console.assert` sem motivo. O comando real deve seguir os scripts da branch; na ausência deles, documentar a execução direta do arquivo com Node.

## 7. Aprendizados das PRs #9 e #12 (Huann)

Estes achados vêm dos relatórios de revisão compartilhados em 03/12/2026. As notas abaixo distinguem o histórico da PR do estado conferido no código integrado em `develop`; confira novamente na branch revisada.

| PR                                | Achado histórico                                      | Critério para próximas entregas                                                                                                                                                                                      |
| --------------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| #9 — estrutura FIFO               | `console.assert` não reprovava execução               | Falhas devem resultar em erro/saída não zero e execução reproduzível.                                                                                                                                                |
| #9                                | Inserção de `null`/`undefined` ambígua com fila vazia | Validar entrada ou distinguir ausência de item.                                                                                                                                                                      |
| #9                                | Fila ainda sem consumidor operacional                 | Não bloquear estrutura isolada por integração futura; exigir uso no fluxo final.                                                                                                                                     |
| #12 — criação/consulta de alertas | Fila opcional permitia sucesso sem enfileiramento     | Corrigido no código atual: o service exige `alertQueue.enqueue`; ainda falta compor uma fila operacional no backend.                                                                                                 |
| #12                               | Campos opcionais textuais sem validação               | Corrigido no código atual: valida `subjectType`, `subjectName` e `description` quando informados.                                                                                                                    |
| #12                               | Listagem ignorava filtros previstos                   | Corrigido no código atual: `listAlerts` encaminha filtros ao repositório em memória.                                                                                                                                 |
| #12                               | Big O desconsiderava cópias de `evidenceIds`          | O código atual documenta os custos: com k evidências, a cópia custa O(k) em tempo e espaço adicional; em `findAll`, considerar n alertas e o total E de evidências copiadas: O(n+E), se não houver outros percursos. |
| #12                               | Contador local de IDs reinicia por instância          | Tratar colisões antes da persistência/compartilhamento de repositórios.                                                                                                                                              |
| #12                               | Severidades padrão ainda não aprovadas                | Marcar mapeamento como provisório e alinhar com equipe.                                                                                                                                                              |

## 8. Entrega e parecer

- [ ] Commits atômicos, Conventional Commits em português, contribuição individual e uso de IA registrados quando aplicável.
- [ ] PR aponta para `develop`, salvo promoção integrada/autorização específica.
- [ ] Revisão independente solicitada; mantenedores dos módulos afetados envolvidos quando necessário.
- [ ] Relatório contém arquivo/linha, cenário, impacto, correção e evidências para cada achado; não exige alterações estilísticas sem benefício.
- [ ] Parecer recomendado é proporcional ao escopo e às evidências disponíveis. Nenhuma aprovação/comentário publicado automaticamente.
