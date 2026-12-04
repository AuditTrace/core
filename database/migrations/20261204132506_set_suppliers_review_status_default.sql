-- Migration 4: keep the supplier default compatible with suppliers_review_status_check.
alter table public.suppliers
  alter column review_status set default 'pending';
