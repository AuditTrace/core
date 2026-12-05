import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import {
  demoPolicies,
  filterPolicies,
} from '../src/features/policies/data/policyCatalog.js'

let vite
let getPolicies

before(async () => {
  vite = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    logLevel: 'silent',
    server: { middlewareMode: true },
    appType: 'custom',
  })
  ;({ getPolicies } = await vite.ssrLoadModule(
    '/src/features/policies/services/policyService.js',
  ))
})

after(async () => {
  await vite?.close()
})

const sample = {
  code: 'R02',
  name: 'Segregação de funções na API',
  description: 'Revisado na API',
  iso27001Reference: 'ISO/IEC 27001:2022 A.5.3 (catálogo da API)',
  active: false,
}

function assertEnrichedPolicy(policy, apiPolicy) {
  assert.deepEqual(
    Object.fromEntries(Object.keys(apiPolicy).map((key) => [key, policy[key]])),
    apiPolicy,
  )
  assert.equal(policy.module, 'compras')
  assert.equal(policy.severity, 'critical')
}

test('combines accent-insensitive search and module filters', () => {
  assert.deepEqual(
    filterPolicies(demoPolicies, '  r03 SEGURANCA ', 'fornecedores').map(
      ({ code }) => code,
    ),
    ['R03'],
  )
  assert.deepEqual(filterPolicies(demoPolicies, 'r03', 'compras'), [])
  assert.deepEqual(
    filterPolicies(demoPolicies, '', 'compras').map(({ code }) => code),
    ['R01', 'R02'],
  )
})

test('uses API records and enriches only returned policy codes', async (t) => {
  const signal = new AbortController().signal
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.pathname, '/api/policies')
    assert.equal(options.method, 'GET')
    assert.equal(options.signal, signal)
    return Response.json({ data: [sample] })
  })
  const [policy, ...rest] = await getPolicies({ source: 'api', signal })
  assert.deepEqual(rest, [])
  assertEnrichedPolicy(policy, sample)
  assert.deepEqual(await getPolicies({ source: 'demo' }), demoPolicies)
  assert.equal(fetch.mock.callCount(), 1)
})

test('enriches a lowercase policy code while preserving the API fields', async (t) => {
  const apiPolicy = { ...sample, code: 'r02' }
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ data: [apiPolicy] }),
  )

  const [policy] = await getPolicies({ source: 'api' })
  assertEnrichedPolicy(policy, apiPolicy)
})

test('enriches a mixed-case policy code while preserving the API fields', async (t) => {
  const apiPolicy = { ...sample, code: 'Pol-r02' }
  const get = Map.prototype.get
  // Catalog codes have one letter. Simulate a multi-letter key for this case.
  t.mock.method(Map.prototype, 'get', function (key) {
    return get.call(this, key === 'POL-R02' && this.has('R02') ? 'R02' : key)
  })
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ data: [apiPolicy] }),
  )

  const [policy] = await getPolicies({ source: 'api' })
  assertEnrichedPolicy(policy, apiPolicy)
})

test('rejects malformed payloads and duplicate identifiers', async (t) => {
  let data
  t.mock.method(globalThis, 'fetch', async () => Response.json({ data }))
  for (const invalid of [
    null,
    { policies: [sample] },
    [null],
    [{ ...sample, name: ' ' }],
    [{ ...sample, description: 1 }],
    [{ ...sample, iso27001Reference: null }],
    [{ ...sample, active: 'false' }],
    [{ ...sample, code: ' R02' }],
    [sample, { ...sample, name: 'Outra política' }],
    [sample, { ...sample, code: 'r02' }],
    [
      { ...sample, code: 'POL-R02' },
      { ...sample, code: 'Pol-r02' },
    ],
  ]) {
    data = invalid
    await assert.rejects(getPolicies({ source: 'api' }), {
      message: 'Invalid policy catalog.',
    })
  }
})

test('propagates HTTP failures and permits a fresh empty result', async (t) => {
  let response = Response.json(
    { error: { code: 'NOT_FOUND', message: 'Not found' } },
    { status: 404 },
  )
  t.mock.method(globalThis, 'fetch', async () => response)
  await assert.rejects(getPolicies({ source: 'api' }), {
    status: 404,
    code: 'NOT_FOUND',
  })
  response = Response.json({ data: [] })
  assert.deepEqual(await getPolicies({ source: 'api' }), [])
})
