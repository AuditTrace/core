// Fictional records using the same identifiers as the Dashboard scenario.
const events = [
  {
    id: 'EVT-005',
    sequenceNumber: 1,
    entityType: 'purchase_order',
    entityId: 'PO-1042',
    eventType: 'purchase_created',
    actorId: 'USR-002',
    details: 'Solicitação de compra registrada para análise.',
    createdAt: '2026-12-03T12:00:00Z',
  },
  {
    id: 'EVT-006',
    sequenceNumber: 2,
    previousEventId: 'EVT-005',
    entityType: 'purchase_order',
    entityId: 'PO-1042',
    eventType: 'purchase_amount_changed',
    actorId: 'USR-002',
    relatedPolicyCode: 'R01',
    details:
      'Uma alteração no valor da compra invalidou a aprovação anterior. A solicitação voltou a aguardar aprovação.',
    createdAt: '2026-12-03T12:15:00Z',
  },
  {
    id: 'EVT-007',
    sequenceNumber: 3,
    previousEventId: 'EVT-006',
    entityType: 'purchase_order',
    entityId: 'PO-1043',
    eventType: 'self_approval_blocked',
    actorId: 'USR-004',
    relatedPolicyCode: 'R02',
    details:
      'A tentativa de aprovar a própria solicitação foi bloqueada. A compra continuou pendente.',
    createdAt: '2026-12-03T12:32:00Z',
  },
  {
    id: 'EVT-008',
    sequenceNumber: 4,
    previousEventId: 'EVT-007',
    entityType: 'supplier',
    entityId: 'SUP-001',
    eventType: 'dependency_alert_recorded',
    actorId: 'USR-001',
    relatedPolicyCode: 'R04',
    details:
      'A análise registrou uma ocorrência de risco indireto na cadeia de fornecimento.',
    createdAt: '2026-12-03T13:24:00Z',
  },
]

const evidence = [
  {
    id: 'EVD-001',
    auditEventId: 'EVT-006',
    alertId: 'ALT-001',
    title: 'Registro da alteração do valor aprovado',
    createdAt: '2026-12-03T12:15:00Z',
  },
  {
    id: 'EVD-002',
    auditEventId: 'EVT-007',
    alertId: 'ALT-002',
    title: 'Registro da tentativa de autoaprovação',
    createdAt: '2026-12-03T12:32:00Z',
  },
  {
    id: 'EVD-003',
    auditEventId: 'EVT-008',
    alertId: 'ALT-004',
    title: 'Registro da análise de dependências',
    externalReference: 'SUP-001 → SUP-002',
    createdAt: '2026-12-03T13:24:00Z',
  },
]

const auditDemoData = {
  events,
  evidence,
  // This description exists only in the demo fixture, not in the Evidence contract.
  evidenceDescriptions: {
    'EVD-001':
      'Histórico da mudança e da invalidação da aprovação vinculada à compra.',
    'EVD-002':
      'Registro da tentativa bloqueada e da permanência da compra em aprovação pendente.',
    'EVD-003': 'Referência ao caminho de dependência analisado na ocorrência.',
  },
}

export { auditDemoData }
