import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { createServer } from 'vite'
import {
  alertResultsUrl,
  formatPendingAmount,
  severityDistribution,
} from '../src/features/dashboard/services/dashboardPresentation.js'

let vite
let getDashboardSummary
let dashboardDemoData
let fetchOpenAlerts
let fetchNextAlert
let fetchReviewQueueSnapshot
let applyVisualAlertFilters
let getReviewQueueErrorMessage
let DashboardPage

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
  ;({ fetchOpenAlerts, fetchNextAlert, fetchReviewQueueSnapshot } =
    await vite.ssrLoadModule('/src/features/alerts/services/alertsApi.js'))
  ;({ applyVisualAlertFilters, getReviewQueueErrorMessage } =
    await vite.ssrLoadModule('/src/features/alerts/utils/alertPresentation.js'))
  ;({ DashboardPage } = await vite.ssrLoadModule(
    '/src/features/dashboard/pages/DashboardPage.jsx',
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

test('replica a contagem e a cabeça da fila a partir de uma única resposta e rejeita recortes inconsistentes', async (t) => {
  const alert = dashboardDemoData.recentOpenAlerts[0]
  let data = { count: 2, head: alert }
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ data }),
  )
  assert.deepEqual(await fetchReviewQueueSnapshot(), data)
  assert.equal(fetch.mock.callCount(), 1)
  assert.ok(
    fetch.mock.calls[0].arguments[0].pathname.endsWith(
      '/alerts/queue/snapshot',
    ),
  )

  data = { count: 0, head: null }
  assert.deepEqual(await fetchReviewQueueSnapshot(), data)
  data = { count: 0, head: alert }
  await assert.rejects(fetchReviewQueueSnapshot(), {
    code: 'UNEXPECTED_RESPONSE',
  })
  data = { count: 1, head: null }
  await assert.rejects(fetchReviewQueueSnapshot(), {
    code: 'UNEXPECTED_RESPONSE',
  })

  fetch.mock.mockImplementation(async () => Response.json({ data: alert }))
  assert.deepEqual(await fetchNextAlert(), alert)
  assert.ok(
    fetch.mock.calls.at(-1).arguments[0].pathname.endsWith('/alerts/next'),
  )
})

test('a consulta compartilhada da fila distingue vazio confirmado, rota ausente e resposta inválida', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json(
      {
        error: {
          code: 'NOT_FOUND',
          message: 'Nenhum alerta pendente.',
          details: { reason: 'ALERT_QUEUE_EMPTY' },
        },
      },
      { status: 404 },
    ),
  )
  assert.equal(await fetchNextAlert(), null)

  for (const [status, code, message, feedback] of [
    [404, 'NOT_FOUND', 'Route not found.', /rota da fila/],
    [404, 'NOT_FOUND', 'No pending alerts in the FIFO queue.', /rota da fila/],
    [503, 'SUPABASE_UNAVAILABLE', 'Service unavailable.', /serviço da fila/],
  ]) {
    fetch.mock.mockImplementation(async () =>
      Response.json({ error: { code, message } }, { status }),
    )
    await assert.rejects(fetchNextAlert(), (error) => {
      assert.equal(error.status, status)
      assert.equal(error.code, code)
      assert.match(getReviewQueueErrorMessage(error), feedback)
      return true
    })
  }

  fetch.mock.mockImplementation(async () => Response.json({ data: null }))
  await assert.rejects(fetchNextAlert(), { code: 'UNEXPECTED_RESPONSE' })

  fetch.mock.mockImplementation(async () =>
    Response.json({ error: { code: 'PERSISTENCE_ERROR' } }, { status: 500 }),
  )
  await assert.rejects(fetchNextAlert(), { code: 'PERSISTENCE_ERROR' })
})

test('a fila apresenta falhas de comunicação e tempo limite como erros recuperáveis', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('unreachable')
  })
  await assert.rejects(fetchNextAlert(), (error) => {
    assert.equal(error.code, 'NETWORK_ERROR')
    assert.match(getReviewQueueErrorMessage(error), /Falha de comunicação/)
    return true
  })
  assert.match(
    getReviewQueueErrorMessage({ code: 'REQUEST_TIMEOUT' }),
    /não respondeu a tempo/,
  )
})

test('formata centavos sem arredondar e monta recortes a partir dos campos da API', () => {
  assert.equal(
    formatPendingAmount('10000000000000001').replace(/\s+/g, ' '),
    'R$ 100.000.000.000.000,01',
  )
  assert.equal(formatPendingAmount('0').replace(/\s+/g, ' '), 'R$ 0,00')
  const counts = {
    ...dashboardDemoData.alerts.bySeverity,
    high: { total: 3, open: 1 },
  }
  assert.equal(
    severityDistribution(counts, 'total').find(
      ({ severity }) => severity === 'high',
    ).count,
    3,
  )
  assert.equal(
    severityDistribution(counts, 'open').find(
      ({ severity }) => severity === 'high',
    ).count,
    1,
  )
  assert.equal(
    alertResultsUrl({ scope: 'open', policy: 'R02', severity: 'high' }),
    '/alertas?aba=todos&status=Open&politica=R02&severidade=high',
  )
  assert.equal(
    alertResultsUrl({ scope: 'total', policy: 'custom' }),
    '/alertas?aba=todos&politica=custom',
  )
})

test('o link da matriz combina política exata, severidade e estado sem substituir a busca textual', () => {
  const base = dashboardDemoData.recentOpenAlerts[0]
  const alerts = [
    { ...base, id: 'FIRST', policyCode: 'CUSTOM' },
    { ...base, id: 'SECOND', policyCode: 'CUSTOM-EXT' },
    { ...base, id: 'THIRD', policyCode: 'CUSTOM', status: 'Reviewed' },
    { ...base, id: 'FOURTH', policyCode: 'CUSTOM', severity: 'critical' },
  ]
  const { searchParams } = new URL(
    alertResultsUrl({ scope: 'open', policy: 'CUSTOM', severity: 'high' }),
    'http://localhost',
  )
  assert.deepEqual(
    applyVisualAlertFilters(alerts, {
      tab: searchParams.get('aba'),
      policy: searchParams.get('politica'),
      severity: searchParams.get('severidade'),
      status: searchParams.get('status'),
    }).map(({ id }) => id),
    ['FIRST'],
  )
  assert.equal(searchParams.get('busca'), null)
  assert.equal(applyVisualAlertFilters(alerts, { search: 'CUSTOM' }).length, 4)
})

test('controles de aba mantêm os painéis durante carregamento, erro e recuperação', () => {
  for (const [dashboard, panelText] of [
    [{ status: 'loading' }, 'Carregando dashboard'],
    [{ status: 'error' }, 'Não foi possível carregar o dashboard'],
    [{ status: 'success', data: dashboardDemoData }, 'Fila de revisão FIFO'],
  ]) {
    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: ['/dashboard?aba=atividade'] },
        createElement(
          Routes,
          null,
          createElement(
            Route,
            { element: createElement(Outlet, { context: { dashboard } }) },
            createElement(Route, {
              path: '/dashboard',
              element: createElement(DashboardPage),
            }),
          ),
        ),
      ),
    )
    const tabs = [...html.matchAll(/<button[^>]*role="tab"[^>]*>/g)]
    assert.equal(tabs.length, 3)
    for (const [tab] of tabs) {
      const [, id] = tab.match(/aria-controls="([^"]+)"/)
      const panel = html
        .match(/<div[^>]*role="tabpanel"[^>]*>/g)
        ?.find((tag) => tag.includes(`id="${id}"`))
      assert.ok(panel, id)
      if (tab.includes('aria-selected="true"')) {
        assert.match(id, /atividade$/)
        const content = html.slice(html.indexOf(panel) + panel.length)
        assert.ok(content.split('role="tabpanel"')[0].includes(panelText))
      }
    }
  }
})
