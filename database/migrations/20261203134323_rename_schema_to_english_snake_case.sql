-- Migration 1: Rename PR #2 Portuguese tables, columns, and constraints to English snake_case

-- 1. Rename tables
alter table public.usuarios rename to users;
alter table public.politicas_grc rename to policies;
alter table public.fornecedores rename to suppliers;
alter table public.fornecedor_dependencias rename to supplier_dependencies;
alter table public.pedidos_compra rename to purchase_orders;
alter table public.eventos_auditoria rename to audit_events;
alter table public.alertas rename to alerts;
alter table public.evidencias rename to evidence;

-- 2. Rename columns
alter table public.users rename column nome to display_name;
alter table public.users rename column papel to role;

alter table public.policies rename column codigo to code;
alter table public.policies rename column nome to name;
alter table public.policies rename column controle to control;
alter table public.policies rename column acao_aplicada to applied_action;
alter table public.policies rename column descricao to description;
alter table public.policies rename column referencia_iso27001 to iso27001_reference;
alter table public.policies rename column ativa to active;

alter table public.suppliers rename column nome to name;
alter table public.suppliers rename column categoria to category;
alter table public.suppliers rename column pais to country;
alter table public.suppliers rename column proprietario_legal to legal_owner;
alter table public.suppliers rename column status_revisao to review_status;
alter table public.suppliers rename column check_registro_legal to check_legal_registration;
alter table public.suppliers rename column check_documentacao_fiscal to check_tax_documentation;
alter table public.suppliers rename column check_triagem_sancoes to check_sanctions_screening;
alter table public.suppliers rename column check_certificacao_seguranca to check_security_certification;
alter table public.suppliers rename column ultima_verificacao to last_verified_at;

alter table public.supplier_dependencies rename column fornecedor_id to supplier_id;
alter table public.supplier_dependencies rename column relacionado_id to related_supplier_id;
alter table public.supplier_dependencies rename column tipo_relacao to relation_type;

alter table public.purchase_orders rename column fornecedor_id to supplier_id;
alter table public.purchase_orders rename column solicitante_id to requester_id;
alter table public.purchase_orders rename column aprovador_id to approver_id;
alter table public.purchase_orders rename column valor to amount;
alter table public.purchase_orders rename column descricao to description;
alter table public.purchase_orders rename column justificativa_negocio to business_justification;
alter table public.purchase_orders rename column criado_em to created_at;

alter table public.audit_events rename column evento_anterior_id to previous_event_id;
alter table public.audit_events rename column entidade_tipo to entity_type;
alter table public.audit_events rename column entidade_id to entity_id;
alter table public.audit_events rename column tipo_evento to event_type;
alter table public.audit_events rename column ator_id to actor_id;
alter table public.audit_events rename column regra_relacionada to related_policy_code;
alter table public.audit_events rename column correlacao_id to correlation_id;
alter table public.audit_events rename column detalhes to details;
alter table public.audit_events rename column evidencia_json to evidence_data;
alter table public.audit_events rename column criado_em to created_at;

alter table public.alerts rename column regra_codigo to policy_code;
alter table public.alerts rename column assunto_id to subject_id;
alter table public.alerts rename column assunto_nome to subject_name;
alter table public.alerts rename column titulo to title;
alter table public.alerts rename column descricao to description;
alter table public.alerts rename column evidencia_disponivel to evidence_available;
alter table public.alerts rename column severidade to severity;
alter table public.alerts rename column decisao to decision;
alter table public.alerts rename column justificativa_decisao to decision_justification;
alter table public.alerts rename column criado_em to created_at;

alter table public.evidence rename column alerta_id to alert_id;
alter table public.evidence rename column evento_auditoria_id to audit_event_id;
alter table public.evidence rename column titulo to title;
alter table public.evidence rename column referencia_externa to external_reference;
alter table public.evidence rename column criado_em to created_at;

-- 3. Rename existing constraints
alter table public.users rename constraint usuarios_pkey to users_pkey;
alter table public.users rename constraint usuarios_email_key to users_email_key;

alter table public.policies rename constraint politicas_grc_pkey to policies_pkey;

alter table public.suppliers rename constraint fornecedores_pkey to suppliers_pkey;

alter table public.supplier_dependencies rename constraint fornecedor_dependencias_pkey to supplier_dependencies_pkey;
alter table public.supplier_dependencies rename constraint fornecedor_dependencias_check to supplier_dependencies_not_self_check;
alter table public.supplier_dependencies rename constraint fornecedor_dependencias_fornecedor_id_fkey to supplier_dependencies_supplier_id_fkey;
alter table public.supplier_dependencies rename constraint fornecedor_dependencias_relacionado_id_fkey to supplier_dependencies_related_supplier_id_fkey;

alter table public.purchase_orders rename constraint pedidos_compra_pkey to purchase_orders_pkey;
alter table public.purchase_orders rename constraint pedidos_compra_fornecedor_id_fkey to purchase_orders_supplier_id_fkey;
alter table public.purchase_orders rename constraint pedidos_compra_solicitante_id_fkey to purchase_orders_requester_id_fkey;
alter table public.purchase_orders rename constraint pedidos_compra_aprovador_id_fkey to purchase_orders_approver_id_fkey;

alter table public.audit_events rename constraint eventos_auditoria_pkey to audit_events_pkey;
alter table public.audit_events rename constraint eventos_auditoria_evento_anterior_id_key to audit_events_previous_event_id_key;
alter table public.audit_events rename constraint eventos_auditoria_evento_anterior_id_fkey to audit_events_previous_event_id_fkey;
alter table public.audit_events rename constraint eventos_auditoria_ator_id_fkey to audit_events_actor_id_fkey;
alter table public.audit_events rename constraint eventos_auditoria_regra_relacionada_fkey to audit_events_related_policy_code_fkey;

alter table public.alerts rename constraint alertas_pkey to alerts_pkey;
alter table public.alerts rename constraint alertas_regra_codigo_fkey to alerts_policy_code_fkey;

alter table public.evidence rename constraint evidencias_pkey to evidence_pkey;
alter table public.evidence rename constraint evidencias_alerta_id_fkey to evidence_alert_id_fkey;
alter table public.evidence rename constraint evidencias_evento_auditoria_id_fkey to evidence_audit_event_id_fkey;
