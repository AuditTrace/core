# Fluxos de usuário — AuditTrace

**Status:** o fluxo de entrada demonstrativa está implementado. Os demais fluxos descrevem a navegação e o feedback planejados, conforme as referências em [api-contracts.md](./api-contracts.md), [module-contracts.md](./module-contracts.md) e [MANUAL_TECNICO.md](./MANUAL_TECNICO.md).

## Convenções

- A identidade é simulada. Selecioná-la não autentica nem autoriza a pessoa; `actorId` apenas identifica o ator enviado à operação.
- A interface consulta o backend. O browser não acessa Supabase diretamente.
- Mensagens devem refletir o resultado recebido. Não antecipar no frontend validações que impeçam a demonstração de uma regra que precisa ser processada no backend, como R02.
- Estados, critérios, gatilhos e resultados marcados como pendentes permanecem sem decisão neste documento.

## Entrada e identidade simulada

### Landing e seleção inicial

1. A pessoa abre a landing institucional em `/` e escolhe acessar a demonstração.
2. Em `/acesso`, a pessoa pode voltar à página inicial ou escolher uma das identidades demonstrativas da lista local.
3. Ao confirmar, a interface guarda a escolha no navegador e abre `/dashboard`.
4. O header operacional apresenta a identidade confirmada e a mantém após recarregar. A seleção também fica disponível ao retornar a `/acesso`.

A consulta HTTP de usuários e a divergência entre `role` e `roles` aguardam alinhamento.

### Troca de identidade no header

1. A pessoa abre o menu de identidade.
2. Seleciona outro ator da lista demonstrativa.
3. O header exibe o ator selecionado e guarda a escolha no navegador.

O que deve acontecer com formulários abertos, filtros e consultas em andamento durante a troca ainda deve ser definido na especificação de UI. A troca não deve ser descrita como login, logout ou mudança de autorização.

### Retorno à página inicial pelo header

1. A pessoa abre o menu de identidade e escolhe **Voltar à página inicial**, abaixo das identidades demonstrativas.
2. O menu fecha e a interface abre a landing (`/`) na mesma sessão da aplicação.
3. Ao voltar a `/acesso` ou à área operacional, a pessoa encontra a identidade que já havia selecionado.

```mermaid
flowchart TD
    A[Landing institucional] --> B[Página de acesso demonstrativo]
    B --> C[Selecionar identidade]
    B -->|Voltar| A
    C -->|Confirmar| D[Dashboard com ator no header]
    D --> E[Abrir menu de identidade]
    E --> F[Selecionar outro ator]
    E -->|Voltar à página inicial| A
    F --> D
```

## Compras

### Criar, consultar e aprovar

1. A pessoa acessa Compras e escolhe a consulta desejada.
2. Consulta uma compra na lista e abre seu detalhe.
3. Para criar, informa os dados aceitos pelo formulário quando campos e validações forem confirmados; a API proposta cria compra pendente.
4. Para aprovar, escolhe a ação no detalhe. A interface envia o `actorId` atualmente selecionado ao backend.
5. A interface apresenta a resposta de sucesso ou o erro de regra/persistência retornado.

Os estados “rejeitado”, o escopo de edição geral e detalhes do histórico de aprovações dependem de alinhamento. Os caminhos de UI não definem essas decisões.

### R01 — alteração do valor após aprovação

1. A pessoa altera o valor de uma compra aprovada e envia a mudança.
2. O backend verifica a compra e processa R01: invalida a aprovação vigente, atualiza o valor e exige nova aprovação.
3. No mesmo resultado de negócio, são persistidos o alerta e o evento de auditoria.
4. Após a resposta, a interface atualiza o detalhe e oferece acesso contextual à nova situação de aprovação, alerta e histórico.

A UI não deve declarar a alteração concluída antes da resposta do backend. O contrato da transação e o formato do histórico ainda são pendentes.

### R02 — tentativa de autoaprovação

1. A interface mostra o solicitante da compra e o ator simulado atual.
2. A pessoa pode acionar a tentativa de aprovação, inclusive quando o ator selecionado é o próprio solicitante.
3. A interface envia a tentativa ao backend; não bloqueia a ação apenas por comparação local.
4. Se for autoaprovação, o backend mantém a compra pendente, persiste alerta e evento de auditoria, não cria aprovação válida e responde HTTP `409` com `SELF_APPROVAL_FORBIDDEN` após as gravações.
5. A interface apresenta feedback de bloqueio e, quando os identificadores retornados puderem ser consultados, oferece navegação contextual para o alerta e o evento.

```mermaid
sequenceDiagram
    actor Pessoa
    participant UI as Interface
    participant API as Backend
    Pessoa->>UI: Solicita aprovação
    UI->>API: Envia compra e actorId
    API->>API: Compara ator e solicitante
    alt Autoaprovação
        API->>API: Persiste alerta e evento; mantém compra pendente
        API-->>UI: HTTP 409 SELF_APPROVAL_FORBIDDEN + referências
        UI-->>Pessoa: Exibe bloqueio e links contextuais disponíveis
    else Ator diferente do solicitante
        API-->>UI: Resultado da operação segundo contrato
        UI-->>Pessoa: Exibe resultado
    end
```

Este fluxo não especifica estados de erro adicionais ou a autorização do ator; a API ainda não é implementada.

## Fornecedores, avaliações e dependências

### R03 — avaliação de segurança

1. A pessoa consulta fornecedores e abre a área de avaliações de segurança.
2. Consulta informações existentes ou inicia o registro de avaliação, caso o processo e os campos sejam aprovados.
3. A interface apresenta datas, resultado e evidências apenas quando fizerem parte do contrato confirmado.
4. A análise de R03 considera criticidade e atualidade da avaliação conforme critérios que a equipe ainda precisa definir.
5. Se uma verificação produzir resultado, a interface exibe apenas o que o backend retornar; não decide criticidade, vencimento, suficiência, geração de alerta ou bloqueio.

O contrato proposto considera avaliação ausente/vencida em fornecedor crítico como hipótese inicial consultiva. Os critérios, campos, gatilho de execução e deduplicação permanecem pendentes.

### R04 — explorar dependências e caminhos DFS

1. A pessoa abre Dependências no detalhe ou na aba de fornecedores.
2. Escolhe um fornecedor de referência, se esse controle for confirmado para a consulta.
3. A interface solicita a análise de dependências ao backend.
4. Apresenta relações disponíveis e destaca os caminhos de risco retornados pela DFS; ciclos e caminhos múltiplos seguem o formato que for definido.
5. A pessoa segue um nó ou caminho para consultar o fornecedor relacionado.

A equipe ainda precisa definir direção e significado das arestas, dados completos de nós/arestas e critérios de risco. A interface não calcula nem inventa caminhos de risco; a DFS recursiva pertence à implementação de fornecedores.

## Alertas e FIFO

1. A pessoa abre Alertas e seleciona Fila de revisão, Todos os alertas ou Revisados.
2. A interface consulta a lista ou a cabeça da fila conforme o contrato disponível.
3. Filtros e ordenações são visuais e não modificam a sequência operacional FIFO.
4. Ao abrir um alerta, consulta descrição, evidências, histórico e resultado da revisão apenas se os dados/consultas estiverem disponíveis.
5. A pessoa solicita revisão; a interface envia o comando e só atualiza o estado mostrado após confirmação do backend.

Não assumir que apenas a cabeça pode ser revisada. Essa semântica, os estados, as decisões, a justificativa e a ordem persistida após reinício estão pendentes. O contrato também não define ainda uma API HTTP de detalhe de alerta nem de consulta de evidências.

## Auditoria e evidências

1. A pessoa abre a Trilha de auditoria ou Evidências.
2. Pode chegar à consulta a partir de uma compra, fornecedor, alerta ou política relacionada.
3. A interface apresenta eventos em ordem conforme o escopo/ordenação que a equipe aprovar.
4. Ao selecionar um evento ou evidência, consulta seus dados relacionados por drawer ou página dedicada conforme a complexidade definida.
5. A interface não oferece edição ou exclusão de evento.

O banco descrito tem trigger append-only para eventos, mas o escopo da lista ligada e a consulta HTTP de evidências ainda não estão definidos para a UI.

## Políticas e navegação contextual

1. A pessoa consulta Regras de controle ou Referências GRC no catálogo de leitura.
2. Abre uma política para ler objetivo, critérios, referência e ocorrências quando esses campos e consultas forem acordados.
3. Segue uma ocorrência para alerta, compra/fornecedor, evento ou evidência relacionada.
4. Pode retornar ao ponto de origem mantendo a consulta e a aba anteriores, conforme o comportamento de navegação a especificar.

O catálogo não edita nem executa políticas. Detalhe HTTP de política e filtros para ocorrências não estão definidos.

## Pendências de fluxo

Os responsáveis e a lista técnica completa de lacunas estão em [information-architecture.md](./information-architecture.md), [api-contracts.md](./api-contracts.md), [module-contracts.md](./module-contracts.md) e [data-model.md](./data-model.md). Para os fluxos acima, permanecem especialmente pendentes: consulta de usuários e formato de papéis; estados/rejeição de compras; escopo da edição; campos/gatilhos de R03; direção e payload do grafo R04; semântica de revisão e reidratação FIFO; escopo/ordem da auditoria; consultas de evidências, detalhes e navegação contextual.
