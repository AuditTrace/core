import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import { createApp } from './app.js'
import {
  createAlertQueue,
  createInMemoryAlertRepository,
} from './features/alerts/index.js'
import { createInMemoryAuditRepository } from './features/audit/index.js'

async function startApi(t, options) {
  const server = createApp(options).listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}/api`

  return async function request(path, status = 200, { method, body } = {}) {
    const response = await fetch(`${base}${path}`, {
      method,
      ...(body && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    })
    const payload = await response.json()
    assert.equal(response.status, status, `${method ?? 'GET'} ${path}`)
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
  assert.equal((await otherDemo('/alerts/next', 404)).code, 'NOT_FOUND')
  assert.equal((await normalApi('/purchases', 404)).code, 'NOT_FOUND')
  assert.equal((await normalApi('/alerts', 404)).code, 'NOT_FOUND')
  assert.equal(
    (await normalApi('/health')).message,
    'AuditTrace API is operational',
  )
})
