-- AuditTrace: complete PostgreSQL / Supabase target schema (English snake_case)
-- Mirrors the migrated state after applying migrations 1 through 4.

-- ========== Base tables ==========

create table public.users (
  id text primary key,                -- e.g. USR-018
  display_name text not null,
  email text not null unique,
  role text not null                  -- e.g. Procurement officer (simulated actor)
);

create table public.policies (
  code text primary key,              -- R01 to R04
  name text not null,
  control text,
  applied_action text,
  description text,
  iso27001_reference text,
  active boolean not null default true
);

create table public.suppliers (
  id text primary key,                -- e.g. SUP-001
  name text not null,
  category text,
  country text,
  legal_owner text,
  review_status text not null default 'pending'
    constraint suppliers_review_status_check
    check (review_status in ('pending', 'under_review', 'approved', 'flagged')),
  criticality text not null default 'medium'
    constraint suppliers_criticality_check
    check (criticality in ('low', 'medium', 'high', 'critical')),
  check_legal_registration boolean not null default false,
  check_tax_documentation boolean not null default false,
  check_sanctions_screening boolean not null default false,
  check_security_certification boolean not null default false,
  last_verified_at date
);

create table public.supplier_dependencies (
  id bigint generated always as identity primary key,
  supplier_id text not null references public.suppliers(id),
  related_supplier_id text not null references public.suppliers(id),
  relation_type text not null,
  constraint supplier_dependencies_not_self_check
    check (supplier_id <> related_supplier_id),
  constraint supplier_dependencies_unique_edge
    unique (supplier_id, related_supplier_id, relation_type)
);

create table public.security_assessments (
  id text primary key,                -- e.g. ASM-001
  supplier_id text not null references public.suppliers(id) on delete restrict,
  assessor_id text references public.users(id) on delete restrict,
  assessed_at timestamptz not null default now(),
  expires_at timestamptz,
  result text not null default 'pending'
    check (result in ('passed', 'failed', 'incomplete', 'pending')),
  evidence_data jsonb,
  created_at timestamptz not null default now(),
  check (expires_at is null or expires_at > assessed_at)
);

-- ========== Purchases, approvals, audit, alerts, and evidence ==========

create table public.purchase_orders (
  id text primary key,                -- e.g. PO-1042
  supplier_id text not null references public.suppliers(id),
  requester_id text not null references public.users(id),
  approver_id text references public.users(id),
  amount numeric(12,2) not null
    constraint purchase_orders_amount_non_negative_check
    check (amount >= 0),
  description text,
  business_justification text,
  status text not null default 'pending_approval'
    constraint purchase_orders_status_check
    check (status in ('pending_approval', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create table public.purchase_approvals (
  id text primary key,                -- e.g. APR-001
  purchase_order_id text not null references public.purchase_orders(id) on delete restrict,
  approver_id text not null references public.users(id) on delete restrict,
  approved_amount numeric(12,2) not null check (approved_amount >= 0),
  status text not null default 'valid'
    check (status in ('valid', 'invalidated')),
  created_at timestamptz not null default now(),
  invalidated_at timestamptz,
  check (
    (status = 'valid' and invalidated_at is null)
    or (status = 'invalidated' and invalidated_at is not null)
  )
);

create unique index purchase_approvals_one_valid_per_po_idx
  on public.purchase_approvals (purchase_order_id)
  where status = 'valid';

create table public.audit_events (
  id text primary key,                -- e.g. EVT-410
  sequence_number bigint generated always as identity not null unique,
  previous_event_id text unique references public.audit_events(id),
  entity_type text not null
    constraint audit_events_entity_type_check
    check (entity_type in ('purchase_order', 'supplier', 'alert', 'purchase_approval', 'security_assessment', 'policy')),
  entity_id text not null,
  event_type text not null,
  actor_id text references public.users(id),
  related_policy_code text references public.policies(code),
  correlation_id text,                -- e.g. AUD-1042-03
  details text,
  evidence_data jsonb,
  created_at timestamptz not null default now(),
  constraint audit_events_not_self_previous_check
    check (previous_event_id is null or previous_event_id <> id)
);

create unique index audit_events_single_root_idx
  on public.audit_events ((true))
  where previous_event_id is null;

create table public.alerts (
  id text primary key,                -- e.g. A-071
  queue_position bigint generated always as identity not null unique,
  policy_code text not null references public.policies(code),
  subject_id text not null,
  subject_name text,
  title text not null,
  description text,
  evidence_available boolean not null default false,
  severity text not null
    constraint alerts_severity_check
    check (severity in ('low', 'medium', 'high', 'critical')),
  status text not null default 'open'
    constraint alerts_status_check
    check (status in ('open', 'next_for_review', 'in_review', 'reviewed')),
  decision text
    constraint alerts_decision_check
    check (decision is null or decision in ('acknowledged', 'escalated', 'resolved', 'dismissed')),
  decision_justification text,
  reviewed_by text references public.users(id) on delete restrict,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint alerts_review_metadata_check
    check (status <> 'reviewed' or (reviewed_by is not null and reviewed_at is not null))
);

create table public.evidence (
  id text primary key,                -- e.g. E-201
  alert_id text references public.alerts(id) on delete restrict,
  audit_event_id text references public.audit_events(id) on delete restrict,
  title text not null,
  external_reference text,            -- e.g. ORG-2201
  created_at timestamptz not null default now(),
  constraint evidence_parent_link_check
    check (alert_id is not null or audit_event_id is not null)
);

-- ========== Indexes ==========

create index supplier_dependencies_supplier_id_idx on public.supplier_dependencies (supplier_id);
create index supplier_dependencies_related_supplier_id_idx on public.supplier_dependencies (related_supplier_id);

create index purchase_orders_supplier_id_idx on public.purchase_orders (supplier_id);
create index purchase_orders_requester_id_idx on public.purchase_orders (requester_id);
create index purchase_orders_approver_id_idx on public.purchase_orders (approver_id);
create index purchase_orders_status_idx on public.purchase_orders (status);

create index purchase_approvals_purchase_order_id_idx on public.purchase_approvals (purchase_order_id);
create index purchase_approvals_approver_id_idx on public.purchase_approvals (approver_id);

create index security_assessments_supplier_assessed_idx on public.security_assessments (supplier_id, assessed_at desc);
create index security_assessments_assessor_id_idx on public.security_assessments (assessor_id);

create index audit_events_actor_id_idx on public.audit_events (actor_id);
create index audit_events_related_policy_code_idx on public.audit_events (related_policy_code);
create index audit_events_entity_created_idx on public.audit_events (entity_type, entity_id, created_at);
create index audit_events_correlation_id_idx on public.audit_events (correlation_id);

create index alerts_policy_code_idx on public.alerts (policy_code);
create index alerts_reviewed_by_idx on public.alerts (reviewed_by);
create index alerts_subject_id_idx on public.alerts (subject_id);
create index alerts_fifo_pending_idx on public.alerts (queue_position asc) where status <> 'reviewed';

create index evidence_alert_id_idx on public.evidence (alert_id);
create index evidence_audit_event_id_idx on public.evidence (audit_event_id);

-- ========== Immutability: audit_events is append-only ==========

create or replace function public.block_audit_event_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_events is append-only: corrections must create new events';
end;
$$;

create trigger trg_audit_events_immutable
before update or delete on public.audit_events
for each row execute function public.block_audit_event_mutation();

-- ========== RLS: deny direct client access (React -> Express -> Supabase service_role) ==========

do $$
declare t text;
begin
  foreach t in array array[
    'users','policies','suppliers','supplier_dependencies',
    'purchase_orders','purchase_approvals','security_assessments',
    'audit_events','alerts','evidence'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "backend_only_deny_clients" on public.%I as restrictive for all to anon, authenticated using (false) with check (false)',
      t
    );
  end loop;
end $$;

do $$
begin
  if exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'rls_auto_enable'
  ) then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
