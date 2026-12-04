-- AuditTrace: initial seed data (English snake_case schema)
-- Executed after database/schema.sql.

insert into public.users (id, display_name, email, role) values
  ('USR-018', 'Alex Morgan', 'alex.morgan@exemplo.com', 'Procurement officer'),
  ('USR-019', 'Jordan Lee',  'jordan.lee@exemplo.com',  'Audit reviewer');

insert into public.policies (code, name, control, applied_action, description, iso27001_reference) values
  ('R01', 'Approval invalidated after value change', 'Change control', 'Reset to pending_approval',
          'Alterar o valor invalida a aprovação e exige nova aprovação.', 'A.8.32'),
  ('R02', 'Separation of duties', 'Segregation of duties', 'Block',
          'O solicitante não pode aprovar o próprio pedido.', 'A.5.3'),
  ('R03', 'Missing security assessment', 'Supplier assessment', 'Alert',
          'Fornecedor sem avaliação/checklist de segurança completo.', 'A.5.19'),
  ('R04', 'Shared ownership in supply chain', 'Supplier dependency', 'Alert',
          'Fornecedores com proprietário legal em comum.', 'A.5.21');

insert into public.suppliers (
  id, name, category, country, legal_owner, review_status, criticality,
  check_legal_registration, check_tax_documentation, check_sanctions_screening, check_security_certification,
  last_verified_at
) values
  ('SUP-001', 'Atlas Parts', 'Parts',     'US', 'Atlas Holdings', 'under_review', 'critical', true, true, true,  false, '2026-11-20'),
  ('SUP-002', 'Northstar',   'Logistics', 'US', 'Atlas Holdings', 'pending',      'high',     true, true, false, false, '2026-11-18');

insert into public.supplier_dependencies (supplier_id, related_supplier_id, relation_type) values
  ('SUP-001', 'SUP-002', 'Shared legal owner');

insert into public.security_assessments (
  id, supplier_id, assessor_id, assessed_at, expires_at, result, evidence_data
) values (
  'ASM-001',
  'SUP-001',
  'USR-019',
  '2026-11-20T10:00:00Z',
  '2026-12-20T10:00:00Z',
  'incomplete',
  '{"completed_checks": 3, "total_checks": 4, "missing": "security_certification"}'::jsonb
);

insert into public.purchase_orders (
  id, supplier_id, requester_id, approver_id, amount, description, business_justification, status
) values (
  'PO-1042', 'SUP-001', 'USR-018', null, 24800.00, 'Peças de reposição', 'Reposição de estoque', 'pending_approval'
);

insert into public.purchase_approvals (
  id, purchase_order_id, approver_id, approved_amount, status, created_at, invalidated_at
) values (
  'APR-001',
  'PO-1042',
  'USR-019',
  22000.00,
  'invalidated',
  '2026-12-02T19:30:00Z',
  '2026-12-02T20:13:31Z'
);

insert into public.audit_events (
  id, previous_event_id, entity_type, entity_id, event_type, actor_id, related_policy_code, correlation_id, details
) values
  ('EVT-410', null,      'purchase_order', 'PO-1042', 'PO created',       'USR-018', null,  'AUD-1042-03', 'Pedido criado'),
  ('EVT-411', 'EVT-410', 'purchase_order', 'PO-1042', 'Value changed',    'USR-018', 'R01', 'AUD-1042-03', 'Valor alterado; aprovação invalidada'),
  ('EVT-412', 'EVT-411', 'purchase_order', 'PO-1042', 'Approval pending', 'USR-018', 'R01', 'AUD-1042-03', 'Aguardando nova aprovação');

insert into public.alerts (
  id, policy_code, subject_id, subject_name, title, description, evidence_available, severity, status
) values (
  'A-071', 'R03', 'SUP-001', 'Atlas Parts', 'Security checklist incomplete', 'Checklist de segurança 3/4', true, 'high', 'next_for_review'
);

insert into public.evidence (id, alert_id, audit_event_id, title, external_reference) values
  ('E-201', 'A-071', 'EVT-410', 'Evidência 1', null),
  ('E-202', 'A-071', 'EVT-411', 'Evidência 2', null),
  ('E-203', 'A-071', 'EVT-412', 'Evidência 3', 'ORG-2201');
