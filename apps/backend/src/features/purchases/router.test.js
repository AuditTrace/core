import assert from 'node:assert/strict'
import { test } from 'node:test'
import express from 'express'
import { createPurchasesDemoApp } from './demo.app.js'
import {
  createMemoryGovernanceMock,
  createMemoryPurchaseStore,
  createPurchaseService,
  createPurchasesRouter,
} from './index.js'

test('API executa R02 e R01, preserva histórico e exige reaprovação', async () => {
  const repository = createMemoryPurchaseStore()
  const governance = createMemoryGovernanceMock()
  const service = createPurchaseService({ repository, ...governance })
  const app = express()
  app.use(express.json())
  app.use('/api/purchases', createPurchasesRouter(service))
  const server = app.listen(0, '127.0.0.1')

  try {
    await new Promise((resolve) => server.once('listening', resolve))
    const base = `http://127.0.0.1:${server.address().port}/api/purchases`
    const send = (path, method, body) =>
      fetch(`${base}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

    const createdResponse = await send('', 'POST', {
      requesterId: 'USR-018',
      supplierId: 'SUP-001',
      amountCents: 12500,
    })
    assert.equal(createdResponse.status, 201)
    const created = (await createdResponse.json()).data
    const path = `/${created.id}`

    const blockedResponse = await send(`${path}/approvals`, 'POST', {
      actorId: 'USR-018',
    })
    assert.equal(blockedResponse.status, 409)
    const blocked = (await blockedResponse.json()).error
    assert.equal(blocked.code, 'SELF_APPROVAL_FORBIDDEN')
    assert.equal(governance.alerts[0].id, blocked.details.alertId)
    assert.equal(governance.auditEvents[0].id, blocked.details.auditEventId)
    assert.equal((await repository.get(created.id)).status, 'pending_approval')

    const approvedResponse = await send(`${path}/approvals`, 'POST', {
      actorId: 'USR-019',
    })
    assert.equal(approvedResponse.status, 201)
    const approved = (await approvedResponse.json()).data
    assert.equal(approved.purchase.status, 'approved')

    const changedResponse = await send(path, 'PATCH', {
      actorId: 'USR-020',
      amountCents: 15000,
    })
    assert.equal(changedResponse.status, 200)
    const changed = (await changedResponse.json()).data
    assert.equal(changed.purchase.status, 'pending_approval')
    assert.equal(changed.invalidatedApproval.id, approved.approval.id)
    assert.equal(governance.alerts[1].id, changed.alert.id)
    assert.equal(governance.auditEvents[1].id, changed.auditEvent.id)

    const reapprovedResponse = await send(`${path}/approvals`, 'POST', {
      actorId: 'USR-021',
    })
    assert.equal(reapprovedResponse.status, 201)
    const reapproved = (await reapprovedResponse.json()).data
    assert.equal(reapproved.approval.approvedAmountCents, 15000)
    assert.equal((await repository.listApprovals(created.id)).length, 2)

    const historyResponse = await fetch(`${base}${path}/history`)
    assert.equal(historyResponse.status, 200)
    assert.equal((await historyResponse.json()).data.length, 2)

    const traceResponse = await fetch(`${base}${path}/trace`)
    assert.equal(traceResponse.status, 200)
    const trace = (await traceResponse.json()).data
    assert.equal(trace.approvals.length, 2)
    assert.equal(trace.alerts.length, 2)
    assert.equal(trace.auditEvents.length, 2)

    const invalidActor = await send(`${path}/approvals`, 'POST', {
      actorId: 'USR-021 ',
    })
    assert.equal(invalidActor.status, 400)
    assert.equal((await invalidActor.json()).error.code, 'VALIDATION_ERROR')

    const second = (
      await (
        await send('', 'POST', {
          requesterId: 'USR-018',
          supplierId: 'SUP-001',
          amountCents: 200,
        })
      ).json()
    ).data
    const rejectedResponse = await send(`/${second.id}/rejection`, 'POST', {
      actorId: 'USR-019',
      reason: 'Compra desnecessária',
    })
    assert.equal(rejectedResponse.status, 200)
    assert.equal(
      (await rejectedResponse.json()).data.purchase.status,
      'rejected',
    )
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})

test('API demonstrativa devolve erro padronizado para JSON malformado', async () => {
  const server = createPurchasesDemoApp().listen(0, '127.0.0.1')
  try {
    await new Promise((resolve) => server.once('listening', resolve))
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/purchases`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{invalid',
      },
    )
    assert.equal(response.status, 400)
    assert.deepEqual(await response.json(), {
      error: {
        code: 'INVALID_JSON',
        message: 'Request body contains invalid JSON.',
      },
    })
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})
