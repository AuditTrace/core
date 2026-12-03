-- Migration 2: Add criticality, purchase_approvals, security_assessments,
-- audit chain integrity, FIFO fields, evidence link check, indexes, and restrictive RLS.

-- 1. Suppliers: add criticality column (normalized and constrained in Migration 3)
alter table public.suppliers
  add column criticality text not null default 'medium';

-- 2. Supplier dependencies: prevent duplicate directed edges of same relation type
alter table public.supplier_dependencies
  add constraint supplier_dependencies_unique_edge
    unique (supplier_id, related_supplier_id, relation_type);

-- 3. Purchase orders: non-negative amount check and snake_case default
alter table public.purchase_orders
  alter column status set default 'pending_approval',
  add constraint purchase_orders_amount_non_negative_check
    check (amount >= 0);

-- 4. Audit events: chain integrity, global root uniqueness, and deterministic sequence
alter table public.audit_events
  add column sequence_number bigint generated always as identity not null,
  add constraint audit_events_sequence_number_key unique (sequence_number),
  add constraint audit_events_not_self_previous_check
    check (previous_event_id is null or previous_event_id <> id),
  add constraint audit_events_entity_type_check
    check (entity_type in ('purchase_order', 'supplier', 'alert', 'purchase_approval', 'security_assessment', 'policy'));

create unique index audit_events_single_root_idx
  on public.audit_events ((true))
  where previous_event_id is null;

-- 5. Alerts: reviewer metadata and FIFO queue position
alter table public.alerts
  alter column status set default 'open',
  add column reviewed_by text references public.users(id) on delete restrict,
  add column reviewed_at timestamptz,
  add column queue_position bigint generated always as identity not null,
  add constraint alerts_queue_position_key unique (queue_position);

-- 6. Evidence: require at least one parent reference (alert or audit event)
alter table public.evidence
  add constraint evidence_parent_link_check
    check (alert_id is not null or audit_event_id is not null);

-- 7. New table: purchase_approvals (R01/R02 approval history)
create table public.purchase_approvals (
  id text primary key,
  purchase_order_id text not null references public.purchase_orders(id) on delete restrict,
  approver_id text not null references public.users(id) on delete restrict,
  approved_amount numeric(12,2) not null check (approved_amount >= 0),
  status text not null default 'valid' check (status in ('valid', 'invalidated')),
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

-- 8. New table: security_assessments (R03 supplier security assessment history)
create table public.security_assessments (
  id text primary key,
  supplier_id text not null references public.suppliers(id) on delete restrict,
  assessor_id text references public.users(id) on delete restrict,
  assessed_at timestamptz not null default now(),
  expires_at timestamptz,
  result text not null default 'pending' check (result in ('passed', 'failed', 'incomplete', 'pending')),
  evidence_data jsonb,
  created_at timestamptz not null default now(),
  check (expires_at is null or expires_at > assessed_at)
);

-- 9. Indexes for foreign keys and main query paths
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

-- 10. Restrictive RLS policies blocking direct client access (backend service_role only)
alter table public.purchase_approvals enable row level security;
alter table public.security_assessments enable row level security;

do $$
declare t text;
begin
  foreach t in array array[
    'users','policies','suppliers','supplier_dependencies',
    'purchase_orders','purchase_approvals','security_assessments',
    'audit_events','alerts','evidence'
  ] loop
    execute format(
      'create policy "backend_only_deny_clients" on public.%I as restrictive for all to anon, authenticated using (false) with check (false)',
      t
    );
  end loop;
end $$;

-- 11. Hardened append-only trigger function (fixed search_path)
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
