import assert from 'node:assert/strict'
import { once } from 'node:events'
import { after, before, test } from 'node:test'
import app, { createApp } from '../src/app.js'
import {
  apiErrorHandler,
  createApiError,
  sendSuccess,
} from '../src/shared/http/apiResponses.js'

let server
let apiBaseUrl
let importSequence = 0

before(async () => {
  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  apiBaseUrl = `http://127.0.0.1:${server.address().port}/api`
})

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
})

async function withSupabaseEnvironment(configuration, callback) {
  const names = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']
  const previous = Object.fromEntries(
    names.map((name) => [name, process.env[name]]),
  )

  for (const name of names) {
    delete process.env[name]
  }

  if (configuration.url !== undefined) {
    process.env.SUPABASE_URL = configuration.url
  }
  if (configuration.key !== undefined) {
    process.env.SUPABASE_SERVICE_ROLE_KEY = configuration.key
  }

  try {
    const moduleUrl = `../src/config/supabase.js?test=${importSequence++}`
    const { getSupabaseClient } = await import(moduleUrl)
    await callback(getSupabaseClient)
  } finally {
    for (const name of names) {
      if (previous[name] === undefined) {
        delete process.env[name]
      } else {
        process.env[name] = previous[name]
      }
    }
  }
}

function mockResponse() {
  return {
    statusCode: undefined,
    body: undefined,
    status(statusCode) {
      this.statusCode = statusCode
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
}

test('Supabase is unavailable when environment variables are absent', async () => {
  await withSupabaseEnvironment({}, (getSupabaseClient) => {
    assert.throws(getSupabaseClient, (error) => {
      assert.equal(error.code, 'SUPABASE_UNAVAILABLE')
      assert.equal(error.statusCode, 503)
      assert.doesNotMatch(error.message, /SUPABASE_SERVICE_ROLE_KEY/)
      return true
    })
  })
})

test('Supabase accepts HTTPS remote URLs and reuses its client', async () => {
  await withSupabaseEnvironment(
    { url: 'https://project.example.test', key: 'test-service-role-key' },
    (getSupabaseClient) => {
      const client = getSupabaseClient()
      assert.ok(client)
      assert.strictEqual(getSupabaseClient(), client)
    },
  )
})

test('Supabase accepts HTTP only for loopback hosts', async () => {
  for (const url of [
    'http://localhost:54321',
    'http://127.0.0.2:54321',
    'http://[::1]:54321',
  ]) {
    await withSupabaseEnvironment(
      { url, key: 'test-service-role-key' },
      (getSupabaseClient) => assert.ok(getSupabaseClient()),
    )
  }
})

test('Supabase rejects HTTP remote and malformed URLs without exposing credentials', async () => {
  for (const url of ['http://database.example.test', 'not-a-url']) {
    await withSupabaseEnvironment(
      { url, key: 'do-not-expose-this-key' },
      (getSupabaseClient) => {
        assert.throws(getSupabaseClient, (error) => {
          assert.equal(error.code, 'SUPABASE_UNAVAILABLE')
          assert.equal(error.statusCode, 503)
          assert.doesNotMatch(error.message, /do-not-expose-this-key/)
          return true
        })
      },
    )
  }
})

test('success and error helpers produce the documented envelopes', () => {
  const success = mockResponse()
  sendSuccess(success, { id: 'PO-1042' }, 201)
  assert.equal(success.statusCode, 201)
  assert.deepEqual(success.body, { data: { id: 'PO-1042' } })

  const apiError = createApiError(
    'VALIDATION_ERROR',
    'The request is invalid.',
    {
      details: [{ field: 'amountCents' }],
    },
  )
  const failure = mockResponse()
  apiErrorHandler(apiError, {}, failure, assert.fail)
  assert.equal(failure.statusCode, 400)
  assert.deepEqual(failure.body, {
    error: {
      code: 'VALIDATION_ERROR',
      message: 'The request is invalid.',
      details: [{ field: 'amountCents' }],
    },
  })
})

test('known API codes use contract statuses and explicit status overrides are preserved', () => {
  const cases = [
    ['VALIDATION_ERROR', 400],
    ['NOT_FOUND', 404],
    ['CONFLICT', 409],
    ['SELF_APPROVAL_FORBIDDEN', 409],
    ['PERSISTENCE_ERROR', 500],
    ['INTERNAL_ERROR', 500],
    ['SUPABASE_UNAVAILABLE', 503],
  ]

  for (const [code, status] of cases) {
    assert.equal(createApiError(code, 'Safe message.').statusCode, status)
  }

  assert.equal(
    createApiError('NOT_FOUND', 'Safe message.', { status: 410 }).statusCode,
    410,
  )
})

test('unknown API codes default to a generic server error', () => {
  const error = createApiError(
    'UNRECOGNIZED_CODE',
    'Sensitive database detail.',
    {
      details: { credential: 'secret' },
    },
  )
  const response = mockResponse()

  apiErrorHandler(error, {}, response, assert.fail)

  assert.equal(response.statusCode, 500)
  assert.deepEqual(response.body, {
    error: { code: 'INTERNAL_ERROR', message: 'Internal server error.' },
  })
})

test('unexpected errors are returned as generic internal errors', () => {
  const response = mockResponse()

  apiErrorHandler(
    new Error('SQL and credentials must stay private'),
    {},
    response,
    assert.fail,
  )

  assert.equal(response.statusCode, 500)
  assert.deepEqual(response.body, {
    error: { code: 'INTERNAL_ERROR', message: 'Internal server error.' },
  })
})

test('invalid exposed statuses are returned as generic internal errors', () => {
  const response = mockResponse()
  const error = Object.assign(new Error('Unsafe status'), {
    code: 'NOT_FOUND',
    statusCode: 200,
    publicMessage: 'Unsafe status',
    expose: true,
  })

  apiErrorHandler(error, {}, response, assert.fail)

  assert.equal(response.statusCode, 500)
  assert.deepEqual(response.body, {
    error: { code: 'INTERNAL_ERROR', message: 'Internal server error.' },
  })
})

test('health check uses the success envelope', async () => {
  const response = await fetch(`${apiBaseUrl}/health`)

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    data: {
      status: 'ok',
      message: 'AuditTrace API is operational',
    },
  })
})

test('unknown routes and invalid JSON use standardized error envelopes', async () => {
  const missingRoute = await fetch(`${apiBaseUrl}/unknown`)
  assert.equal(missingRoute.status, 404)
  assert.deepEqual(await missingRoute.json(), {
    error: { code: 'NOT_FOUND', message: 'Route not found.' },
  })

  const invalidJson = await fetch(`${apiBaseUrl}/health`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{',
  })
  assert.equal(invalidJson.status, 400)
  assert.deepEqual(await invalidJson.json(), {
    error: {
      code: 'INVALID_JSON',
      message: 'Request body contains invalid JSON.',
    },
  })
})

test('CORS middleware allows configured origins and omits disallowed origins', async () => {
  const corsApp = createApp({
    corsOrigins: 'https://audittrace.github.io, http://localhost:5173/',
  })
  const emptyCorsApp = createApp({
    corsOrigins: '',
  })
  const corsServer = corsApp.listen(0, '127.0.0.1')
  const emptyCorsServer = emptyCorsApp.listen(0, '127.0.0.1')
  await Promise.all([
    once(corsServer, 'listening'),
    once(emptyCorsServer, 'listening'),
  ])
  const corsBaseUrl = `http://127.0.0.1:${corsServer.address().port}/api`
  const emptyCorsBaseUrl = `http://127.0.0.1:${emptyCorsServer.address().port}/api`

  try {
    const preflight = await fetch(`${corsBaseUrl}/health`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://audittrace.github.io' },
    })
    assert.equal(preflight.status, 204)
    assert.equal(
      preflight.headers.get('access-control-allow-origin'),
      'https://audittrace.github.io',
    )
    assert.equal(
      preflight.headers.get('access-control-allow-methods'),
      'GET, POST, PATCH, PUT, DELETE, OPTIONS',
    )
    assert.equal(
      preflight.headers.get('access-control-allow-headers'),
      'Content-Type, Accept',
    )
    assert.equal(
      preflight.headers.get('access-control-expose-headers'),
      'X-AuditTrace-Persistence',
    )
    assert.match(preflight.headers.get('vary') ?? '', /\bOrigin\b/i)

    const allowedGet = await fetch(`${corsBaseUrl}/health`, {
      headers: { Origin: 'http://localhost:5173' },
    })
    assert.equal(allowedGet.status, 200)
    assert.equal(
      allowedGet.headers.get('access-control-allow-origin'),
      'http://localhost:5173',
    )

    const noOriginGet = await fetch(`${corsBaseUrl}/health`)
    assert.equal(noOriginGet.status, 200)
    assert.equal(noOriginGet.headers.get('access-control-allow-origin'), null)
    assert.match(noOriginGet.headers.get('vary') ?? '', /\bOrigin\b/i)

    const disallowedPreflight = await fetch(`${corsBaseUrl}/health`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://untrusted.example' },
    })
    assert.equal(disallowedPreflight.status, 204)
    assert.equal(
      disallowedPreflight.headers.get('access-control-allow-origin'),
      null,
    )

    const disallowedGet = await fetch(`${corsBaseUrl}/health`, {
      headers: { Origin: 'https://untrusted.example' },
    })
    assert.equal(disallowedGet.status, 200)
    assert.equal(disallowedGet.headers.get('access-control-allow-origin'), null)

    const emptyCorsGet = await fetch(`${emptyCorsBaseUrl}/health`, {
      headers: { Origin: 'https://audittrace.github.io' },
    })
    assert.equal(emptyCorsGet.status, 200)
    assert.equal(emptyCorsGet.headers.get('access-control-allow-origin'), null)
    assert.doesNotMatch(emptyCorsGet.headers.get('vary') ?? '', /\bOrigin\b/i)
  } finally {
    await Promise.all([
      new Promise((resolve, reject) => {
        corsServer.close((error) => (error ? reject(error) : resolve()))
      }),
      new Promise((resolve, reject) => {
        emptyCorsServer.close((error) => (error ? reject(error) : resolve()))
      }),
    ])
  }
})
