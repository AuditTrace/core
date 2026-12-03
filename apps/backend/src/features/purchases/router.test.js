import assert from 'node:assert/strict'
import { test } from 'node:test'
import express from 'express'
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
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})
