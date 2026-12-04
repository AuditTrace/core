-- Migration 3: Normalize existing values to snake_case, enforce state CHECK constraints,
-- remove legacy permissive RLS policies/trigger, harden function privileges, and seed new history tables.
-- Run this script in the Supabase SQL Editor on the target project.

-- 1. Drop legacy permissive development RLS policies
do $$
declare t text;
begin
  foreach t in array array[
    'users','policies','suppliers','supplier_dependencies',
    'purchase_orders','audit_events','alerts','evidence'
  ] loop
    execute format('drop policy if exists "dev_acesso_total" on public.%I', t);
  end loop;
end $$;

-- 2. Drop legacy Portuguese trigger/function (replaced by trg_audit_events_immutable)
drop trigger if exists trg_auditoria_imutavel on public.audit_events;
drop function if exists public.bloquear_alteracao_auditoria();

-- 3. Revoke public RPC execution on built-in security definer event trigger function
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

-- 4. Normalize existing seed values before enforcing CHECK constraints
update public.suppliers
set
  review_status = case review_status
    when 'Under review' then 'under_review'
    when 'Pending' then 'pending'
    when 'Approved' then 'approved'
    when 'Flagged' then 'flagged'
    else lower(replace(review_status, ' ', '_'))
  end,
  criticality = case id
    when 'SUP-001' then 'critical'
    when 'SUP-002' then 'high'
    else criticality
  end;

update public.purchase_orders
set status = case status
  when 'Pending approval' then 'pending_approval'
  when 'Approved' then 'approved'
  when 'Rejected' then 'rejected'
  else lower(replace(status, ' ', '_'))
end;

update public.alerts
set
  severity = case rtrim(severity, '*')
    when 'Low' then 'low'
    when 'Medium' then 'medium'
    when 'High' then 'high'
    when 'Critical' then 'critical'
    else lower(replace(rtrim(severity, '*'), ' ', '_'))
  end,
  status = case status
    when 'Open' then 'open'
    when 'Next for review' then 'next_for_review'
    when 'In review' then 'in_review'
    when 'Reviewed' then 'reviewed'
    else lower(replace(status, ' ', '_'))
  end;

-- 5. Enforce allowed-state CHECK constraints
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'suppliers_review_status_check' and conrelid = 'public.suppliers'::regclass) then
    alter table public.suppliers
      add constraint suppliers_review_status_check
        check (review_status in ('pending', 'under_review', 'approved', 'flagged'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'suppliers_criticality_check' and conrelid = 'public.suppliers'::regclass) then
    alter table public.suppliers
      add constraint suppliers_criticality_check
        check (criticality in ('low', 'medium', 'high', 'critical'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'purchase_orders_status_check' and conrelid = 'public.purchase_orders'::regclass) then
    alter table public.purchase_orders
      add constraint purchase_orders_status_check
        check (status in ('pending_approval', 'approved', 'rejected'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'alerts_severity_check' and conrelid = 'public.alerts'::regclass) then
    alter table public.alerts
      add constraint alerts_severity_check
        check (severity in ('low', 'medium', 'high', 'critical'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'alerts_status_check' and conrelid = 'public.alerts'::regclass) then
    alter table public.alerts
      add constraint alerts_status_check
        check (status in ('open', 'next_for_review', 'in_review', 'reviewed'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'alerts_decision_check' and conrelid = 'public.alerts'::regclass) then
    alter table public.alerts
      add constraint alerts_decision_check
        check (decision is null or decision in ('acknowledged', 'escalated', 'resolved', 'dismissed'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'alerts_review_metadata_check' and conrelid = 'public.alerts'::regclass) then
    alter table public.alerts
      add constraint alerts_review_metadata_check
        check (status <> 'reviewed' or (reviewed_by is not null and reviewed_at is not null));
  end if;
end $$;

-- 6. Make evidence FKs explicitly ON DELETE RESTRICT
alter table public.evidence
  drop constraint if exists evidence_alert_id_fkey,
  add constraint evidence_alert_id_fkey
    foreign key (alert_id) references public.alerts(id) on delete restrict,
  drop constraint if exists evidence_audit_event_id_fkey,
  add constraint evidence_audit_event_id_fkey
    foreign key (audit_event_id) references public.audit_events(id) on delete restrict;

-- 7. Seed sample rows for purchase_approvals (R01 history) and security_assessments (R03)
insert into public.purchase_approvals (
  id, purchase_order_id, approver_id, approved_amount, status, created_at, invalidated_at
)
select
  'APR-001',
  'PO-1042',
  'USR-019',
  22000.00,
  'invalidated',
  '2026-12-02T19:30:00Z',
  '2026-12-02T20:13:31Z'
where exists (select 1 from public.purchase_orders where id = 'PO-1042')
  and exists (select 1 from public.users where id = 'USR-019')
on conflict (id) do nothing;

insert into public.security_assessments (
  id, supplier_id, assessor_id, assessed_at, expires_at, result, evidence_data
)
select
  'ASM-001',
  'SUP-001',
  'USR-019',
  '2026-11-20T10:00:00Z',
  '2026-12-20T10:00:00Z',
  'incomplete',
  '{"completed_checks": 3, "total_checks": 4, "missing": "security_certification"}'::jsonb
where exists (select 1 from public.suppliers where id = 'SUP-001')
  and exists (select 1 from public.users where id = 'USR-019')
on conflict (id) do nothing;
