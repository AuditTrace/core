import assert from 'node:assert/strict'
import { after, afterEach, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { validateApiBaseUrl } from '../scripts/validateApiBaseUrl.mjs'

const frontendRoot = fileURLToPath(new URL('..', import.meta.url))
const previousApiBaseUrl = process.env.VITE_API_BASE_URL
const originalFetch = globalThis.fetch
const originalLocation = globalThis.location
let vite
let apiClient
let ApiError
let doesRouteRequireApi
let waitForApiReady

before(async () => {
  process.env.VITE_API_BASE_URL = '/api'
  vite = await createServer({
    root: frontendRoot,
    configFile: `${frontendRoot}/vite.config.js`,
    logLevel: 'silent',
    server: { middlewareMode: true },
    appType: 'custom',
  })
  ;({ apiClient, ApiError } = await vite.ssrLoadModule(
    '/src/shared/api/apiClient.js',
  ))
  ;({ doesRouteRequireApi, waitForApiReady } = await vite.ssrLoadModule(
    '/src/shared/api/apiReadiness.js',
  ))
  globalThis.location = { origin: 'http://localhost:5173' }
})

after(async () => {
  await vite?.close()
  globalThis.fetch = originalFetch
  if (originalLocation === undefined) {
    delete globalThis.location
  } else {
    globalThis.location = originalLocation
  }
  if (previousApiBaseUrl === undefined) {
    delete process.env.VITE_API_BASE_URL
  } else {
    process.env.VITE_API_BASE_URL = previousApiBaseUrl
  }
})

afterEach(() => {
  globalThis.fetch = originalFetch
})

test('normalizes success envelopes and composes query parameters', async () => {
  let requestedUrl
  let requestOptions
  globalThis.fetch = async (url, options) => {
    requestedUrl = new URL(url)
    requestOptions = options
    return new Response(JSON.stringify({ data: [{ id: 'PO-1042' }] }), {
      status: 200,
    })
  }

  const data = await apiClient.get('/purchases', {
    query: { status: 'pending', tag: ['a', 'b'], ignored: null },
  })

  assert.deepEqual(data, [{ id: 'PO-1042' }])
  assert.equal(requestedUrl.pathname, '/api/purchases')
  assert.equal(requestedUrl.searchParams.get('status'), 'pending')
  assert.deepEqual(requestedUrl.searchParams.getAll('tag'), ['a', 'b'])
  assert.equal(requestedUrl.searchParams.has('ignored'), false)
  assert.equal(requestOptions.method, 'GET')
})

test('sends JSON bodies and honors configured headers', async () => {
  let requestOptions
  globalThis.fetch = async (_url, options) => {
    requestOptions = options
    return new Response(JSON.stringify({ data: { created: true } }), {
      status: 201,
    })
  }

  const result = await apiClient.post(
    '/purchases',
    { amountCents: 100 },
    { headers: { 'x-request-id': 'req-1' } },
  )

  assert.deepEqual(result, { created: true })
  assert.equal(requestOptions.method, 'POST')
  assert.equal(requestOptions.headers.get('content-type'), 'application/json')
  assert.equal(requestOptions.headers.get('x-request-id'), 'req-1')
  assert.deepEqual(JSON.parse(requestOptions.body), { amountCents: 100 })
})

test('returns null for HTTP 204 and empty success bodies', async () => {
  globalThis.fetch = async () => new Response(null, { status: 204 })
  assert.equal(await apiClient.delete('/purchases/PO-1042'), null)

  globalThis.fetch = async () => new Response(null, { status: 200 })
  assert.equal(await apiClient.get('/empty'), null)
})

test('normalizes API error envelopes', async () => {
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        error: {
          code: 'CONFLICT',
          message: 'The operation conflicts with the current state.',
          details: [{ field: 'status' }],
        },
      }),
      { status: 409 },
    )

  await assert.rejects(apiClient.patch('/purchases/PO-1042', {}), (error) => {
    assert.ok(error instanceof ApiError)
    assert.equal(error.code, 'CONFLICT')
    assert.equal(error.status, 409)
    assert.deepEqual(error.details, [{ field: 'status' }])
    return true
  })
})

test('classifies malformed and unexpected response envelopes', async () => {
  globalThis.fetch = async () => new Response('not-json', { status: 200 })
  await assert.rejects(apiClient.get('/bad-json'), {
    code: 'UNEXPECTED_RESPONSE',
    status: 200,
  })

  globalThis.fetch = async () =>
    new Response(JSON.stringify({ result: 'missing data envelope' }), {
      status: 200,
    })
  await assert.rejects(apiClient.get('/bad-envelope'), {
    code: 'UNEXPECTED_RESPONSE',
    status: 200,
  })
})

test('classifies network failures', async () => {
  globalThis.fetch = async () => {
    throw new TypeError('network details')
  }

  await assert.rejects(apiClient.get('/offline'), (error) => {
    assert.ok(error instanceof ApiError)
    assert.equal(error.code, 'NETWORK_ERROR')
    assert.equal(error.status, null)
    assert.doesNotMatch(error.message, /network details/)
    return true
  })
})

test('classifies cancellation before a response', async () => {
  const controller = new AbortController()
  controller.abort()
  globalThis.fetch = async () => {
    throw new DOMException('Aborted', 'AbortError')
  }

  await assert.rejects(
    apiClient.get('/cancel-before-response', { signal: controller.signal }),
    { code: 'REQUEST_ABORTED' },
  )
})

test('classifies cancellation while reading the response body', async () => {
  const controller = new AbortController()
  const response = new Response(null, { status: 200 })
  Object.defineProperty(response, 'text', {
    value: () =>
      new Promise((_resolve, reject) => {
        controller.signal.addEventListener(
          'abort',
          () => reject(new DOMException('Aborted', 'AbortError')),
          { once: true },
        )
      }),
  })
  globalThis.fetch = async () => response

  const pendingRequest = apiClient.get('/cancel-during-body', {
    signal: controller.signal,
  })
  setTimeout(() => controller.abort(), 0)

  await assert.rejects(pendingRequest, { code: 'REQUEST_ABORTED' })
})

test('ends a read that never responds and allows a subsequent request', async () => {
  globalThis.fetch = async (_url, { signal }) =>
    new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), {
        once: true,
      })
    })
  const keepAlive = setTimeout(() => {}, 250)
  try {
    await assert.rejects(apiClient.get('/stalled', { timeoutMs: 10 }), {
      code: 'REQUEST_TIMEOUT',
    })
  } finally {
    clearTimeout(keepAlive)
  }
  globalThis.fetch = async () => Response.json({ data: 'retry' })
  assert.equal(await apiClient.get('/stalled', { timeoutMs: 100 }), 'retry')
})

test('discard a late response after a new request replaces the old one', async () => {
  const controller = new AbortController()
  const first = Promise.withResolvers()
  globalThis.fetch = async () => first.promise
  const original = apiClient.get('/summary', {
    signal: controller.signal,
    timeoutMs: 8000,
  })
  const canceled = assert.rejects(original, { code: 'REQUEST_ABORTED' })
  controller.abort()

  globalThis.fetch = async () => Response.json({ data: 'new' })
  assert.equal(await apiClient.get('/summary', { timeoutMs: 100 }), 'new')
  first.resolve(Response.json({ data: 'outdated' }))
  await canceled
})

test('the deadline also applies to a response body that never completes', async () => {
  globalThis.fetch = async (_url, { signal }) => ({
    status: 200,
    text: () =>
      new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), {
          once: true,
        })
      }),
  })
  const keepAlive = setTimeout(() => {}, 250)
  try {
    await assert.rejects(apiClient.get('/stalled-body', { timeoutMs: 10 }), {
      code: 'REQUEST_TIMEOUT',
    })
  } finally {
    clearTimeout(keepAlive)
  }
})

test('waitForApiReady retries transient failures on /health until API responds', async () => {
  let attempts = 0
  globalThis.fetch = async (url) => {
    assert.equal(new URL(url).pathname, '/api/health')
    attempts += 1
    if (attempts < 3) {
      return new Response(
        JSON.stringify({
          error: { code: 'SERVICE_STARTING', message: 'Waking up' },
        }),
        { status: 503 },
      )
    }
    return Response.json({ data: { status: 'ok' } })
  }

  const health = await waitForApiReady({
    deadlineMs: 500,
    attemptTimeoutMs: 100,
    retryDelayMs: 5,
  })
  assert.deepEqual(health, { status: 'ok' })
  assert.equal(attempts, 3)
})

test('waitForApiReady stops after total deadline expires', async () => {
  globalThis.fetch = async () => {
    throw new TypeError('connect ECONNREFUSED')
  }

  await assert.rejects(
    waitForApiReady({
      deadlineMs: 40,
      attemptTimeoutMs: 20,
      retryDelayMs: 10,
    }),
    { code: 'NETWORK_ERROR' },
  )
})

test('waitForApiReady does not retry 4xx errors', async () => {
  let attempts = 0
  globalThis.fetch = async () => {
    attempts += 1
    return new Response(
      JSON.stringify({ error: { code: 'NOT_FOUND', message: 'Missing' } }),
      { status: 404 },
    )
  }

  await assert.rejects(
    waitForApiReady({
      deadlineMs: 500,
      attemptTimeoutMs: 100,
      retryDelayMs: 5,
    }),
    { code: 'NOT_FOUND', status: 404 },
  )
  assert.equal(attempts, 1)
})

test('waitForApiReady only accepts /health payloads with status ok', async () => {
  let step = 0
  globalThis.fetch = async () => {
    step += 1
    if (step === 1) return new Response(null, { status: 204 })
    if (step === 2) return new Response(null, { status: 200 })
    if (step === 3) {
      return Response.json({ data: { status: 'starting' } })
    }
    return Response.json({ data: { status: 'ok' } })
  }

  const health = await waitForApiReady({
    deadlineMs: 500,
    attemptTimeoutMs: 100,
    retryDelayMs: 5,
  })
  assert.deepEqual(health, { status: 'ok' })
  assert.equal(step, 4)
})

test('waitForApiReady retries RESPONSE_READ_ERROR during health polling', async () => {
  let attempts = 0
  const health = await waitForApiReady({
    deadlineMs: 500,
    attemptTimeoutMs: 100,
    retryDelayMs: 5,
    checkHealth: async () => {
      attempts += 1
      if (attempts === 1) {
        throw new ApiError({
          code: 'RESPONSE_READ_ERROR',
          message: 'Stream truncated',
          status: 200,
        })
      }
      return { status: 'ok' }
    },
  })
  assert.deepEqual(health, { status: 'ok' })
  assert.equal(attempts, 2)
})

test('validateApiBaseUrl accepts strict https /api URLs and rejects invalid forms', () => {
  assert.equal(
    validateApiBaseUrl('https://audittrace-api.onrender.com/api'),
    'https://audittrace-api.onrender.com/api',
  )
  assert.equal(
    validateApiBaseUrl('https://api.example.com:8443/api'),
    'https://api.example.com:8443/api',
  )

  const invalidUrls = [
    undefined,
    '',
    '   ',
    ' https://api.example.com/api',
    'https://api.example.com/api ',
    'https://api.example.com/\tapi',
    'https://api.example.com/api\n',
    'https:api.example.com/api',
    'http://api.example.com/api',
    '/api',
    'api.example.com/api',
    'https:///api',
    'https://user:pass@api.example.com/api',
    'https://user@api.example.com/api',
    'https://@api.example.com/api',
    'https://api.example.com/api?',
    'https://api.example.com/api?foo=1',
    'https://api.example.com/api#',
    'https://api.example.com/api#hash',
    'https://api.example.com\\api',
    'https://api.example.com/foo/../api',
    'https://api.example.com/./api',
    'https://api.example.com//api',
    'https://api.example.com/api/',
    'https://api.example.com/API',
    'https://api.example.com',
    'https://api.example.com/',
    'https://api.example.com/api/v1',
  ]

  for (const invalidUrl of invalidUrls) {
    assert.throws(
      () => validateApiBaseUrl(invalidUrl),
      { name: 'Error' },
      `Expected rejection for ${String(invalidUrl)}`,
    )
  }
})

test('doesRouteRequireApi preserves isolated previews and independent demo modes', () => {
  assert.equal(
    doesRouteRequireApi({
      pathname: '/compras',
      search: '',
      isIsolatedPurchasesDemo: true,
    }),
    false,
  )
  assert.equal(
    doesRouteRequireApi({
      pathname: '/compras',
      search: '',
      isIsolatedPurchasesDemo: false,
    }),
    true,
  )
  assert.equal(
    doesRouteRequireApi({ pathname: '/auditoria', search: '' }),
    false,
  )
  assert.equal(
    doesRouteRequireApi({ pathname: '/auditoria', search: '?fonte=api' }),
    true,
  )
  assert.equal(
    doesRouteRequireApi({ pathname: '/alertas', search: '?fonte=demo' }),
    false,
  )
  assert.equal(
    doesRouteRequireApi({
      pathname: '/politicas-e-padroes',
      search: '?fonte=demo',
    }),
    false,
  )
  assert.equal(
    doesRouteRequireApi({ pathname: '/politicas-e-padroes', search: '' }),
    true,
  )
  assert.equal(
    doesRouteRequireApi({ pathname: '/dashboard', search: '?fonte=demo' }),
    false,
  )
  assert.equal(
    doesRouteRequireApi({ pathname: '/fornecedores', search: '' }),
    true,
  )
  assert.equal(
    doesRouteRequireApi({ pathname: '/inexistente', search: '' }),
    false,
  )
})
