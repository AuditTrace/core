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
    const [health, suppliers, purchases, alerts, events, policies, summary] =
      await Promise.all([
        request(server.base, '/api/health'),
        request(server.base, '/api/suppliers'),
        request(server.base, '/api/purchases'),
        request(server.base, '/api/alerts'),
        request(server.base, '/api/audit-events'),
        request(server.base, '/api/policies'),
        request(server.base, '/api/dashboard/summary'),
      ])
    assert.equal(health.status, 200)
    assert.equal(health.headers.get('x-audittrace-persistence'), 'memory-demo')
    assert.equal(suppliers.body.data.length, 8)
    assert.equal(purchases.body.data.length, 12)
    assert.equal(alerts.body.data.length, 3)
    assert.equal(events.body.data.length, 5)
    for (const [index, event] of events.body.data.entries()) {
      assert.equal(
        event.previousEventId,
        events.body.data[index - 1]?.id ?? null,
      )
    }
    assert.equal(summary.status, 200)
    assert.equal(summary.body.data.source, 'memory-demo')
    const pending = purchases.body.data.filter(
      ({ status }) => status === 'pending_approval',
    )
    assert.deepEqual(summary.body.data.purchases, {
      total: purchases.body.data.length,
      byStatus: { pending_approval: pending.length, approved: 4, rejected: 2 },
      pendingAmountCents: String(
        pending.reduce((total, { amountCents }) => total + amountCents, 0),
      ),
    })
    assert.equal(summary.body.data.suppliers.total, suppliers.body.data.length)
    assert.equal(summary.body.data.suppliers.critical, 3)
    assert.equal(summary.body.data.alerts.open, alerts.body.data.length)
    for (const { code, evidenceCoverage } of summary.body.data.alerts
      .byPolicy) {
      const occurrences = alerts.body.data.filter(
        ({ policyCode }) => policyCode === code,
      )
      const linked = occurrences.filter(
        ({ evidenceAvailable }) => evidenceAvailable,
      )
      assert.deepEqual(evidenceCoverage, {
        numerator: linked.length,
        denominator: occurrences.length,
        ratio: occurrences.length ? linked.length / occurrences.length : null,
      })
    }
    const evidence = await services.auditService.listEvidence()
    assert.equal(evidence.length, 3)
    for (const alert of alerts.body.data) {
      const linked = evidence.filter((item) => item.alertId === alert.id)
      assert.equal(linked.length, 1)
      assert.deepEqual(
        alert.evidenceIds,
        linked.map(({ id }) => id),
      )
      assert.equal(alert.evidenceAvailable, true)
      assert.ok(
        events.body.data.some(({ id }) => id === linked[0].auditEventId),
      )
    }
    const [next, detail, withEvidence, snapshot] = await Promise.all([
      request(server.base, '/api/alerts/next'),
      request(server.base, `/api/alerts/${alerts.body.data[0].id}`),
      request(server.base, '/api/alerts?evidenceAvailable=true'),
      request(server.base, '/api/alerts/queue/snapshot'),
    ])
    assert.equal(next.body.data.id, alerts.body.data[0].id)
    assert.deepEqual(
      next.body.data.evidenceIds,
      alerts.body.data[0].evidenceIds,
    )
    assert.deepEqual(
      detail.body.data.evidenceIds,
      alerts.body.data[0].evidenceIds,
    )
    assert.equal(withEvidence.body.data.length, 3)
    assert.deepEqual(snapshot.body.data, { count: 3, head: next.body.data })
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
    const r04 = await request(
      server.base,
      `/api/suppliers/${ids.supplierIds.nexora}/risk-checks`,
      'POST',
      {},
    )
    assert.ok(
      r04.body.data.findings.some(
        ({ policyCode, path }) => policyCode === 'R04' && path.length > 2,
      ),
    )
    const r03 = await request(
      server.base,
      `/api/suppliers/${ids.supplierIds.datashield}/risk-checks`,
      'POST',
      {},
    )
    assert.ok(
      r03.body.data.findings.some(({ policyCode }) => policyCode === 'R03'),
    )
    const review = await request(
      server.base,
      `/api/alerts/${alerts.body.data[0].id}/reviews`,
      'POST',
      {
        actorId: 'USR-001',
        decision: 'acknowledged',
        justification: 'Ocorrência analisada na demonstração.',
      },
    )
    assert.equal(review.status, 200)
    assert.deepEqual(
      review.body.data.alert.evidenceIds,
      alerts.body.data[0].evidenceIds,
    )
    assert.equal(review.body.data.alert.evidenceAvailable, true)
    assert.equal(
      review.body.data.auditEvent.previousEventId,
      events.body.data.at(-1).id,
    )
    const remaining = await request(server.base, '/api/alerts/queue/snapshot')
    assert.deepEqual(remaining.body.data, {
      count: 2,
      head: alerts.body.data[1],
    })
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
    const withoutEvidence = await request(
      server.base,
      '/api/alerts?evidenceAvailable=false',
    )
    assert.equal(withoutEvidence.body.data.length, 1)
    assert.deepEqual(withoutEvidence.body.data[0].evidenceIds, [])
    assert.equal(withoutEvidence.body.data[0].evidenceAvailable, false)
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
      const restoredAlerts = await request(restored.base, '/api/alerts')
      const restoredEvidence = await second.services.auditService.listEvidence()
      assert.equal(restoredAlerts.body.data.length, 3)
      assert.equal(restoredEvidence.length, 3)
      assert.ok(
        restoredAlerts.body.data.every(
          (alert) =>
            alert.evidenceIds.length === 1 &&
            restoredEvidence.some(
              (item) =>
                item.alertId === alert.id && item.id === alert.evidenceIds[0],
            ),
        ),
      )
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
  assert.throws(() => createApp({ preparedDemoServices: null }), TypeError)
})

test('integrated demo rejects incomplete services rather than using defaults', async () => {
  const { services } = await createSeededDemoServices()
  assert.doesNotThrow(() => createApp({ demo: true }))
  assert.throws(
    () => createApp({ demo: true, preparedDemoServices: null }),
    /Incomplete integrated demo composition/,
  )
  assert.doesNotThrow(() =>
    createApp({ demo: true, preparedDemoServices: services }),
  )
  for (const name of [
    'purchaseService',
    'supplierService',
    'alertsService',
    'auditService',
    'dashboardService',
  ]) {
    assert.throws(
      () =>
        createApp({
          demo: true,
          preparedDemoServices: { ...services, [name]: undefined },
        }),
      /Incomplete integrated demo composition/,
    )
  }
  assert.throws(
    () =>
      createApp({
        demo: true,
        preparedDemoServices: {
          ...services,
          alertsService: {
            ...services.alertsService,
            getReviewQueueSnapshot: null,
          },
        },
      }),
    /Incomplete integrated demo composition: alertsService/,
  )
  assert.throws(
    () =>
      createApp({
        demo: true,
        preparedDemoServices: {
          ...services,
          auditService: { ...services.auditService, listAuditEvents: null },
        },
      }),
    /Incomplete integrated demo composition/,
  )
  assert.throws(
    () =>
      createApp({
        demo: true,
        preparedDemoServices: { ...services, supplierService: undefined },
        supplierService: {},
      }),
    TypeError,
  )
})

test('the HTTP controller reuses the evidence projection from the prepared alert service', async () => {
  const { services } = await createSeededDemoServices()
  const initialAlerts = await services.alertsService.listAlerts()
  const initialEvents = await services.auditService.listAuditEvents()
  const server = await listen(
    createApp({
      demo: true,
      preparedDemoServices: {
        ...services,
        auditService: {
          ...services.auditService,
          async listEvidence() {
            assert.fail(
              'The HTTP controller must not read evidence a second time.',
            )
          },
        },
      },
    }),
  )
  try {
    const review = await request(
      server.base,
      `/api/alerts/${initialAlerts[0].id}/reviews`,
      'POST',
      {
        actorId: 'USR-001',
        decision: 'acknowledged',
        justification: 'Vínculos conferidos na revisão.',
      },
    )
    assert.equal(review.status, 200)
    assert.equal(review.body.data.alert.status, 'Reviewed')
    assert.deepEqual(
      review.body.data.alert.evidenceIds,
      initialAlerts[0].evidenceIds,
    )
    assert.equal(
      (await services.auditService.listAuditEvents()).length,
      initialEvents.length + 1,
    )
    assert.equal((await services.auditService.listEvidence()).length, 3)
    assert.equal(
      (await services.alertsService.peekNextAlert()).id,
      initialAlerts[1].id,
    )
    const duplicate = await request(
      server.base,
      `/api/alerts/${initialAlerts[0].id}/reviews`,
      'POST',
      {
        actorId: 'USR-001',
        decision: 'acknowledged',
        justification: 'Tentativa repetida.',
      },
    )
    assert.equal(duplicate.status, 409)
    assert.equal(
      (await services.auditService.listAuditEvents()).length,
      initialEvents.length + 1,
    )
  } finally {
    await server.close()
  }
})

test('official demo API accepts an assessment after the operational clock advances', async () => {
  const initialTime = new Date('2026-12-05T12:00:00.000Z')
  let currentTime = new Date(initialTime)
  const { services, ids } = await createSeededDemoServices({
    now: initialTime,
    clock: () => currentTime,
  })
  const server = await listen(
    createApp({ demo: true, preparedDemoServices: services }),
  )
  try {
    currentTime = new Date(initialTime.getTime() + 2 * 86400000)
    const result = await request(
      server.base,
      `/api/suppliers/${ids.supplierIds.nexora}/security-assessments`,
      'POST',
      {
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
      },
    )
    assert.equal(result.status, 201)
    assert.equal(result.body.data.assessments.length, 2)
  } finally {
    await server.close()
  }
})
