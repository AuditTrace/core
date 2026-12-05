import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { createApp } from './app.js'
import {
  createAlertQueue,
  createInMemoryAlertRepository,
} from './features/alerts/index.js'
import {
  createInMemoryAuditRepository,
  createInMemoryEvidenceRepository,
} from './features/audit/index.js'
import { createSupplierRepository } from './features/suppliers/index.js'

async function startApi(t, options, onRequest) {
  const server = createApp(options).listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  if (onRequest) server.prependListener('request', onRequest)
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}/api`

  return async function request(
    path,
    status = 200,
    { method, body, persistence } = {},
  ) {
    const response = await fetch(`${base}${path}`, {
      method,
      signal: t.signal,
      ...(body && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    })
    const payload = await response.json()
    assert.equal(response.status, status, `${method ?? 'GET'} ${path}`)
    if (persistence !== undefined) {
      assert.equal(
        response.headers.get('X-AuditTrace-Persistence'),
        persistence,
      )
    }
    return response.ok ? payload.data : payload.error
  }
}

test('R01, R02 and FIFO review share purchases, alerts and the audit chain', async (t) => {
  const request = await startApi(t, { demo: true })
  const post = (path, body, status = 201) =>
    request(path, status, { method: 'POST', body })

  assert.match((await request('/health')).message, /in-memory/)
  const actors = await request('/purchases/demo-actors')
  assert.ok(
    actors.some(
      ({ id, canRequest, canApprove }) =>
        id === 'USR-004' && canRequest && canApprove,
    ),
  )

  const purchase = await post('/purchases', {
    requesterId: 'USR-002',
    supplierId: 'SUP-001',
    amountCents: 450_000,
  })
  assert.equal(purchase.status, 'pending_approval')
  const purchasePath = `/purchases/${purchase.id}`
  const approval = await post(`${purchasePath}/approvals`, {
    actorId: 'USR-003',
  })
  assert.equal(approval.purchase.status, 'approved')

  const changed = await request(purchasePath, 200, {
    method: 'PATCH',
    body: { actorId: 'USR-002', amountCents: 520_000 },
  })
  assert.equal(changed.purchase.status, 'pending_approval')
  assert.equal(changed.purchase.amountCents, 520_000)
  assert.equal(changed.invalidatedApproval.id, approval.approval.id)
  assert.equal(changed.invalidatedApproval.status, 'invalidated')
  assert.deepEqual(await request(`${purchasePath}/history`), [
    changed.invalidatedApproval,
  ])

  const r01 = await request(`/alerts/${changed.alert.id}`)
  assert.deepEqual(r01, changed.alert)
  assert.equal(r01.policyCode, 'R01')
  const r01Events = await request(`/audit-events?purchaseId=${purchase.id}`)
  assert.deepEqual(r01Events, [changed.auditEvent])
  assert.equal(r01Events[0].eventType, 'purchase_approval_invalidated')
  assert.deepEqual(r01Events[0].evidenceData, {
    alertId: r01.id,
    purchaseId: purchase.id,
    invalidatedApprovalId: approval.approval.id,
    approvedAmountCents: 450_000,
    newAmountCents: 520_000,
  })
  assert.deepEqual(await request(`${purchasePath}/trace`), {
    approvals: [changed.invalidatedApproval],
    alerts: [r01],
    auditEvents: r01Events,
  })
  const reapproval = await post(`${purchasePath}/approvals`, {
    actorId: 'USR-003',
  })
  assert.equal(reapproval.approval.approvedAmountCents, 520_000)

  const ownPurchase = await post('/purchases', {
    requesterId: 'USR-004',
    supplierId: 'SUP-001',
    amountCents: 100,
  })
  const ownPurchasePath = `/purchases/${ownPurchase.id}`
  const unknownActor = await post(
    `${ownPurchasePath}/approvals`,
    { actorId: 'USR-999' },
    404,
  )
  assert.equal(unknownActor.code, 'ACTOR_NOT_FOUND')
  const blocked = await post(
    `${ownPurchasePath}/approvals`,
    { actorId: 'USR-004' },
    409,
  )
  assert.equal(blocked.code, 'SELF_APPROVAL_FORBIDDEN')
  const r02 = await request(`/alerts/${blocked.details.alertId}`)
  assert.equal(r02.policyCode, 'R02')
  const r02Trace = await request(`${ownPurchasePath}/trace`)
  assert.equal((await request(ownPurchasePath)).status, 'pending_approval')
  assert.deepEqual(r02Trace.approvals, [])
  assert.deepEqual(r02Trace.alerts, [r02])
  const [r02Event] = r02Trace.auditEvents
  assert.equal(r02Event.id, blocked.details.auditEventId)
  assert.equal(r02Event.eventType, 'self_approval_blocked')
  assert.equal(r02Event.previousEventId, changed.auditEvent.id)
  assert.deepEqual(r02Event.evidenceData, {
    alertId: r02.id,
    purchaseId: ownPurchase.id,
  })
  assert.deepEqual(
    await request(`/audit-events?purchaseId=${ownPurchase.id}`),
    [r02Event],
  )

  assert.deepEqual(await request('/alerts'), [r01, r02])
  assert.deepEqual(await request('/alerts?policyCode=R02'), [r02])
  assert.equal((await request('/alerts/next')).id, r01.id)
  const beforeReview = await request('/dashboard/summary', 200, {
    persistence: 'memory-demo',
  })
  assert.deepEqual(beforeReview.purchases, {
    total: 2,
    byStatus: { pending_approval: 1, approved: 1, rejected: 0 },
    pendingAmountCents: '100',
  })
  assert.equal(beforeReview.alerts.open, 2)
  assert.equal(beforeReview.alerts.openCritical, 1)
  assert.deepEqual(
    new Map(
      beforeReview.recentOpenAlerts.map(({ id, relatedAuditEventIds }) => [
        id,
        relatedAuditEventIds,
      ]),
    ),
    new Map([
      [r01.id, [changed.auditEvent.id]],
      [r02.id, [r02Event.id]],
    ]),
  )
  assert.deepEqual(await request('/alerts?evidenceAvailable=true'), [])
  for (const { evidence } of beforeReview.recentOccurrences) {
    assert.deepEqual(evidence.evidenceIds, [])
  }
  for (const { evidenceCoverage } of beforeReview.alerts.byPolicy.slice(0, 2)) {
    assert.deepEqual(evidenceCoverage, {
      numerator: 0,
      denominator: 1,
      ratio: 0,
    })
  }
  assert.equal((await request('/alerts/next')).id, r01.id)
  const unknownReviewer = await post(
    `/alerts/${r01.id}/reviews`,
    { actorId: 'USR-999', justification: 'Ator de teste inexistente.' },
    404,
  )
  assert.equal(unknownReviewer.code, 'NOT_FOUND')
  assert.deepEqual(await request('/audit-events'), [
    changed.auditEvent,
    r02Event,
  ])
  assert.deepEqual(await request('/alerts/next'), r01)

  const review = await post(
    `/alerts/${r01.id}/reviews`,
    {
      actorId: 'USR-001',
      decision: 'acknowledged',
      justification: 'Evidência da alteração conferida.',
    },
    200,
  )
  assert.equal(review.alert.status, 'Reviewed')
  assert.equal(review.auditEvent.eventType, 'ALERT_REVIEWED')
  assert.equal(review.auditEvent.entityId, r01.id)
  assert.equal(review.auditEvent.previousEventId, r02Event.id)
  assert.equal(review.auditEvent.actorId, 'USR-001')
  assert.equal(review.auditEvent.evidenceData.decision, 'acknowledged')
  assert.deepEqual(await request('/audit-events?order=desc'), [
    review.auditEvent,
    r02Event,
    changed.auditEvent,
  ])
  assert.deepEqual(await request(`/alerts/${r01.id}`), review.alert)
  assert.equal((await request('/alerts/next')).id, r02.id)
  const afterReview = await request('/dashboard/summary')
  assert.equal(afterReview.alerts.open, 1)
  assert.deepEqual(
    afterReview.recentOpenAlerts.map(({ id }) => id),
    [r02.id],
  )
  assert.equal(
    afterReview.recentOccurrences.find(({ id }) => id === r01.id).status,
    'Reviewed',
  )
  assert.equal(afterReview.recentAuditEvents[0].id, review.auditEvent.id)
  assert.deepEqual(afterReview.alerts.byPolicy[0].evidenceCoverage, {
    numerator: 0,
    denominator: 1,
    ratio: 0,
  })
})

test('Alertas e Dashboard derivam disponibilidade da mesma evidência vinculada', async (t) => {
  const evidenceRepository = createInMemoryEvidenceRepository()
  let evidenceUnavailable = false
  let evidenceReads = 0
  const request = await startApi(t, {
    demo: true,
    demoDependencies: {
      evidenceRepository: {
        ...evidenceRepository,
        findAll(filters) {
          evidenceReads += 1
          if (evidenceUnavailable) throw new Error('Evidence read failed.')
          return evidenceRepository.findAll(filters)
        },
      },
    },
  })
  const purchase = await request('/purchases', 201, {
    method: 'POST',
    body: { requesterId: 'USR-004', supplierId: 'SUP-001', amountCents: 200 },
  })
  const { details } = await request(
    `/purchases/${purchase.id}/approvals`,
    409,
    {
      method: 'POST',
      body: { actorId: 'USR-004' },
    },
  )
  const alertPath = `/alerts/${details.alertId}`
  await evidenceRepository.save({
    id: 'AUDIT-ONLY',
    auditEventId: details.auditEventId,
  })
  assert.equal((await request(alertPath)).evidenceAvailable, false)
  assert.deepEqual(await request('/alerts?evidenceAvailable=true'), [])

  await evidenceRepository.save({
    id: 'DIRECT-EVIDENCE',
    alertId: details.alertId,
    auditEventId: details.auditEventId,
  })
  const [confirmed] = await request('/alerts?evidenceAvailable=true')
  assert.equal(confirmed.id, details.alertId)
  assert.equal(confirmed.evidenceAvailable, true)
  assert.deepEqual(confirmed.evidenceIds, ['DIRECT-EVIDENCE'])
  assert.deepEqual(await request(alertPath), confirmed)
  assert.deepEqual(await request('/alerts/next'), confirmed)
  const data = await request('/dashboard/summary')
  assert.deepEqual(
    data.recentOpenAlerts[0].evidence.evidenceIds,
    confirmed.evidenceIds,
  )
  assert.deepEqual(
    data.alerts.byPolicy.find(({ code }) => code === 'R02').evidenceCoverage,
    { numerator: 1, denominator: 1, ratio: 1 },
  )

  const reviewInput = {
    method: 'POST',
    body: { actorId: 'USR-001', justification: 'Documento conferido.' },
  }
  evidenceUnavailable = true
  await request(`${alertPath}/reviews`, 500, reviewInput)
  evidenceUnavailable = false
  assert.deepEqual(await request('/alerts/next'), confirmed)
  assert.deepEqual(
    (await request('/audit-events')).map(({ id }) => id),
    [details.auditEventId],
  )

  evidenceReads = 0
  const review = await request(`${alertPath}/reviews`, 200, reviewInput)
  assert.equal(evidenceReads, 1)
  assert.deepEqual(review.alert.evidenceIds, confirmed.evidenceIds)
  assert.equal(review.alert.evidenceAvailable, true)
  assert.deepEqual((await request('/dashboard/summary')).recentOpenAlerts, [])
})

test('purchases use the demo supplier catalog and protect referenced suppliers', async (t) => {
  const request = await startApi(t, { demo: true })
  const supplier = await request('/suppliers', 201, {
    method: 'POST',
    body: {
      name: 'Fornecedor de teste',
      category: 'Serviços',
      country: 'Brasil',
      criticality: 'high',
    },
  })
  const supplierPath = `/suppliers/${supplier.id}`
  const purchaseInput = { requesterId: 'USR-002', amountCents: 100 }
  const missing = await request('/purchases', 404, {
    method: 'POST',
    body: { ...purchaseInput, supplierId: 'SUP-INEXISTENTE' },
  })
  assert.equal(missing.code, 'SUPPLIER_NOT_FOUND')
  assert.deepEqual(await request('/purchases'), [])

  const purchase = await request('/purchases', 201, {
    method: 'POST',
    body: { ...purchaseInput, supplierId: supplier.id },
    persistence: 'memory-demo',
  })
  assert.equal(purchase.supplierId, supplier.id)
  const updated = await request(supplierPath, 200, {
    method: 'PATCH',
    body: { name: 'Fornecedor atualizado' },
  })
  assert.equal(updated.name, 'Fornecedor atualizado')
  const catalog = await request('/suppliers', 200, {
    persistence: 'memory-demo',
  })
  assert.deepEqual(
    catalog.find(({ id }) => id === supplier.id),
    updated,
  )
  assert.equal(
    (await request(supplierPath, 409, { method: 'DELETE' })).code,
    'CONFLICT',
  )
  assert.deepEqual(await request(supplierPath), updated)
  assert.deepEqual(await request(`/purchases/${purchase.id}`), purchase)
})

test('supplier deletion waits for a concurrent purchase to confirm its reference', async (t) => {
  const repository = createSupplierRepository([])
  const lookupStarted = Promise.withResolvers()
  const resumeLookup = Promise.withResolvers()
  const deletionArrived = Promise.withResolvers()
  let supplierPath
  let pauseLookup = false
  let deletionStarted = false

  const request = await startApi(
    t,
    {
      demo: true,
      demoDependencies: {
        supplierRepository: {
          ...repository,
          async getSupplier(supplierId) {
            const supplier = repository.getSupplier(supplierId)
            if (pauseLookup) {
              pauseLookup = false
              lookupStarted.resolve()
              await resumeLookup.promise
            }
            return supplier
          },
          deleteSupplier(supplierId) {
            deletionStarted = true
            return repository.deleteSupplier(supplierId)
          },
        },
      },
    },
    ({ method, url }) => {
      if (method === 'DELETE' && url === `/api${supplierPath}`)
        deletionArrived.resolve()
    },
  )
  const supplier = await request('/suppliers', 201, {
    method: 'POST',
    body: {
      name: 'Fornecedor concorrente',
      category: 'Serviços',
      country: 'Brasil',
      criticality: 'medium',
    },
  })
  supplierPath = `/suppliers/${supplier.id}`
  const body = {
    requesterId: 'USR-002',
    supplierId: supplier.id,
    amountCents: 100,
  }
  pauseLookup = true
  const pendingPurchase = request('/purchases', 201, { method: 'POST', body })
  await Promise.race([lookupStarted.promise, pendingPurchase])
  const pendingDeletion = request(supplierPath, 409, { method: 'DELETE' })
  const results = Promise.allSettled([pendingPurchase, pendingDeletion])
  try {
    await deletionArrived.promise
    // Give an unguarded delete time to reach the repository while the lookup waits.
    await setImmediate()
    assert.equal(deletionStarted, false)
  } finally {
    resumeLookup.resolve()
  }
  const [purchase, deletion] = await results
  if (purchase.status === 'rejected') throw purchase.reason
  if (deletion.status === 'rejected') throw deletion.reason
  assert.equal(deletion.value.code, 'CONFLICT')
  assert.equal(deletionStarted, false)
  assert.equal((await request(supplierPath)).id, supplier.id)
  assert.deepEqual(await request('/purchases'), [purchase.value])
})

test(
  'a purchase concurrent with supplier deletion is rejected after deletion commits',
  { timeout: 5000 },
  async (t) => {
    const repository = createSupplierRepository([])
    const deletionStarted = Promise.withResolvers()
    const resumeDeletion = Promise.withResolvers()
    const purchaseArrived = Promise.withResolvers()
    let deleting = false
    let lookupDuringDeletion = false

    const request = await startApi(
      t,
      {
        demo: true,
        demoDependencies: {
          supplierRepository: {
            ...repository,
            getSupplier(supplierId) {
              if (deleting) lookupDuringDeletion = true
              return repository.getSupplier(supplierId)
            },
            async deleteSupplier(supplierId) {
              deleting = true
              deletionStarted.resolve()
              await resumeDeletion.promise
              const deleted = repository.deleteSupplier(supplierId)
              deleting = false
              return deleted
            },
          },
        },
      },
      (incoming) => {
        if (incoming.method === 'POST' && incoming.url === '/api/purchases') {
          incoming.once('end', () => purchaseArrived.resolve())
        }
      },
    )
    const supplier = await request('/suppliers', 201, {
      method: 'POST',
      body: {
        name: 'Fornecedor a excluir',
        category: 'Serviços',
        country: 'Brasil',
        criticality: 'medium',
      },
    })
    const supplierPath = `/suppliers/${supplier.id}`
    const pendingDeletion = request(supplierPath, 200, { method: 'DELETE' })
    let pendingPurchase
    try {
      const started = await Promise.race([
        deletionStarted.promise.then(() => true),
        pendingDeletion.then(() => false),
      ])
      assert.equal(
        started,
        true,
        'deletion must pause in the supplier repository',
      )
      pendingPurchase = request('/purchases', 404, {
        method: 'POST',
        body: {
          requesterId: 'USR-002',
          supplierId: supplier.id,
          amountCents: 100,
        },
      })
      await Promise.race([purchaseArrived.promise, pendingPurchase])
      await setImmediate()
      assert.equal(lookupDuringDeletion, false)
    } finally {
      resumeDeletion.resolve()
    }

    const [deletion, purchase] = await Promise.all([
      pendingDeletion,
      pendingPurchase,
    ])
    assert.deepEqual(deletion, { supplierId: supplier.id })
    assert.equal(purchase.code, 'SUPPLIER_NOT_FOUND')
    assert.equal((await request(supplierPath, 404)).code, 'NOT_FOUND')
    assert.deepEqual(await request('/purchases'), [])
  },
)

test('demo policies and supplier checks use the PR #38 catalog, assessment and DFS contracts', async (t) => {
  const request = await startApi(t, {
    demo: true,
    demoDependencies: { supplierClock: () => new Date('2026-12-04T12:00:00Z') },
  })
  const policies = await request('/policies', 200, {
    persistence: 'memory-demo',
  })
  assert.deepEqual(
    policies.map(({ code }) => code),
    ['R01', 'R02', 'R03', 'R04'],
  )
  assert.ok(
    policies.every(
      ({ name, description, iso27001Reference, active }) =>
        name && description && iso27001Reference && typeof active === 'boolean',
    ),
  )

  const riskChecks = (id) =>
    request(`/suppliers/${id}/risk-checks`, 200, { method: 'POST' })
  const expired = await riskChecks('SUP-001')
  const missing = await riskChecks('SUP-003')
  assert.equal(
    expired.findings.find(({ policyCode }) => policyCode === 'R03')
      .assessmentStatus,
    'expired',
  )
  assert.equal(
    missing.findings.find(({ policyCode }) => policyCode === 'R03')
      .assessmentStatus,
    'missing',
  )
  assert.ok(
    expired.findings.some(
      ({ policyCode, path }) =>
        policyCode === 'R04' && path.join('>') === 'SUP-001>SUP-002',
    ),
  )

  const assessment = await request(
    '/suppliers/SUP-003/security-assessments',
    201,
    {
      method: 'POST',
      body: {
        assessorId: 'USR-001',
        assessedAt: '2026-12-04T11:00:00Z',
        expiresAt: '2027-12-04T11:00:00Z',
        criteria: {
          informationSecurityPolicy: true,
          accessControl: true,
          incidentManagement: true,
          supplierChainSecurity: true,
          vulnerabilityManagement: false,
        },
      },
    },
  )
  assert.equal(assessment.assessmentStatus, 'current')
  assert.equal(assessment.assessment.score, 80)
  assert.equal(assessment.riskLevel, 'low')
  assert.deepEqual((await riskChecks('SUP-003')).findings, [])

  const analyze = () => request('/suppliers/SUP-001/dependency-analysis')
  const analysis = await analyze()
  assert.deepEqual(analysis.cycles, [])
  const byId = new Map(
    analysis.riskFindings.map((finding) => [finding.riskSupplierId, finding]),
  )
  assert.deepEqual(byId.get('SUP-002').path, ['SUP-001', 'SUP-002'])
  assert.deepEqual(byId.get('SUP-004').path, ['SUP-001', 'SUP-002', 'SUP-004'])
  assert.equal(byId.has('SUP-003'), false)

  await request('/suppliers/SUP-003/dependencies', 201, {
    method: 'POST',
    body: { relatedSupplierId: 'SUP-001' },
  })
  const withCycle = await analyze()
  assert.ok(
    withCycle.cycles.some(
      (cycle) => cycle[0] === 'SUP-001' && cycle.at(-1) === 'SUP-001',
    ),
  )
  assert.deepEqual((await riskChecks('SUP-001')).cycles, withCycle.cycles)
  const purchase = await request('/purchases', 201, {
    method: 'POST',
    body: { requesterId: 'USR-002', supplierId: 'SUP-001', amountCents: 100 },
  })
  assert.equal(purchase.status, 'pending_approval')
  assert.deepEqual(await request('/alerts'), [])
  assert.deepEqual(await request('/audit-events'), [])
  const summary = await request('/dashboard/summary')
  assert.equal(summary.alerts.total, 0)
  assert.deepEqual(summary.recentOccurrences, [])
  assert.ok(
    summary.alerts.byPolicy.every(
      ({ total, evidenceCoverage }) =>
        total === 0 && evidenceCoverage.ratio === null,
    ),
  )
})

for (const policyCode of ['R01', 'R02']) {
  for (const failedWrite of ['alert', 'audit']) {
    test(`${policyCode} discards staged changes on a failed ${failedWrite} write and can retry`, async (t) => {
      const auditRepository = createInMemoryAuditRepository()
      const alertQueue = createAlertQueue()
      let subjectId
      let failedAlert
      let failedEvent
      let failWrite = true

      const request = await startApi(t, {
        demo: true,
        demoDependencies: {
          alertQueue,
          createAlertRepository() {
            const repository = createInMemoryAlertRepository()
            return {
              ...repository,
              async save(alert) {
                const savedAlert = await repository.save(alert)
                if (failWrite && savedAlert.subjectId === subjectId) {
                  failedAlert = savedAlert
                  if (failedWrite === 'alert') {
                    failWrite = false
                    throw new Error('Simulated alert write failure in draft')
                  }
                }
                return savedAlert
              },
            }
          },
          auditRepository: {
            ...auditRepository,
            async save(event) {
              if (
                failWrite &&
                failedWrite === 'audit' &&
                event.entityId === subjectId
              ) {
                failedEvent = event
                failWrite = false
                throw new Error('Simulated audit write failure')
              }
              return auditRepository.save(event)
            },
          },
        },
      })
      const post = (path, body, status = 201) =>
        request(path, status, { method: 'POST', body })
      const createPurchase = (requesterId) =>
        post('/purchases', {
          requesterId,
          supplierId: 'SUP-001',
          amountCents: 100,
        })
      const existingPurchase = await createPurchase('USR-004')
      await post(
        `/purchases/${existingPurchase.id}/approvals`,
        { actorId: 'USR-004' },
        409,
      )
      const confirmedAlert = await request('/alerts/next')
      const confirmedEvents = await request('/audit-events')

      const purchase = await createPurchase(
        policyCode === 'R01' ? 'USR-002' : 'USR-004',
      )
      subjectId = purchase.id
      const purchasePath = `/purchases/${subjectId}`
      if (policyCode === 'R01') {
        await post(`${purchasePath}/approvals`, { actorId: 'USR-003' })
      }
      const originalPurchase = await request(purchasePath)
      const originalApprovals = await request(`${purchasePath}/history`)
      const attempt = (status) =>
        policyCode === 'R01'
          ? request(purchasePath, status, {
              method: 'PATCH',
              body: { actorId: 'USR-002', amountCents: 200 },
            })
          : post(`${purchasePath}/approvals`, { actorId: 'USR-004' }, status)

      assert.equal((await attempt(500)).code, 'INTERNAL_ERROR')
      assert.equal(failedAlert.policyCode, policyCode)
      assert.deepEqual(alertQueue.toArray(), [confirmedAlert.id])
      if (failedWrite === 'audit') {
        assert.equal(failedEvent.evidenceData.alertId, failedAlert.id)
        assert.equal(failedEvent.evidenceData.purchaseId, subjectId)
      }
      assert.deepEqual(await request(purchasePath), originalPurchase)
      assert.deepEqual(await request(`${purchasePath}/trace`), {
        approvals: originalApprovals,
        alerts: [],
        auditEvents: [],
      })
      assert.equal(
        (await request(`/alerts/${failedAlert.id}`, 404)).code,
        'NOT_FOUND',
      )
      assert.deepEqual(await request('/alerts'), [confirmedAlert])
      assert.deepEqual(await request('/alerts/next'), confirmedAlert)
      assert.deepEqual(await request('/audit-events'), confirmedEvents)

      const retried = await attempt(policyCode === 'R01' ? 200 : 409)
      if (policyCode === 'R01') {
        assert.equal(retried.purchase.amountCents, 200)
        assert.equal(retried.purchase.status, 'pending_approval')
        assert.equal(retried.invalidatedApproval.status, 'invalidated')
      } else {
        assert.equal(retried.code, 'SELF_APPROVAL_FORBIDDEN')
        assert.deepEqual(await request(purchasePath), originalPurchase)
        assert.deepEqual(await request(`${purchasePath}/history`), [])
      }
      const {
        alerts: [savedAlert],
        auditEvents: [savedEvent],
      } = await request(`${purchasePath}/trace`)
      assert.equal(savedAlert.id, retried.alert?.id ?? retried.details.alertId)
      assert.equal(
        savedEvent.id,
        retried.auditEvent?.id ?? retried.details.auditEventId,
      )
      assert.equal(savedEvent.evidenceData.alertId, savedAlert.id)
      assert.equal(savedEvent.previousEventId, confirmedEvents[0].id)
      assert.deepEqual(await request('/audit-events'), [
        ...confirmedEvents,
        savedEvent,
      ])
      assert.deepEqual(await request('/alerts'), [confirmedAlert, savedAlert])
      assert.deepEqual(alertQueue.toArray(), [confirmedAlert.id, savedAlert.id])

      for (const alert of [confirmedAlert, savedAlert]) {
        assert.equal((await request('/alerts/next')).id, alert.id)
        await post(
          `/alerts/${alert.id}/reviews`,
          { actorId: 'USR-001', justification: 'Revisão de teste.' },
          200,
        )
      }
      assert.equal((await request('/alerts/next', 404)).code, 'NOT_FOUND')
      assert.deepEqual(alertQueue.toArray(), [])
    })
  }
}

test('the demo starts empty per app instance and requires explicit selection', async (t) => {
  const request = await startApi(t, { demo: true })
  const otherDemo = await startApi(t, { demo: true })
  const normalApi = await startApi(t)
  const purchase = await request('/purchases', 201, {
    method: 'POST',
    body: { requesterId: 'USR-002', supplierId: 'SUP-001', amountCents: 100 },
  })

  assert.equal((await request('/purchases'))[0].id, purchase.id)
  assert.deepEqual(await otherDemo('/purchases'), [])
  assert.deepEqual(await otherDemo('/audit-events'), [])
  assert.deepEqual(await otherDemo('/alerts/next', 404), {
    code: 'NOT_FOUND',
    message: 'No pending alerts in the FIFO queue.',
    details: { reason: 'ALERT_QUEUE_EMPTY' },
  })
  assert.deepEqual(await otherDemo('/alerts/queue/snapshot'), {
    count: 0,
    head: null,
  })
  assert.equal((await normalApi('/purchases', 404)).code, 'NOT_FOUND')
  assert.equal((await normalApi('/alerts', 404)).code, 'NOT_FOUND')
  assert.deepEqual(await normalApi('/alerts/next', 404), {
    code: 'NOT_FOUND',
    message: 'Route not found.',
  })
  assert.equal(
    (await normalApi('/alerts/queue/snapshot', 404)).details,
    undefined,
  )
  assert.equal(
    (await normalApi('/dashboard/summary', 503, { persistence: null })).code,
    'DASHBOARD_UNAVAILABLE',
  )
  assert.ok(
    (await normalApi('/suppliers', 200, { persistence: 'memory-demo' })).length,
  )
  assert.ok(
    (await normalApi('/policies', 200, { persistence: 'memory-demo' })).length,
  )
  assert.equal(
    (await normalApi('/health', 200, { persistence: null })).message,
    'AuditTrace API is operational',
  )
})

for (const operation of ['creation', 'last-alert review']) {
  test(
    `the FIFO snapshot holds the coordinator during concurrent ${operation}`,
    { timeout: 5000 },
    async (t) => {
      const countStarted = Promise.withResolvers()
      const resumeCount = Promise.withResolvers()
      const writeArrived = Promise.withResolvers()
      const auditRepository = createInMemoryAuditRepository()
      let pauseCount = false
      let writePath
      let writes = 0
      const request = await startApi(
        t,
        {
          demo: true,
          demoDependencies: {
            createAlertRepository() {
              const repository = createInMemoryAlertRepository()
              return {
                ...repository,
                async findAll(params) {
                  if (pauseCount) {
                    pauseCount = false
                    countStarted.resolve()
                    await resumeCount.promise
                  }
                  return repository.findAll(params)
                },
              }
            },
            auditRepository: {
              ...auditRepository,
              save(event) {
                writes += 1
                return auditRepository.save(event)
              },
            },
          },
        },
        ({ url }) => {
          if (url === writePath) writeArrived.resolve()
        },
      )

      const post = (path, status, body) =>
        request(path, status, { method: 'POST', body })
      const createPurchase = () =>
        post('/purchases', 201, {
          requesterId: 'USR-004',
          supplierId: 'SUP-001',
          amountCents: 100,
        })
      const approval = (purchase) => `/purchases/${purchase.id}/approvals`
      const approvalInput = { actorId: 'USR-004' }
      const review = (id) => `/alerts/${id}/reviews`
      const reviewInput = {
        actorId: 'USR-001',
        justification: 'Revisão durante a leitura.',
      }
      const snapshotPath = '/alerts/queue/snapshot'
      const blocked = await post(
        approval(await createPurchase()),
        409,
        approvalInput,
      )
      const firstId = blocked.details.alertId
      const firstHead = await request('/alerts/next')
      const isCreation = operation === 'creation'
      const path = isCreation
        ? approval(await createPurchase())
        : review(firstId)
      const priorWrites = writes
      writePath = `/api${path}`
      pauseCount = true
      const snapshot = request(snapshotPath)
      let mutation
      try {
        await Promise.race([countStarted.promise, snapshot])
        mutation = isCreation
          ? post(path, 409, approvalInput)
          : post(path, 200, reviewInput)
        await Promise.race([writeArrived.promise, mutation])
        await setImmediate()
        assert.equal(writes, priorWrites)
      } finally {
        resumeCount.resolve()
      }

      const [beforeWrite, result] = await Promise.all([snapshot, mutation])
      assert.deepEqual(beforeWrite, { count: 1, head: firstHead })
      if (isCreation) {
        assert.deepEqual(await request(snapshotPath), {
          count: 2,
          head: firstHead,
        })
        await post(review(result.details.alertId), 200, reviewInput)
        assert.deepEqual(await request(snapshotPath), {
          count: 1,
          head: firstHead,
        })
        await post(review(firstId), 200, reviewInput)
      }
      assert.deepEqual(await request(snapshotPath), { count: 0, head: null })
    },
  )
}

test(
  'dashboard waits for concurrent approval invalidation before reading the full snapshot',
  { timeout: 5000 },
  async (t) => {
    const auditRepository = createInMemoryAuditRepository()
    const auditWrite = Promise.withResolvers()
    const resumeWrite = Promise.withResolvers()
    const summaryArrived = Promise.withResolvers()
    let readWhileWriting = false
    let writing = false
    const request = await startApi(
      t,
      {
        demo: true,
        demoDependencies: {
          auditRepository: {
            ...auditRepository,
            async save(event) {
              writing = true
              auditWrite.resolve()
              await resumeWrite.promise
              writing = false
              return auditRepository.save(event)
            },
            findAll(filters) {
              if (writing) readWhileWriting = true
              return auditRepository.findAll(filters)
            },
          },
        },
      },
      ({ url }) => {
        if (url === '/api/dashboard/summary') summaryArrived.resolve()
      },
    )
    const purchase = await request('/purchases', 201, {
      method: 'POST',
      body: { requesterId: 'USR-002', supplierId: 'SUP-001', amountCents: 100 },
    })
    const path = `/purchases/${purchase.id}`
    await request(`${path}/approvals`, 201, {
      method: 'POST',
      body: { actorId: 'USR-003' },
    })
    const edit = request(path, 200, {
      method: 'PATCH',
      body: { actorId: 'USR-002', amountCents: 201 },
    })
    let snapshot
    try {
      await Promise.race([auditWrite.promise, edit])
      snapshot = request('/dashboard/summary')
      await Promise.race([summaryArrived.promise, snapshot])
      await setImmediate()
      assert.equal(readWhileWriting, false)
    } finally {
      resumeWrite.resolve()
    }
    const [changed, summary] = await Promise.all([edit, snapshot])
    assert.equal(summary.purchases.byStatus.pending_approval, 1)
    assert.equal(summary.purchases.pendingAmountCents, '201')
    assert.equal(summary.recentOpenAlerts[0].id, changed.alert.id)
    assert.equal(summary.recentAuditEvents[0].id, changed.auditEvent.id)
  },
)

test('failed dashboard reads return an API error and allow a later refresh', async (t) => {
  const repository = createSupplierRepository([])
  let failRead = true
  const request = await startApi(t, {
    demo: true,
    demoDependencies: {
      supplierRepository: {
        ...repository,
        listSuppliers() {
          if (failRead) {
            failRead = false
            throw new Error('private repository failure')
          }
          return repository.listSuppliers()
        },
      },
    },
  })
  assert.deepEqual(await request('/dashboard/summary', 500), {
    code: 'INTERNAL_ERROR',
    message: 'Internal server error.',
  })
  assert.equal((await request('/dashboard/summary')).suppliers.total, 0)
})
