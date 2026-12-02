-- AuditTrace: schema do banco (Supabase / PostgreSQL)
-- Registro do que foi executado no SQL Editor. Ordem importa por causa das chaves estrangeiras.

-- ========== Tabelas base ==========

create table usuarios (
  id text primary key,                -- ex: USR-018
  nome text not null,
  email text not null unique,
  papel text not null                 -- ex: Procurement officer
);

create table politicas_grc (
  codigo text primary key,            -- R01 a R04
  nome text not null,
  controle text,
  acao_aplicada text,
  descricao text,
  referencia_iso27001 text,
  ativa boolean not null default true
);

create table fornecedores (
  id text primary key,                -- ex: SUP-001
  nome text not null,
  categoria text,
  pais text,
  proprietario_legal text,
  status_revisao text not null default 'Pending',
  check_registro_legal boolean not null default false,
  check_documentacao_fiscal boolean not null default false,
  check_triagem_sancoes boolean not null default false,
  check_certificacao_seguranca boolean not null default false,
  ultima_verificacao date
);

create table fornecedor_dependencias (
  id bigint generated always as identity primary key,
  fornecedor_id text not null references fornecedores(id),
  relacionado_id text not null references fornecedores(id),
  tipo_relacao text not null,
  check (fornecedor_id <> relacionado_id)
);

-- ========== Compras, auditoria e alertas ==========

create table pedidos_compra (
  id text primary key,                -- ex: PO-1042
  fornecedor_id text not null references fornecedores(id),
  solicitante_id text not null references usuarios(id),
  aprovador_id text references usuarios(id),    -- nulo enquanto pendente
  valor numeric(12,2) not null,
  descricao text,
  justificativa_negocio text,
  status text not null default 'Pending approval',
  criado_em timestamptz not null default now()
);

create table eventos_auditoria (
  id text primary key,                -- ex: EVT-410
  evento_anterior_id text unique references eventos_auditoria(id),  -- elo da lista ligada
  entidade_tipo text not null,        -- ex: purchase_order, supplier, alert
  entidade_id text not null,
  tipo_evento text not null,
  ator_id text references usuarios(id),
  regra_relacionada text references politicas_grc(codigo),
  correlacao_id text,                 -- ex: AUD-1042-03
  detalhes text,
  evidencia_json jsonb,
  criado_em timestamptz not null default now()
);

create table alertas (
  id text primary key,                -- ex: A-071
  regra_codigo text not null references politicas_grc(codigo),
  assunto_id text not null,
  assunto_nome text,
  titulo text not null,
  descricao text,
  evidencia_disponivel boolean not null default false,
  severidade text not null,
  status text not null default 'Open',
  decisao text,
  justificativa_decisao text,
  criado_em timestamptz not null default now()
);

create table evidencias (
  id text primary key,                -- ex: E-201
  alerta_id text references alertas(id),
  evento_auditoria_id text references eventos_auditoria(id),
  titulo text not null,
  referencia_externa text,            -- ex: ORG-2201
  criado_em timestamptz not null default now()
);

-- ========== Imutabilidade: eventos de auditoria nunca são editados nem apagados ==========

create or replace function bloquear_alteracao_auditoria()
returns trigger as $$
begin
  raise exception 'eventos_auditoria é append-only: correções geram novos eventos';
end;
$$ language plpgsql;

create trigger trg_auditoria_imutavel
before update or delete on eventos_auditoria
for each row execute function bloquear_alteracao_auditoria();

-- ========== RLS (acesso aberto, SOMENTE para desenvolvimento) ==========

do $$
declare t text;
begin
  foreach t in array array[
    'usuarios','politicas_grc','fornecedores','fornecedor_dependencias',
    'pedidos_compra','eventos_auditoria','alertas','evidencias'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy "dev_acesso_total" on %I for all to anon, authenticated using (true) with check (true)', t);
  end loop;
end $$;