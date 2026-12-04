import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPurchasesDemoApp } from './demo.app.js'

test('API demonstrativa distingue permissão 403 de R02 409 e mantém a sessão', async () => {
  const app = createPurchasesDemoApp()
  const server = app.listen(0, '127.0.0.1')
  try {
    await new Promise((resolve) => server.once('listening', resolve))
    const base = `http://127.0.0.1:${server.address().port}/api/purchases`
    const send = (path, body) =>
      fetch(`${base}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
    const actors = (await (await fetch(`${base}/demo-actors`)).json()).data
    assert.equal(actors.length, 4)
    const created = (
      await (
        await send('', {
          requesterId: 'USR-002',
          supplierId: 'SUP-001',
          amountCents: 450000,
        })
      ).json()
    ).data
    const forbidden = await send(`/${created.id}/approvals`, {
      actorId: 'USR-002',
    })
    assert.equal(forbidden.status, 403)
    assert.equal((await forbidden.json()).error.code, 'ACTOR_FORBIDDEN')
    const approved = await send(`/${created.id}/approvals`, {
      actorId: 'USR-003',
    })
    assert.equal(approved.status, 201)
    const own = (
      await (
        await send('', {
          requesterId: 'USR-004',
          supplierId: 'SUP-001',
          amountCents: 100,
        })
      ).json()
    ).data
    const blocked = await send(`/${own.id}/approvals`, { actorId: 'USR-004' })
    assert.equal(blocked.status, 409)
    assert.equal((await blocked.json()).error.code, 'SELF_APPROVAL_FORBIDDEN')
    const trace = (await (await fetch(`${base}/${own.id}/trace`)).json()).data
    assert.equal(trace.alerts.length, 1)
    assert.equal(trace.auditEvents.length, 1)
    const list = (await (await fetch(base)).json()).data
    assert.equal(list.length, 2)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})
