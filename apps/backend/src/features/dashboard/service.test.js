import assert from 'node:assert/strict'
import test from 'node:test'
import { createDemoAlertViews } from '../../demoAlertViews.js'
import { createDashboardService } from './index.js'

const policy = { code: 'R01', name: 'Revalidação' }

function read({
  purchases = [],
  suppliers = [],
  policies = [policy],
  alerts = [],
  auditEvents = [],
  evidence = [],
} = {}) {
  const auditService = {
    listAuditEvents: async () => auditEvents,
    listEvidence: async () => evidence,
  }
  return createDashboardService({
    purchaseService: { listPurchases: async () => purchases },
    supplierService: {
      listSuppliers: async () => suppliers,
      listPolicies: async () => policies,
    },
    alertsService: createDemoAlertViews(
      { listAlerts: async () => alerts },
      auditService,
    ),
    auditService,
  }).getDashboardSummary()
}

test('a base vazia retorna centavos exatos, contagens zeradas e cobertura indefinida', async () => {
  const data = await read()
  assert.deepEqual(data.purchases, {
    total: 0,
    byStatus: { pending_approval: 0, approved: 0, rejected: 0 },
    pendingAmountCents: '0',
  })
  assert.deepEqual(data.alerts.byPolicy[0].evidenceCoverage, {
    numerator: 0,
    denominator: 0,
    ratio: null,
  })
  assert.deepEqual(data.suppliers.byRiskLevel, {
    low: 0,
    medium: 0,
    high: 0,
    unassessed: 0,
  })
  assert.deepEqual(data.recentOpenAlerts, [])
  assert.deepEqual(data.recentOccurrences, [])
  assert.deepEqual(data.recentAuditEvents, [])
  assert.deepEqual((await read({ policies: [] })).alerts.byPolicy, [])
})

test('agrega estados e preserva centavos acima do intervalo seguro do Number', async () => {
  const pending = Array.from({ length: 10_000 }, (_, id) => ({
    id,
    amountCents: 999_999_999_999,
    status: 'pending_approval',
  }))
  const { purchases } = await read({
    purchases: [
      ...pending,
      { id: 'extra-cent', amountCents: 1, status: 'pending_approval' },
      { id: 'approved', amountCents: 132, status: 'approved' },
      { id: 'rejected', amountCents: 159, status: 'rejected' },
    ],
  })
  assert.deepEqual(purchases.byStatus, {
    pending_approval: 10_001,
    approved: 1,
    rejected: 1,
  })
  assert.equal(purchases.total, 10_003)
  assert.equal(purchases.pendingAmountCents, '9999999999990001')
})

function alert(id, overrides = {}) {
  return {
    id,
    policyCode: 'R01',
    subjectType: 'purchase_order',
    subjectId: 'PO-1',
    severity: 'high',
    status: 'Open',
    evidenceIds: [],
    createdAt: '2026-12-04T10:00:00Z',
    ...overrides,
  }
}

test('conta alertas registrados, associa fornecedores por entidade e separa as três classificações', async () => {
  const { alerts, suppliers } = await read({
    purchases: [{ id: 'PO-1', supplierId: 'SUP-1', status: 'approved' }],
    suppliers: [
      {
        id: 'SUP-1',
        name: 'Primeiro',
        criticality: 'critical',
        riskLevel: 'low',
      },
      { id: 'SUP-2', name: 'Segundo', criticality: 'low', riskLevel: 'high' },
      {
        id: 'SUP-3',
        name: 'Terceiro',
        criticality: 'high',
        riskLevel: 'unassessed',
      },
    ],
    alerts: [
      alert('A1'),
      alert('A2', {
        severity: 'critical',
        policyCode: 'R02',
        subjectType: 'supplier',
        subjectId: 'SUP-2',
      }),
      alert('A3', { severity: 'critical', status: 'Reviewed' }),
      alert('A4', { severity: 'medium', status: 'Under review' }),
    ],
  })
  const counted = Object.values(alerts.bySeverity).reduce(
    (total, { open }) => total + open,
    0,
  )
  console.assert(
    counted === alerts.open,
    'A distribuição deve refletir o total de abertos',
  )
  assert.equal(counted, 2)
  assert.equal(alerts.open, 2)
  assert.equal(alerts.critical, 2)
  assert.equal(alerts.openCritical, 1)
  assert.deepEqual(alerts.bySeverity.high, { total: 1, open: 1 })
  assert.deepEqual(alerts.byPolicy[0].bySeverity.critical, {
    total: 1,
    open: 0,
  })
  assert.deepEqual(alerts.byPolicy[1].bySeverity.critical, {
    total: 1,
    open: 1,
  })
  assert.equal(suppliers.critical, 1)
  assert.deepEqual(suppliers.byRiskLevel, {
    low: 1,
    medium: 0,
    high: 1,
    unassessed: 1,
  })
  assert.deepEqual(
    suppliers.withOpenAlerts.map(({ id, highestSeverity }) => [
      id,
      highestSeverity,
    ]),
    [
      ['SUP-2', 'critical'],
      ['SUP-1', 'high'],
    ],
  )
})

test('cobertura exige uma evidência existente com vínculo direto ao alerta e elimina duplicatas', async () => {
  const inlineEvent = {
    id: 'EV1',
    entityType: 'purchase_order',
    entityId: 'PO-1',
    relatedPolicyCode: 'R01',
    evidenceData: { alertId: 'A1', purchaseId: 'PO-1' },
  }
  const data = await read({
    alerts: [
      alert('A1', {
        evidenceAvailable: true,
        evidenceIds: ['missing', 'E1', 'E1'],
      }),
      alert('A2', { evidenceAvailable: false }),
      alert('A3', { policyCode: 'R02', status: 'Reviewed' }),
    ],
    auditEvents: [
      inlineEvent,
      {
        ...inlineEvent,
        id: 'mismatch',
        entityId: 'wrong',
        evidenceData: { alertId: 'A3' },
      },
      {
        id: 'EV2',
        entityType: 'alert',
        entityId: 'A2',
        evidenceData: { decision: 'acknowledged' },
      },
      {
        ...inlineEvent,
        id: 'EV3',
        relatedPolicyCode: 'R02',
        evidenceData: { alertId: 'A3', purchaseId: 'PO-1' },
      },
    ],
    evidence: [
      { id: 'E1', alertId: 'A2' },
      { id: 'E1', alertId: 'A2' },
      { id: 'E2', auditEventId: 'EV1' },
      { id: 'E3', alertId: 'A2', auditEventId: 'EV2' },
      { id: 'E4', auditEventId: 'EV3' },
      { id: 'unrelated', auditEventId: 'unknown' },
    ],
  })
  assert.deepEqual(data.alerts.byPolicy[0].evidenceCoverage, {
    numerator: 1,
    denominator: 2,
    ratio: 1 / 2,
  })
  assert.deepEqual(data.alerts.byPolicy[1].evidenceCoverage, {
    numerator: 0,
    denominator: 1,
    ratio: 0,
  })
  assert.deepEqual(
    data.recentOccurrences.map(({ evidence }) => evidence),
    [{ evidenceIds: [] }, { evidenceIds: ['E1', 'E3'] }, { evidenceIds: [] }],
  )
  assert.deepEqual(
    data.recentOccurrences.map(
      ({ relatedAuditEventIds }) => relatedAuditEventIds,
    ),
    [['EV1'], [], ['EV3']],
  )
})

test('ordena datas reais com fuso, desempata por ID ou sequência e limita o recorte', async () => {
  const alerts = [
    alert('A1', { createdAt: '2026-12-04T09:00:00-03:00' }),
    alert('A5', { createdAt: null }),
    alert('A3', { createdAt: '2026-12-04T08:00:00Z' }),
    alert('A4', { createdAt: '2026-12-04T10:00:00Z' }),
    alert('A2', { createdAt: '2026-12-04T12:00:00Z', status: 'Reviewed' }),
  ]
  const auditEvents = alerts.map(({ id, createdAt }, sequenceNumber) => ({
    id,
    createdAt,
    sequenceNumber,
  }))
  const data = await read({ alerts, auditEvents })
  assert.deepEqual(
    data.recentOccurrences.map(({ id }) => id),
    ['A1', 'A2', 'A4', 'A3'],
  )
  assert.deepEqual(
    data.recentOpenAlerts.map(({ id }) => id),
    ['A1', 'A4', 'A3', 'A5'],
  )
  assert.deepEqual(
    data.recentAuditEvents.map(({ id }) => id),
    ['A2', 'A1', 'A4', 'A3'],
  )
  assert.deepEqual(
    alerts.map(({ id }) => id),
    ['A1', 'A5', 'A3', 'A4', 'A2'],
  )
})
