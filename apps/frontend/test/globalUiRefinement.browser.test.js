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

const browserBinary = process.env.AUDITTRACE_BROWSER_BIN

async function waitFor(check, description) {
  for (let attempt = 0; attempt < 160; attempt++) {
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
  'refinamento visual e navegação dos módulos',
  {
    skip:
      !browserBinary &&
      'Defina AUDITTRACE_BROWSER_BIN para executar no navegador',
    timeout: 60_000,
  },
  async (t) => {
    const profile = await mkdtemp(join(tmpdir(), 'audittrace-ui-'))
    const cdp = await connectBrowser(t, profile)
    t.after(async () => {
      await rm(profile, { recursive: true, force: true, maxRetries: 5 })
    })

    const api = createApp({ demo: true })
    let catalogUnavailable = false
    const vite = await createServer({
      root: fileURLToPath(new URL('..', import.meta.url)),
      cacheDir: join(profile, 'vite-cache'),
      define: { 'import.meta.env.VITE_API_BASE_URL': '"/api"' },
      logLevel: 'error',
      server: { host: '127.0.0.1', port: 0, hmr: false },
      plugins: [
        {
          name: 'audittrace-visual-test-api',
          configureServer(server) {
            server.middlewares.use((request, response, next) => {
              if (!request.url.startsWith('/api/')) return next()
              if (catalogUnavailable && request.url === '/api/policies') {
                setTimeout(() => {
                  response.writeHead(503, {
                    'Content-Type': 'application/json',
                  })
                  response.end(
                    JSON.stringify({
                      error: {
                        code: 'SUPABASE_UNAVAILABLE',
                        message: 'Catálogo indisponível',
                      },
                    }),
                  )
                }, 800)
                return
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

    // The callback runs in the page and receives only serializable arguments.
    const evaluate = async (callback, ...args) => {
      const result = await cdp('Runtime.evaluate', {
        expression: `(${callback})(...${JSON.stringify(args)})`,
        returnByValue: true,
      })
      assert.ok(
        !result.exceptionDetails,
        result.exceptionDetails?.exception?.description,
      )
      return result.result.value
    }
    const viewport = (width) =>
      cdp('Emulation.setDeviceMetricsOverride', {
        width,
        height: 900,
        deviceScaleFactor: 1,
        mobile: false,
      })
    const open = async (path, selector) => {
      const url = origin + path
      await cdp('Page.navigate', { url })
      await waitFor(
        () =>
          evaluate(
            (url, selector) =>
              location.href === url &&
              Boolean(document.querySelector(selector)),
            url,
            selector,
          ),
        path,
      )
    }
    const select = (selector, value) =>
      evaluate(
        (selector, value) => {
          const input = document.querySelector(selector)
          input.value = value
          input.dispatchEvent(new Event('change', { bubbles: true }))
        },
        selector,
        value,
      )
    const click = (selector) =>
      evaluate((selector) => document.querySelector(selector).click(), selector)

    await t.test(
      'padroniza cabeçalhos, indicadores e separadores da sidebar',
      async () => {
        const routes = [
          ['/dashboard?fonte=demo', 'Visão geral', 4, 4],
          ['/compras', 'Compras', 4, 0],
          ['/fornecedores', 'Fornecedores', 3, 0],
          ['/alertas', 'Central de Alertas e Revisão', 4, 0],
          ['/auditoria', 'Auditoria', 0, 0],
          ['/politicas-e-padroes', 'Políticas e padrões', 0, 0],
        ]
        await viewport(1440)
        for (const [route, title, metrics, links] of routes) {
          await open(
            route,
            links ? '[aria-label="Indicadores principais"]' : 'main h1',
          )
          const layout = await evaluate(() => {
            const main = document.querySelector('main')
            const title = main.querySelector('h1')
            const crumbs = main.querySelector('nav')
            const style = getComputedStyle(title)
            return {
              title: title.textContent,
              weight: style.fontWeight,
              size: style.fontSize,
              crumbs: crumbs.querySelectorAll('[aria-current=page]').length,
              destinations: crumbs.querySelectorAll('a').length,
              metrics: main.querySelectorAll('[data-slot=metric-card]').length,
              links: main.querySelectorAll('[data-slot=metric-card] a').length,
            }
          })
          assert.deepEqual(
            layout,
            {
              title,
              weight: '700',
              size: '32px',
              crumbs: 1,
              destinations: 0,
              metrics,
              links,
            },
            route,
          )
        }

        const groupStyles = (navigation) =>
          evaluate((navigation) => {
            const sections = document.getElementById(navigation).children
            return Array.from(sections, (section) => {
              const style = getComputedStyle(section)
              return [
                style.borderTopWidth,
                style.borderTopColor,
                style.paddingTop,
                section.getBoundingClientRect().width,
              ]
            })
          }, navigation)
        const desktop = 'desktop-sidebar-navigation'
        assert.deepEqual(
          (await groupStyles(desktop)).map(([border]) => border),
          ['0px', '0px', '0px'],
        )
        await click('[aria-label="Recolher menu lateral"]')
        await waitFor(
          () =>
            evaluate(
              () =>
                document
                  .querySelector('aside.app-sidebar')
                  .getBoundingClientRect().width === 80,
            ),
          'sidebar recolhida',
        )
        const collapsed = await groupStyles(desktop)
        assert.deepEqual(
          collapsed.map(([border]) => border),
          ['0px', '1px', '1px'],
        )
        assert.deepEqual(collapsed[1], collapsed[2])
        await viewport(390)
        await click('[aria-label="Abrir navegação"]')
        await waitFor(
          () =>
            evaluate(() =>
              Boolean(document.getElementById('mobile-sidebar-navigation')),
            ),
          'sidebar mobile',
        )
        assert.deepEqual(
          (await groupStyles('mobile-sidebar-navigation')).map(
            ([border]) => border,
          ),
          ['0px', '0px', '0px'],
        )
      },
    )

    await t.test(
      'árvore profunda mantém identificação, ciclo e badges legíveis',
      async () => {
        async function post(path, body) {
          const response = await fetch(origin + '/api' + path, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          })
          assert.equal(response.status, 201, path)
          return (await response.json()).data
        }

        const suppliers = []
        for (let index = 1; index <= 14; index++) {
          suppliers.push(
            await post('/suppliers', {
              name:
                'Fornecedor ' +
                index +
                ' FornecimentoDeInfraestruturaTelecomunicaçõesConsultoria',
              category: 'Teste local',
              country: 'Brasil',
              criticality: 'medium',
            }),
          )
        }
        for (let index = 1; index < suppliers.length; index++) {
          await post(
            '/suppliers/' + suppliers[index - 1].id + '/dependencies',
            {
              relatedSupplierId: suppliers[index].id,
            },
          )
        }

        const rootSelect = 'main [role=tabpanel]:not([hidden]) label select'
        await viewport(320)
        await open('/fornecedores?aba=dependencies', rootSelect)
        await select(rootSelect, suppliers.at(-6).id)
        await waitFor(
          () =>
            evaluate(
              () =>
                document.querySelectorAll('main li [data-slot=badge]')
                  .length === 5,
            ),
          'cadeia de seis nós',
        )
        assert.ok(
          await evaluate(
            () =>
              document.documentElement.scrollWidth ===
              document.documentElement.clientWidth,
          ),
        )

        const last = suppliers.at(-1)
        await post('/suppliers/' + last.id + '/dependencies', {
          relatedSupplierId: suppliers[1].id,
        })
        for (const [supplier, score] of [
          [suppliers[2], 0],
          [suppliers[3], 3],
        ]) {
          const criteria = Object.fromEntries(
            [
              'informationSecurityPolicy',
              'accessControl',
              'incidentManagement',
              'supplierChainSecurity',
              'vulnerabilityManagement',
            ].map((item, index) => [item, index < score]),
          )
          await post('/suppliers/' + supplier.id + '/security-assessments', {
            assessedAt: new Date(Date.now() - 86_400_000).toISOString(),
            expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
            criteria,
          })
        }
        await open('/fornecedores?aba=dependencies', rootSelect)
        await select(rootSelect, suppliers[0].id)
        await waitFor(
          () =>
            evaluate(
              () =>
                Boolean(
                  document.querySelector('main li [data-variant=high]'),
                ) &&
                document
                  .querySelector('main')
                  .textContent.includes('Ciclo detectado'),
            ),
          'ciclo e risco calculados',
        )

        for (const width of [320, 390, 768, 1024, 1440, 1920]) {
          await viewport(width)
          const checks = await evaluate(() => {
            const doc = document.documentElement
            const nodes = [
              ...document.querySelectorAll(
                'main [role=tabpanel]:not([hidden]) li > div',
              ),
            ]
            const labels = nodes.flatMap((node) => [...node.children])
            const contained = labels.every((label) => {
              const range = document.createRange()
              range.selectNodeContents(label)
              const boundary = label.parentElement.getBoundingClientRect().right
              return [...range.getClientRects()].every(
                (rect) => rect.right <= boundary + 1,
              )
            })
            const starts = nodes.map((node) => node.getBoundingClientRect().x)
            return {
              width: innerWidth,
              fits: doc.scrollWidth === doc.clientWidth,
              clips: [doc, document.body].some((element) =>
                ['clip', 'hidden'].includes(
                  getComputedStyle(element).overflowX,
                ),
              ),
              ordered: starts.every(
                (start, index) => index === 0 || start > starts[index - 1],
              ),
              names: nodes.map((node) => node.firstElementChild.textContent),
              ids: nodes.map((node) => node.children[1].textContent),
              badges: labels
                .filter((label) => label.matches('[data-slot=badge]'))
                .map((label) => label.textContent),
              contained,
            }
          })
          assert.equal(checks.width, width)
          assert.ok(
            checks.fits && !checks.clips && checks.ordered && checks.contained,
            width + ' px',
          )
          assert.deepEqual(
            checks.names,
            suppliers.map(({ name }) => name),
          )
          assert.deepEqual(
            checks.ids,
            suppliers.map(({ id }) => id),
          )
          for (const label of [
            'Risco alto',
            'Risco médio',
            'Risco não avaliado',
            'participa de ciclo',
          ]) {
            assert.ok(checks.badges.includes(label), label)
          }
        }
      },
    )

    await t.test(
      'abas preservam teclado, painéis relacionados, filtros e URL',
      async () => {
        const currentTab = 'main [role=tab][aria-selected=true]'
        const focusTab = () =>
          evaluate(
            (selector) => document.querySelector(selector).focus(),
            currentTab,
          )
        const checkPanels = () =>
          evaluate(() => {
            const tabs = [...document.querySelectorAll('main [role=tab]')]
            return (
              tabs.length > 0 &&
              tabs.every((tab) => {
                const panel = document.getElementById(
                  tab.getAttribute('aria-controls'),
                )
                return (
                  panel?.getAttribute('role') === 'tabpanel' &&
                  panel.getAttribute('aria-labelledby') === tab.id &&
                  panel.hidden ===
                    (tab.getAttribute('aria-selected') !== 'true')
                )
              })
            )
          })
        async function nextTab(label) {
          const key = {
            key: 'ArrowRight',
            code: 'ArrowRight',
            windowsVirtualKeyCode: 39,
          }
          await cdp('Input.dispatchKeyEvent', { ...key, type: 'rawKeyDown' })
          await cdp('Input.dispatchKeyEvent', { ...key, type: 'keyUp' })
          await waitFor(
            () =>
              evaluate(
                (selector, label) =>
                  document.activeElement.matches(selector) &&
                  document.activeElement.textContent.trim() === label,
                currentTab,
                label,
              ),
            label,
          )
          assert.ok(await checkPanels())
          assert.ok(
            await evaluate(() =>
              document.activeElement.matches(':focus-visible'),
            ),
          )
        }

        await viewport(390)
        await open('/fornecedores?aba=list&busca=DataBridge', 'main tbody tr')
        const criticality = '[aria-label="Filtrar criticidade"]'
        await select(criticality, 'high')
        await focusTab()
        await nextTab('Avaliações de segurança')
        await nextTab('Dependências e riscos')
        await nextTab('Fornecedores')
        assert.ok(
          await evaluate(
            (criticality) =>
              location.search.includes('aba=list') &&
              location.search.includes('busca=DataBridge') &&
              document.querySelector(criticality).value === 'high',
            criticality,
          ),
        )

        catalogUnavailable = true
        await open(
          '/politicas-e-padroes?origem=dashboard&busca=R04',
          '[aria-label="Carregando políticas"]',
        )
        assert.ok(await checkPanels())
        await waitFor(
          () =>
            evaluate(() =>
              Boolean(document.querySelector('main [role=alert]')),
            ),
          'erro de catálogo',
        )
        assert.ok(await checkPanels())
        await focusTab()
        await nextTab('Referências e padrões')
        assert.ok(
          await evaluate(
            () =>
              location.search.includes('aba=referencias') &&
              location.search.includes('busca=R04') &&
              location.search.includes('origem=dashboard'),
          ),
        )
        catalogUnavailable = false
        await nextTab('Regras de controle')
        const policy = 'main button[aria-label^="Ver detalhes de R04"]'
        await waitFor(
          () =>
            evaluate(
              (selector) => Boolean(document.querySelector(selector)),
              policy,
            ),
          'catálogo recuperado e filtrado por R04',
        )
        assert.ok(
          await evaluate(() => {
            const params = new URLSearchParams(location.search)
            return (
              !params.has('aba') &&
              params.get('busca') === 'R04' &&
              params.get('origem') === 'dashboard'
            )
          }),
        )
        await click(policy)
        await waitFor(
          () =>
            evaluate(() =>
              document.activeElement.matches(
                '[role=dialog] [data-slot=sheet-title]',
              ),
            ),
          'foco no painel de detalhes de R04',
        )
        const escape = {
          key: 'Escape',
          code: 'Escape',
          windowsVirtualKeyCode: 27,
        }
        await cdp('Input.dispatchKeyEvent', { ...escape, type: 'rawKeyDown' })
        await cdp('Input.dispatchKeyEvent', { ...escape, type: 'keyUp' })
        await waitFor(
          () =>
            evaluate(
              (selector) => document.activeElement.matches(selector),
              policy,
            ),
          'foco devolvido à política',
        )
        await click(policy)
        const dependencyLink =
          '[role=dialog] a[href="/fornecedores?aba=dependencies"]'
        await waitFor(
          () =>
            evaluate(
              (selector) => Boolean(document.querySelector(selector)),
              dependencyLink,
            ),
          'link de R04 para dependências',
        )
        await click(dependencyLink)
        await waitFor(
          () =>
            evaluate(
              () =>
                location.pathname === '/fornecedores' &&
                new URLSearchParams(location.search).get('aba') ===
                  'dependencies',
            ),
          'rota de dependências de Fornecedores',
        )
      },
    )
  },
)
