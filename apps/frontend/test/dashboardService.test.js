import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

let vite
let getDashboardSummary
let dashboardDemoData
let fetchOpenAlerts

before(async () => {
  vite = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    logLevel: 'silent',
    server: { middlewareMode: true },
    appType: 'custom',
  })
  ;({ getDashboardSummary } = await vite.ssrLoadModule(
    '/src/features/dashboard/services/dashboardService.js',
  ))
  ;({ dashboardDemoData } = await vite.ssrLoadModule(
    '/src/features/dashboard/data/dashboardDemoData.js',
  ))
  ;({ fetchOpenAlerts } = await vite.ssrLoadModule(
    '/src/features/alerts/services/alertsApi.js',
  ))
})

after(() => vite?.close())

test('consulta a API por padrão e propaga o sinal de cancelamento', async (t) => {
  const data = { ...dashboardDemoData, source: 'memory-demo' }
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ data }),
  )
  const controller = new AbortController()
  assert.deepEqual(
    await getDashboardSummary({ signal: controller.signal }),
    data,
  )
  const [url, options] = fetch.mock.calls[0].arguments
  assert.ok(url.pathname.endsWith('/dashboard/summary'))
  controller.abort()
  assert.equal(options.signal.aborted, true)
  assert.equal(options.signal.reason, controller.signal.reason)
})

test('a consulta isolada do popover solicita apenas alertas abertos', async (t) => {
  const data = dashboardDemoData.recentOpenAlerts
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ data }),
  )
  assert.deepEqual(await fetchOpenAlerts(), data)
  const [url] = fetch.mock.calls[0].arguments
  assert.ok(url.pathname.endsWith('/alerts'))
  assert.equal(url.searchParams.get('status'), 'Open')
  assert.equal(fetch.mock.callCount(), 1)
})

test('falhas de rede, modo indisponível e envelopes inválidos jamais selecionam a fixture', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('unreachable')
  })
  await assert.rejects(getDashboardSummary(), { code: 'NETWORK_ERROR' })
  fetch.mock.mockImplementation(async () =>
    Response.json(
      {
        error: { code: 'DASHBOARD_UNAVAILABLE', message: 'Unavailable' },
      },
      { status: 503 },
    ),
  )
  await assert.rejects(getDashboardSummary(), {
    code: 'DASHBOARD_UNAVAILABLE',
    status: 503,
  })
  fetch.mock.mockImplementation(async () =>
    Response.json({ data: { source: 'memory-demo' } }),
  )
  await assert.rejects(getDashboardSummary(), { code: 'UNEXPECTED_RESPONSE' })
  fetch.mock.mockImplementation(async () =>
    Response.json({
      data: {
        ...dashboardDemoData,
        source: 'memory-demo',
        recentOpenAlerts: [null],
      },
    }),
  )
  await assert.rejects(getDashboardSummary(), { code: 'UNEXPECTED_RESPONSE' })
  assert.equal(fetch.mock.callCount(), 4)
})

test('a fixture só é lida por seleção explícita e não consulta a API', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', () => {
    throw new Error('Unexpected API request in fixture mode.')
  })
  assert.deepEqual(
    await getDashboardSummary({ source: 'fixture' }),
    dashboardDemoData,
  )
  assert.equal(fetch.mock.callCount(), 0)
})
