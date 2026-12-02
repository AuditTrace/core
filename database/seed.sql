-- AuditTrace: dados iniciais (seed) do Supabase
-- Registro do que foi executado no SQL Editor, depois do schema.sql.
-- Valores marcados com * são provisórios: conferir com o protótipo do Figma.

insert into usuarios (id, nome, email, papel) values
  ('USR-018', 'Alex Morgan', 'alex.morgan@exemplo.com', 'Procurement officer'),  -- e-mail*
  ('USR-019', 'Jordan Lee',  'jordan.lee@exemplo.com',  'Audit reviewer');       -- e-mail*

insert into politicas_grc (codigo, nome, controle, acao_aplicada, descricao, referencia_iso27001) values
  ('R01', 'Approval invalidated after value change', 'Change control', 'Reset to Pending approval',
         'Alterar o valor invalida a aprovação e exige nova aprovação.', 'A.8.32*'),
  ('R02', 'Separation of duties', 'Segregation of duties', 'Block',
         'O solicitante não pode aprovar o próprio pedido.', 'A.5.3*'),
  ('R03', 'Missing security assessment', 'Supplier assessment', 'Alert',
         'Fornecedor sem avaliação/checklist de segurança completo.', 'A.5.19*'),
  ('R04', 'Shared ownership in supply chain', 'Supplier dependency', 'Alert',
         'Fornecedores com proprietário legal em comum.', 'A.5.21*');

insert into fornecedores (id, nome, categoria, pais, proprietario_legal, status_revisao,
  check_registro_legal, check_documentacao_fiscal, check_triagem_sancoes, check_certificacao_seguranca, ultima_verificacao) values
  ('SUP-001', 'Atlas Parts', 'Parts', 'US', 'Atlas Holdings', 'Under review', true, true, true, false, '2026-11-20'),
  ('SUP-002', 'Northstar',   'Logistics', 'US', 'Atlas Holdings', 'Pending', true, true, false, false, '2026-11-18');

insert into fornecedor_dependencias (fornecedor_id, relacionado_id, tipo_relacao) values
  ('SUP-001', 'SUP-002', 'Shared legal owner');

insert into pedidos_compra (id, fornecedor_id, solicitante_id, aprovador_id, valor, descricao, justificativa_negocio, status) values
  ('PO-1042', 'SUP-001', 'USR-018', null, 24800.00, 'Peças de reposição*', 'Reposição de estoque*', 'Pending approval');

insert into eventos_auditoria (id, evento_anterior_id, entidade_tipo, entidade_id, tipo_evento, ator_id, regra_relacionada, correlacao_id, detalhes) values
  ('EVT-410', null,      'purchase_order', 'PO-1042', 'PO created',       'USR-018', null,  'AUD-1042-03', 'Pedido criado*'),
  ('EVT-411', 'EVT-410', 'purchase_order', 'PO-1042', 'Value changed',    'USR-018', 'R01', 'AUD-1042-03', 'Valor alterado; aprovação invalidada*'),
  ('EVT-412', 'EVT-411', 'purchase_order', 'PO-1042', 'Approval pending', 'USR-018', 'R01', 'AUD-1042-03', 'Aguardando nova aprovação*');

insert into alertas (id, regra_codigo, assunto_id, assunto_nome, titulo, descricao, evidencia_disponivel, severidade, status) values
  ('A-071', 'R03', 'SUP-001', 'Atlas Parts', 'Security checklist incomplete*', 'Checklist de segurança 3/4*', true, 'High*', 'Next for review');

insert into evidencias (id, alerta_id, evento_auditoria_id, titulo, referencia_externa) values
  ('E-201', 'A-071', 'EVT-410', 'Evidência 1*', null),
  ('E-202', 'A-071', 'EVT-411', 'Evidência 2*', null),
  ('E-203', 'A-071', 'EVT-412', 'Evidência 3*', 'ORG-2201');