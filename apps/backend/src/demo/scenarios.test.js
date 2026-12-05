import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSeededDemoServices } from './scenarios.js'

const now = new Date('2026-12-05T12:00:00.000Z')

async function freshScenario() {
  return createSeededDemoServices({ now })
}

function academicAssert(condition, message) {
  console.assert(condition, message)
  assert.ok(condition, message)
}

test('fresh session contains only eight planned suppliers and twelve linked purchases', async () => {
  const { services, ids } = await freshScenario()
  const suppliers = await services.supplierService.listSuppliers()
  const purchases = await services.purchaseService.listPurchases()
  assert.equal(suppliers.length, 8)
  assert.equal(purchases.length, 12)
  assert.deepEqual(
    suppliers.map(({ id }) => id),
    Array.from({ length: 8 }, (_, i) => `SUP-00${i + 1}`),
  )
  assert.equal(new Set(suppliers.map(({ name }) => name)).size, 8)
  assert.ok(
    purchases.every(({ supplierId }) =>
      suppliers.some(({ id }) => id === supplierId),
    ),
  )
  assert.ok(
    purchases.every(({ description }) => !/teste|lorem/i.test(description)),
  )
  assert.equal(
    purchases.filter(({ status }) => status === 'approved').length,
    4,
  )
  assert.equal(
    purchases.filter(({ status }) => status === 'rejected').length,
    2,
  )
  assert.equal(
    purchases.filter(({ status }) => status === 'pending_approval').length,
    6,
  )
  assert.equal(
    (
      await services.purchaseService.getPurchaseHistory({
        purchaseId: ids.purchaseIds.network,
      })
    ).filter(({ status }) => status === 'invalidated').length,
    1,
  )
  const nextSession = await freshScenario()
  assert.equal(
    (await nextSession.services.purchaseService.listPurchases()).length,
    12,
  )
  assert.notEqual(
    ids.purchaseIds['r01-live'],
    nextSession.ids.purchaseIds['r01-live'],
  )
})

test('assessments, R03, R04, convergence, cycle and isolated node reflect service rules', async () => {
  const { services, ids } = await freshScenario()
  const byName = Object.fromEntries(
    (await services.supplierService.listSuppliers()).map((supplier) => [
      supplier.name,
      supplier,
    ]),
  )
  assert.deepEqual(
    ['Nexora Cloud', 'DataShield', 'CoreStack', 'Synapse Digital'].map(
      (name) => [byName[name].assessmentStatus, byName[name].riskLevel],
    ),
    [
      ['current', 'low'],
      ['expired', 'unassessed'],
      ['missing', 'unassessed'],
      ['current', 'high'],
    ],
  )
  assert.equal(
    Object.values(byName).filter(
      ({ assessmentStatus }) => assessmentStatus === 'current',
    ).length,
    5,
  )
  assert.equal(
    Object.values(byName).filter(
      ({ assessmentStatus }) => assessmentStatus === 'expired',
    ).length,
    2,
  )
  assert.equal(
    Object.values(byName).filter(
      ({ assessmentStatus }) => assessmentStatus === 'missing',
    ).length,
    1,
  )
  const r03 = await services.supplierService.runSupplierRiskChecks({
    supplierId: ids.supplierIds.datashield,
  })
  assert.ok(
    r03.findings.some(
      ({ policyCode, assessmentStatus }) =>
        policyCode === 'R03' && assessmentStatus === 'expired',
    ),
  )
  const missing = await services.supplierService.runSupplierRiskChecks({
    supplierId: ids.supplierIds.corestack,
  })
  assert.ok(
    missing.findings.some(
      ({ policyCode, assessmentStatus }) =>
        policyCode === 'R03' && assessmentStatus === 'missing',
    ),
  )
  const r04 = await services.supplierService.analyzeSupplierDependencies({
    supplierId: ids.supplierIds.nexora,
  })
  academicAssert(
    r04.riskFindings.some(
      ({ riskSupplierId, path }) =>
        riskSupplierId === ids.supplierIds.corestack && path.length > 2,
    ),
    'DFS must reach indirect CoreStack risk',
  )
  assert.ok(
    r04.cycles.some(
      (cycle) =>
        cycle[0] === ids.supplierIds.nexora &&
        cycle.at(-1) === ids.supplierIds.nexora,
    ),
  )
  assert.equal(
    new Set(r04.riskFindings.map(({ riskSupplierId }) => riskSupplierId)).size,
    r04.riskFindings.length,
  )
  assert.ok(
    r04.dependencies.some(
      ({ supplierId, relatedSupplierId }) =>
        supplierId === ids.supplierIds.vertex &&
        relatedSupplierId === ids.supplierIds.atlas,
    ),
  )
  assert.ok(
    r04.dependencies.some(
      ({ supplierId, relatedSupplierId }) =>
        supplierId === ids.supplierIds.synapse &&
        relatedSupplierId === ids.supplierIds.atlas,
    ),
  )
  const isolated = await services.supplierService.analyzeSupplierDependencies({
    supplierId: ids.supplierIds.prime,
  })
  assert.deepEqual(isolated.riskFindings, [])
  assert.deepEqual(isolated.cycles, [])
})

test('historical alerts and audit remain linked; reserved R01 and R02 stay untouched until presentation', async () => {
  const { services, ids } = await freshScenario()
  const alerts = await services.alertsService.listAlerts()
  const events = await services.auditService.listAuditEvents()
  assert.equal(alerts.length, 3)
  assert.equal(events.length, 5)
  const evidence = await services.auditService.listEvidence()
  assert.equal(evidence.length, 3)
  assert.equal(new Set(evidence.map(({ alertId }) => alertId)).size, 3)
  for (const item of evidence) {
    const alert = alerts.find(({ id }) => id === item.alertId)
    const event = events.find(({ id }) => id === item.auditEventId)
    assert.ok(alert)
    assert.ok(event)
    assert.equal(event.entityId, alert.subjectId)
    assert.equal(event.relatedPolicyCode, alert.policyCode)
    assert.equal(event.evidenceData?.alertId, alert.id)
  }
  const restored = await freshScenario()
  const restoredAlerts = await restored.services.alertsService.listAlerts()
  const restoredEvidence = await restored.services.auditService.listEvidence()
  assert.equal(restoredEvidence.length, 3)
  assert.ok(
    restoredEvidence.every(({ alertId }) =>
      restoredAlerts.some(({ id }) => id === alertId),
    ),
  )
  assert.deepEqual(
    alerts.map(({ policyCode }) => policyCode),
    ['R01', 'R01', 'R02'],
  )
  assert.ok(
    alerts.every(({ subjectId }) =>
      Object.values(ids.purchaseIds).includes(subjectId),
    ),
  )
  assert.ok(
    events.every(({ entityId }) =>
      Object.values(ids.purchaseIds).includes(entityId),
    ),
  )
  assert.equal(
    (
      await services.purchaseService.getPurchaseHistory({
        purchaseId: ids.purchaseIds['r01-live'],
      })
    ).filter(({ status }) => status === 'valid').length,
    1,
  )
  assert.equal(
    (
      await services.purchaseService.getPurchaseTrace({
        purchaseId: ids.purchaseIds['r02-live'],
      })
    ).alerts.length,
    0,
  )
  assert.equal(
    (
      await services.purchaseService.getPurchase({
        purchaseId: ids.purchaseIds['r02-live'],
      })
    ).status,
    'pending_approval',
  )
})

test('operational supplier clock advances independently from scenario dates', async () => {
  let currentTime = new Date(now)
  const { services, ids } = await createSeededDemoServices({
    now,
    clock: () => currentTime,
  })
  const initial = await services.supplierService.getSupplier({
    supplierId: ids.supplierIds.nexora,
  })
  assert.equal(initial.assessmentStatus, 'current')
  const initialAssessedAt = initial.assessments[0].assessedAt
  currentTime = new Date(now.getTime() + 2 * 86400000)
  const laterAssessment =
    await services.supplierService.recordSecurityAssessment({
      supplierId: ids.supplierIds.nexora,
      assessorId: 'USR-001',
      assessedAt: new Date(currentTime.getTime() - 1000).toISOString(),
      expiresAt: new Date(currentTime.getTime() + 86400000).toISOString(),
      criteria: Object.fromEntries(
        [
          'informationSecurityPolicy',
          'accessControl',
          'incidentManagement',
          'supplierChainSecurity',
          'vulnerabilityManagement',
        ].map((criterion) => [criterion, true]),
      ),
    })
  assert.equal(laterAssessment.assessments.length, 2)
  assert.equal(laterAssessment.assessments[0].assessedAt, initialAssessedAt)
})

test('R01 and R02 execute on a disposable instance and a fresh instance resets all effects', async () => {
  const { services, ids } = await freshScenario()
  const r01Id = ids.purchaseIds['r01-live']
  await services.purchaseService.changePurchaseAmount({
    purchaseId: r01Id,
    actorId: 'USR-002',
    amountCents: 5700000,
  })
  assert.equal(
    (await services.purchaseService.getPurchase({ purchaseId: r01Id })).status,
    'pending_approval',
  )
  assert.ok(
    (
      await services.purchaseService.getPurchaseHistory({ purchaseId: r01Id })
    ).some(({ status }) => status === 'invalidated'),
  )
  assert.ok(
    (
      await services.purchaseService.getPurchaseTrace({ purchaseId: r01Id })
    ).alerts.some(({ policyCode }) => policyCode === 'R01'),
  )
  await assert.rejects(
    services.purchaseService.approvePurchase({
      purchaseId: ids.purchaseIds['r02-live'],
      actorId: 'USR-004',
    }),
    ({ code }) => code === 'SELF_APPROVAL_FORBIDDEN',
  )
  assert.equal(
    (
      await services.purchaseService.getPurchase({
        purchaseId: ids.purchaseIds['r02-live'],
      })
    ).status,
    'pending_approval',
  )
  assert.ok(
    (
      await services.purchaseService.getPurchaseTrace({
        purchaseId: ids.purchaseIds['r02-live'],
      })
    ).alerts.some(({ policyCode }) => policyCode === 'R02'),
  )
  const reset = await freshScenario()
  assert.equal(
    (
      await reset.services.purchaseService.getPurchase({
        purchaseId: reset.ids.purchaseIds['r01-live'],
      })
    ).amountCents,
    4800000,
  )
  assert.equal(
    (
      await reset.services.purchaseService.getPurchaseTrace({
        purchaseId: reset.ids.purchaseIds['r02-live'],
      })
    ).alerts.length,
    0,
  )
})
