import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApp } from '../app.js'
import { createSeededDemoServices } from './scenarios.js'

async function listen(app) {
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  return {
    base: `http://127.0.0.1:${server.address().port}`,
    close: () =>
      new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      ),
  }
}

async function request(base, path, method = 'GET', body) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  return {
    status: response.status,
    headers: response.headers,
    body: await response.json(),
  }
}

test('official demo API serves one seeded catalog and linked governance records', async () => {
  const { services, ids } = await createSeededDemoServices()
  const server = await listen(
    createApp({ demo: true, preparedDemoServices: services }),
  )
  try {
    const [health, suppliers, purchases, alerts, events, policies] =
      await Promise.all([
        request(server.base, '/api/health'),
        request(server.base, '/api/suppliers'),
        request(server.base, '/api/purchases'),
        request(server.base, '/api/alerts'),
        request(server.base, '/api/audit-events'),
        request(server.base, '/api/policies'),
      ])
    assert.equal(health.status, 200)
    assert.equal(health.headers.get('x-audittrace-persistence'), 'memory-demo')
    assert.equal(suppliers.body.data.length, 8)
    assert.equal(purchases.body.data.length, 12)
    assert.equal(alerts.body.data.length, 3)
    assert.equal(events.body.data.length, 5)
    assert.ok(policies.body.data.length >= 4)
    assert.ok(
      purchases.body.data.every(({ supplierId }) =>
        suppliers.body.data.some(({ id }) => id === supplierId),
      ),
    )
    assert.equal(
      suppliers.body.data.reduce(
        (count, supplier) => count + supplier.assessments.length,
        0,
      ),
      7,
    )
    const analysis = await request(
      server.base,
      `/api/suppliers/${ids.supplierIds.nexora}/dependency-analysis`,
    )
    assert.equal(analysis.body.data.dependencies.length, 9)
    assert.ok(analysis.body.data.cycles.length > 0)
    const r03 = await request(
      server.base,
      `/api/suppliers/${ids.supplierIds.datashield}/risk-checks`,
      'POST',
      {},
    )
    assert.ok(
      r03.body.data.findings.some(({ policyCode }) => policyCode === 'R03'),
    )
  } finally {
    await server.close()
  }
})

test('official API applies live R01 and R02; a new session restores both', async () => {
  const first = await createSeededDemoServices()
  const server = await listen(
    createApp({ demo: true, preparedDemoServices: first.services }),
  )
  try {
    const r01 = first.ids.purchaseIds['r01-live']
    const r02 = first.ids.purchaseIds['r02-live']
    const change = await request(
      server.base,
      `/api/purchases/${r01}`,
      'PATCH',
      { actorId: 'USR-002', amountCents: 5700000 },
    )
    assert.equal(change.status, 200)
    assert.equal(change.body.data.purchase.status, 'pending_approval')
    const blocked = await request(
      server.base,
      `/api/purchases/${r02}/approvals`,
      'POST',
      { actorId: 'USR-004' },
    )
    assert.equal(blocked.status, 409)
    const trace = await request(server.base, `/api/purchases/${r02}/trace`)
    assert.ok(
      trace.body.data.alerts.some(({ policyCode }) => policyCode === 'R02'),
    )
    const second = await createSeededDemoServices()
    const restored = await listen(
      createApp({ demo: true, preparedDemoServices: second.services }),
    )
    try {
      const purchases = await request(restored.base, '/api/purchases')
      assert.equal(purchases.body.data.length, 12)
      const r01Original = await request(
        restored.base,
        `/api/purchases/${second.ids.purchaseIds['r01-live']}`,
      )
      assert.equal(r01Original.body.data.amountCents, 4800000)
      assert.equal(r01Original.body.data.status, 'approved')
      const r02Trace = await request(
        restored.base,
        `/api/purchases/${second.ids.purchaseIds['r02-live']}/trace`,
      )
      assert.equal(r02Trace.body.data.alerts.length, 0)
    } finally {
      await restored.close()
    }
  } finally {
    await server.close()
  }
})

test('default application mode remains distinct and cannot accept seeded services', async () => {
  const server = await listen(createApp())
  try {
    const health = await request(server.base, '/api/health')
    assert.equal(health.status, 200)
    assert.doesNotMatch(health.body.data.message, /in-memory/i)
    assert.equal((await request(server.base, '/api/purchases')).status, 404)
  } finally {
    await server.close()
  }
  assert.throws(() => createApp({ preparedDemoServices: {} }), TypeError)
})
