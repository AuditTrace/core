# Banco de dados (Supabase / PostgreSQL)

Referência dos nomes de tabelas e colunas para uso no front-end. Os scripts completos estão em `database/schema.sql` e `database/seed.sql`.

## Como conectar

Crie um arquivo `.env` na raiz (copie o `.env.example`) com:

```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

Os valores são passados pela responsável pelo banco, por mensagem privada. O `.env` nunca vai para o Git.

Exemplo de leitura com `@supabase/supabase-js`:

```js
const { data, error } = await supabase.from('eventos_auditoria').select('*')
```

## Tabelas

Todos os IDs são texto (ex: `PO-1042`), exceto `fornecedor_dependencias.id`, que é numérico automático.

| Tabela | Colunas |
|---|---|
| `usuarios` | `id`, `nome`, `email`, `papel` |
| `politicas_grc` | `codigo`, `nome`, `controle`, `acao_aplicada`, `descricao`, `referencia_iso27001`, `ativa` |
| `fornecedores` | `id`, `nome`, `categoria`, `pais`, `proprietario_legal`, `status_revisao`, `check_registro_legal`, `check_documentacao_fiscal`, `check_triagem_sancoes`, `check_certificacao_seguranca`, `ultima_verificacao` |
| `fornecedor_dependencias` | `id`, `fornecedor_id`, `relacionado_id`, `tipo_relacao` |
| `pedidos_compra` | `id`, `fornecedor_id`, `solicitante_id`, `aprovador_id`, `valor`, `descricao`, `justificativa_negocio`, `status`, `criado_em` |
| `eventos_auditoria` | `id`, `evento_anterior_id`, `entidade_tipo`, `entidade_id`, `tipo_evento`, `ator_id`, `regra_relacionada`, `correlacao_id`, `detalhes`, `evidencia_json`, `criado_em` |
| `alertas` | `id`, `regra_codigo`, `assunto_id`, `assunto_nome`, `titulo`, `descricao`, `evidencia_disponivel`, `severidade`, `status`, `decisao`, `justificativa_decisao`, `criado_em` |
| `evidencias` | `id`, `alerta_id`, `evento_auditoria_id`, `titulo`, `referencia_externa`, `criado_em` |

## Relacionamentos (chaves estrangeiras)

| Coluna | Aponta para |
|---|---|
| `fornecedor_dependencias.fornecedor_id` / `relacionado_id` | `fornecedores.id` |
| `pedidos_compra.fornecedor_id` | `fornecedores.id` |
| `pedidos_compra.solicitante_id` / `aprovador_id` | `usuarios.id` |
| `eventos_auditoria.evento_anterior_id` | `eventos_auditoria.id` (a própria tabela) |
| `eventos_auditoria.ator_id` | `usuarios.id` |
| `eventos_auditoria.regra_relacionada` | `politicas_grc.codigo` |
| `alertas.regra_codigo` | `politicas_grc.codigo` |
| `evidencias.alerta_id` | `alertas.id` |
| `evidencias.evento_auditoria_id` | `eventos_auditoria.id` |

## Regras importantes

- **`eventos_auditoria` é append-only.** Um trigger no banco bloqueia `UPDATE` e `DELETE`. Correções geram um novo evento, nunca a edição de um existente.
- **`evento_anterior_id`** liga cada evento ao anterior, formando a cadeia da trilha de auditoria (lista ligada). É `unique`, então cada evento tem no máximo um sucessor. O primeiro evento da cadeia tem `evento_anterior_id` nulo.
- **Valores com `*` no `seed.sql`** são provisórios, pendentes de conferência com o protótipo do Figma.
- **Segurança:** o acesso está liberado para desenvolvimento (RLS com política aberta). Em produção, as políticas seriam por papel de usuário.