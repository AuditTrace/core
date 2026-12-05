import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as pause } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { createApp } from '../../backend/src/app.js'
import { createPurchasesDemoApp } from '../../backend/src/features/purchases/demo.app.js'

const browserBinary = process.env.AUDITTRACE_BROWSER_BIN

async function waitFor(check, description) {
  for (let attempt = 0; attempt < 240; attempt++) {
    const result = await check()
    if (result) return result
    await pause(50)
  }
  assert.fail('Tempo esgotado: ' + description)
}

async function connectBrowser(t, profile) {
  const chrome = spawn(
    browserBinary,
    [
      '--headless',
      '--no-first-run',
      '--disable-background-networking',
      '--disable-crashpad-for-testing',
      '--remote-debugging-port=0',
      '--user-data-dir=' + profile,
      'about:blank',
    ],
    { stdio: 'ignore', windowsHide: true },
  )
  let startupError
  chrome.on('error', (error) => {
    startupError = error
  })
  t.after(() => chrome.kill())

  const port = await waitFor(async () => {
    if (startupError) throw startupError
    assert.equal(
      chrome.exitCode,
      null,
      'O navegador encerrou durante a inicialização',
    )
    const file = await readFile(
      join(profile, 'DevToolsActivePort'),
      'utf8',
    ).catch(() => '')
    return file.split('\n')[0].trim()
  }, 'porta de depuração do navegador')
  const response = await fetch('http://127.0.0.1:' + port + '/json/list')
  const targets = await response.json()
  const socket = new WebSocket(
    targets.find(({ type }) => type === 'page').webSocketDebuggerUrl,
  )
  t.after(() => socket.close())
  await new Promise((resolve, reject) => {
    socket.onopen = resolve
    socket.onerror = reject
  })

  let nextId = 0
  const requests = new Map()
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data)
    const request = requests.get(message.id)
    if (!request) return
    requests.delete(message.id)
    if (message.error) request.reject(new Error(message.error.message))
    else request.resolve(message.result)
  }

  return (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++nextId
      requests.set(id, { resolve, reject })
      socket.send(JSON.stringify({ id, method, params }))
    })
}

// Execute com AUDITTRACE_BROWSER_BIN apontando para Chrome ou Chromium.
test(
  'prontidão da API protege consultas sem quebrar modos demonstrativos',
  {
    skip:
      !browserBinary &&
      'Defina AUDITTRACE_BROWSER_BIN para executar no navegador',
    timeout: 90_000,
  },
  async (t) => {
    const profile = await mkdtemp(join(tmpdir(), 'audittrace-readiness-'))
    const cdp = await connectBrowser(t, profile)
    t.after(async () => {
      await rm(profile, { recursive: true, force: true, maxRetries: 5 })
    })

    const api = createApp({ demo: true })
    const counts = { health: 0, policies: 0, alerts: 0, dashboard: 0 }
    let healthResponses = ['ok']

    function resetCounts() {
      counts.health = 0
      counts.policies = 0
      counts.alerts = 0
      counts.dashboard = 0
    }

    const vite = await createServer({
      root: fileURLToPath(new URL('..', import.meta.url)),
      cacheDir: join(profile, 'vite-cache'),
      define: {
        'import.meta.env.VITE_API_BASE_URL': '"/api"',
        'import.meta.env.VITE_API_READINESS_CHECK': '"true"',
      },
      logLevel: 'error',
      server: { host: '127.0.0.1', port: 0, hmr: false },
      plugins: [
        {
          name: 'audittrace-readiness-api',
          configureServer(server) {
            server.middlewares.use((request, response, next) => {
              if (!request.url.startsWith('/api/')) return next()

              if (request.url.startsWith('/api/policies')) counts.policies += 1
              if (request.url.startsWith('/api/alerts')) counts.alerts += 1
              if (request.url.startsWith('/api/dashboard')) {
                counts.dashboard += 1
              }

              if (request.url === '/api/health') {
                counts.health += 1
                const mode =
                  healthResponses.length > 1
                    ? healthResponses.shift()
                    : healthResponses[0]

                if (mode === '204') {
                  response.writeHead(204)
                  response.end()
                  return
                }
                if (mode === 'empty-200') {
                  response.writeHead(200)
                  response.end()
                  return
                }
                if (mode === 'starting') {
                  response.writeHead(200, {
                    'Content-Type': 'application/json',
                  })
                  response.end(JSON.stringify({ data: { status: 'starting' } }))
                  return
                }
                if (mode === '404') {
                  response.writeHead(404, {
                    'Content-Type': 'application/json',
                  })
                  response.end(
                    JSON.stringify({
                      error: { code: 'NOT_FOUND', message: 'Missing' },
                    }),
                  )
                  return
                }
              }

              return api(request, response)
            })
          },
        },
      ],
    })
    t.after(() => vite.close())
    await vite.listen()
    const origin = 'http://127.0.0.1:' + vite.httpServer.address().port

    const evaluate = async (callback, ...args) => {
      const result = await cdp('Runtime.evaluate', {
        expression: `(${callback})(...${JSON.stringify(args)})`,
        returnByValue: true,
        awaitPromise: true,
      })
      assert.ok(
        !result.exceptionDetails,
        result.exceptionDetails?.exception?.description,
      )
      return result.result.value
    }
    const open = async (path, expectedText, base = origin) => {
      const url = base + path
      await cdp('Page.navigate', { url })
      await waitFor(
        () =>
          evaluate(
            (url, text) =>
              location.href === url &&
              document.querySelector('main')?.textContent.includes(text),
            url,
            expectedText,
          ),
        path,
      )
    }
    const findText = (selector, label, activate = false) =>
      evaluate(
        (selector, label, activate) => {
          const item = [...document.querySelectorAll(selector)].find(
            (entry) => entry.textContent.includes(label) && !entry.disabled,
          )
          if (activate) item?.click()
          return Boolean(item)
        },
        selector,
        label,
        activate,
      )
    const activate = (selector, label) =>
      waitFor(() => findText(selector, label, true), label)

    await t.test(
      'rotas demonstrativas independentes não consultam /api/health nem penduram o dashboard',
      async () => {
        resetCounts()
        healthResponses = ['404']

        await open('/dashboard?fonte=demo', 'Prévia com dados ilustrativos')
        assert.equal(counts.health, 0)
        assert.equal(counts.dashboard, 0)

        await evaluate(() =>
          document.querySelector('button[aria-label="Notificações"]').click(),
        )
        await waitFor(
          () =>
            findText(
              '[role="dialog"]',
              'Notificações da API indisponíveis neste modo.',
            ),
          'mensagem offline no popover de notificações',
        )
        assert.equal(counts.alerts, 0)
        await evaluate(() =>
          document.querySelector('button[aria-label="Notificações"]').click(),
        )

        await open('/auditoria', 'Auditoria')
        await waitFor(
          () => findText('main', 'eventos') || findText('main', 'evento'),
          'lista demonstrativa de auditoria',
        )
        assert.equal(counts.health, 0)

        await open(
          '/alertas?fonte=demo',
          'Modo demonstração (dados em memória)',
        )
        assert.equal(counts.health, 0)
        assert.equal(counts.alerts, 0)

        await open('/politicas-e-padroes?fonte=demo', 'Dados demonstrativos')
        assert.equal(counts.health, 0)
        assert.equal(counts.policies, 0)
      },
    )

    await t.test(
      'rejeita saúdes inválidas, evita consultas prematuras e limpa estado ao alternar fontes',
      async () => {
        resetCounts()
        healthResponses = ['204', 'empty-200', 'starting']

        await open(
          '/politicas-e-padroes',
          'Inicializando ambiente demonstrativo',
        )
        assert.equal(counts.policies, 0)

        await evaluate(() =>
          document.querySelector('button[aria-label="Notificações"]').click(),
        )
        await waitFor(
          () =>
            findText(
              '[role="dialog"]',
              'Aguardando inicialização da API de demonstração',
            ),
          'popover aguardando prontidão da API',
        )
        assert.equal(counts.alerts, 0)
        await evaluate(() =>
          document.querySelector('button[aria-label="Notificações"]').click(),
        )

        await waitFor(
          () => counts.health >= 3,
          'tentativas contra 204, 200 vazio e status starting',
        )
        assert.equal(counts.policies, 0)
        assert.ok(
          await findText('main', 'Inicializando ambiente demonstrativo'),
        )

        healthResponses = ['ok']
        await waitFor(
          () => findText('main button', 'R01') && counts.policies >= 1,
          'políticas carregadas após status ok',
        )

        await activate('main button', 'Abrir demonstração')
        await waitFor(
          () =>
            evaluate(
              () =>
                new URLSearchParams(location.search).get('fonte') === 'demo',
            ),
          'políticas alterna para ?fonte=demo',
        )

        resetCounts()
        healthResponses = ['starting']
        await activate('main button', 'Consultar API')
        await waitFor(
          () => findText('main', 'Inicializando ambiente demonstrativo'),
          'políticas aguarda nova verificação ao voltar para API',
        )
        assert.equal(counts.policies, 0)

        healthResponses = ['ok']
        await waitFor(
          () => findText('main button', 'R01') && counts.policies >= 1,
          'políticas recarregadas da API após nova prontidão',
        )
      },
    )

    await t.test(
      'recupera após falha de prontidão e sincroniza saída do modo demo em alertas',
      async () => {
        resetCounts()
        healthResponses = ['404']

        await open(
          '/dashboard',
          'Não foi possível conectar à API de demonstração',
        )
        assert.equal(counts.dashboard, 0)

        await activate('main a', 'Abrir modo demonstração')
        await waitFor(
          () =>
            evaluate(
              () =>
                location.pathname === '/dashboard' &&
                new URLSearchParams(location.search).get('fonte') === 'demo',
            ) && findText('main', 'Prévia com dados ilustrativos'),
          'fallback demo no dashboard após erro de prontidão',
        )

        await open(
          '/alertas?fonte=demo',
          'Modo demonstração (dados em memória)',
        )
        resetCounts()
        healthResponses = ['starting']
        await activate('main button', 'Atualizar da API')
        await waitFor(
          () =>
            evaluate(
              () => !new URLSearchParams(location.search).has('fonte'),
            ) && findText('main', 'Inicializando ambiente demonstrativo'),
          'alertas remove ?fonte=demo e entra em verificação de prontidão',
        )
        assert.equal(counts.alerts, 0)

        healthResponses = ['ok']
        await waitFor(
          () => counts.alerts >= 1 && findText('main', 'Fila de revisão'),
          'alertas carregados da API após status ok',
        )

        resetCounts()
        healthResponses = ['404']
        await open(
          '/dashboard',
          'Não foi possível conectar à API de demonstração',
        )
        healthResponses = ['ok']
        await activate('main button', 'Tentar novamente')
        await waitFor(
          () => findText('main', 'Demonstração integrada · dados em memória'),
          'recuperação manual no dashboard após Tentar novamente',
        )
      },
    )

    await t.test(
      'preserva prévia isolada de Compras mesmo com verificação de prontidão habilitada',
      async () => {
        const isolatedApi = createPurchasesDemoApp()
        let isolatedHealthCalls = 0
        const isolatedVite = await createServer({
          root: fileURLToPath(new URL('..', import.meta.url)),
          cacheDir: join(profile, 'isolated-readiness-vite-cache'),
          define: {
            'import.meta.env.VITE_API_BASE_URL': '"/api"',
            'import.meta.env.VITE_API_READINESS_CHECK': '"true"',
            'import.meta.env.VITE_PURCHASES_ISOLATED_DEMO': '"true"',
          },
          logLevel: 'error',
          server: { host: '127.0.0.1', port: 0, hmr: false },
          plugins: [
            {
              name: 'audittrace-isolated-readiness-api',
              configureServer(server) {
                server.middlewares.use((request, response, next) => {
                  if (request.url === '/api/health') {
                    isolatedHealthCalls += 1
                  }
                  return request.url.startsWith('/api/')
                    ? isolatedApi(request, response)
                    : next()
                })
              },
            },
          ],
        })
        t.after(() => isolatedVite.close())
        await isolatedVite.listen()
        const isolatedOrigin =
          'http://127.0.0.1:' + isolatedVite.httpServer.address().port

        await open('/compras', 'Pedidos registrados', isolatedOrigin)
        assert.equal(isolatedHealthCalls, 0)
      },
    )
  },
)
