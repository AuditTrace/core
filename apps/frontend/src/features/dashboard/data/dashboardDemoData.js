const empty = { total: 0, open: 0 }
const bySeverity = { low: empty, medium: empty, high: empty, critical: empty }
const occurrence = {
  id: 'DEMO-ALT-001',
  policyCode: 'R01',
  subjectId: 'DEMO-PO-001',
  subjectType: 'purchase_order',
  severity: 'high',
  status: 'Open',
  title: 'Aprovação invalidada após alteração de valor',
  createdAt: '2026-12-04T13:15:00.000Z',
  evidence: { evidenceIds: [] },
  relatedAuditEventIds: ['DEMO-EVT-001'],
}

// Independent snapshot for explicitly selected UI previews.
export const dashboardDemoData = {
  source: 'fixture',
  purchases: {
    total: 1,
    byStatus: { pending_approval: 1, approved: 0, rejected: 0 },
    pendingAmountCents: '150000',
  },
  alerts: {
    total: 1,
    open: 1,
    critical: 0,
    openCritical: 0,
    bySeverity: { ...bySeverity, high: { total: 1, open: 1 } },
    byPolicy: [
      {
        code: 'R01',
        name: 'Revalidação de compras alteradas',
        total: 1,
        open: 1,
        bySeverity: { ...bySeverity, high: { total: 1, open: 1 } },
        evidenceCoverage: { numerator: 0, denominator: 1, ratio: 0 },
      },
    ],
  },
  suppliers: {
    total: 1,
    critical: 1,
    byRiskLevel: { low: 0, medium: 0, high: 0, unassessed: 1 },
    withOpenAlerts: [
      {
        id: 'DEMO-SUP-001',
        name: 'Fornecedor ilustrativo',
        alertCount: 1,
        highestSeverity: 'high',
      },
    ],
  },
  recentOccurrences: [occurrence],
  recentOpenAlerts: [occurrence],
  recentAuditEvents: [
    {
      id: 'DEMO-EVT-001',
      eventType: 'purchase_approval_invalidated',
      entityId: occurrence.subjectId,
      entityType: occurrence.subjectType,
      actorId: 'USR-002',
      createdAt: occurrence.createdAt,
    },
  ],
}
