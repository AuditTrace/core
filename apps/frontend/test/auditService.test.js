import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { auditDemoData } from '../src/features/audit/data/auditDemoData.js'

let vite
let getAuditData

before(async () => {
  vite = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    logLevel: 'silent',
    server: { middlewareMode: true },
    appType: 'custom',
  })
  ;({ getAuditData } = await vite.ssrLoadModule(
    '/src/features/audit/services/auditService.js',
  ))
})

after(async () => {
  await vite?.close()
})

test('rejects the entire API response when two events share an ID', async (t) => {
  const [first, second] = auditDemoData.events
  const validEvents = [second, first]
  let data = [second, first, { ...first, details: 'Different event details' }]
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ data }),
  )

  await assert.rejects(getAuditData({ source: 'api' }), {
    message: 'Unexpected audit response.',
  })

  data = validEvents
  assert.deepEqual(await getAuditData({ source: 'api' }), {
    events: validEvents,
    evidence: null,
  })
  assert.equal(fetch.mock.callCount(), 2)
})
