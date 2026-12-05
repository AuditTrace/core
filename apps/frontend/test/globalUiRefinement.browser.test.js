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
import { createSeededDemoServices } from '../../backend/src/demo/scenarios.js'
import { createPurchasesDemoApp } from '../../backend/src/features/purchases/demo.app.js'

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
    timeout: 90_000,
  },
  async (t) => {
    const profile = await mkdtemp(join(tmpdir(), 'audittrace-ui-'))
    const cdp = await connectBrowser(t, profile)
    t.after(async () => {
      await rm(profile, { recursive: true, force: true, maxRetries: 5 })
    })

    let api = createApp({ demo: true })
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
        awaitPromise: true,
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
    const open = async (path, selector, base = origin) => {
      const url = base + path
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
    const dialog = '[role="dialog"]'
    const dialogButton = (label) => activate(dialog + ' button', label)
    const dialogLink = (label) => activate(dialog + ' a', label)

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
        await select(criticality, 'low')
        await waitFor(
          () =>
            evaluate(
              () =>
                new URLSearchParams(location.search).get('criticidade') ===
                  'low' &&
                document
                  .querySelector('main')
                  .textContent.includes(
                    'Nenhum fornecedor corresponde à busca.',
                  ),
            ),
          'criticidade selecionada na URL',
        )
        await focusTab()
        await nextTab('Avaliações de segurança')
        await nextTab('Dependências e riscos')
        await nextTab('Fornecedores')
        assert.deepEqual(
          await evaluate((criticality) => {
            const params = new URLSearchParams(location.search)
            return [
              params.get('aba'),
              params.get('busca'),
              params.get('criticidade'),
              document.querySelector(criticality).value,
            ]
          }, criticality),
          ['list', 'DataBridge', 'low', 'low'],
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

    await t.test(
      'compartilha a identidade e percorre a rastreabilidade de compras',
      async () => {
        const { services, ids } = await createSeededDemoServices()
        api = createApp({ demo: true, preparedDemoServices: services })
        await viewport(1440)

        const actorTrigger = 'button[aria-label^="Identidade simulada:"]'
        const switchActor = async (name) => {
          await evaluate(
            (selector) => document.querySelector(selector).focus(),
            actorTrigger,
          )
          await cdp('Input.dispatchKeyEvent', {
            key: 'ArrowDown',
            code: 'ArrowDown',
            windowsVirtualKeyCode: 40,
            type: 'rawKeyDown',
          })
          await activate('[role="menuitemradio"]', name)
          await waitFor(
            () =>
              evaluate(
                (selector, name) =>
                  document.querySelector(selector).ariaLabel.endsWith(name),
                actorTrigger,
                name,
              ),
            'identidade ativa no cabeçalho',
          )
        }
        const fill = (selector, value) =>
          evaluate(
            (selector, value) => {
              const field = document.querySelector(selector)
              const setter = Object.getOwnPropertyDescriptor(
                Object.getPrototypeOf(field),
                'value',
              ).set
              setter.call(field, value)
              field.dispatchEvent(new Event('input', { bubbles: true }))
            },
            selector,
            value,
          )
        const { 'r01-live': r01, 'r02-live': r02 } = ids.purchaseIds
        const actorPanel = '.purchase-demo-user'

        await open(
          '/compras?busca=' + r01,
          '[aria-label="Visualizar ' + r01 + '"]',
        )
        await switchActor('Camila Ribeiro')
        await click('[aria-label="Visualizar ' + r01 + '"]')
        await waitFor(
          () => findText(dialog, 'Perfil auditor'),
          'compra em modo consulta',
        )
        assert.equal(await findText(dialog + ' button', 'Alterar valor'), false)
        await dialogButton('Fechar')
        await switchActor('Mariana Costa')
        await waitFor(
          () => findText(actorPanel, 'USR-002'),
          'Mariana em Compras',
        )
        await click('[aria-label="Visualizar ' + r01 + '"]')
        await dialogButton('Alterar valor')
        await fill('#purchase-edit-form input[name="amountBrl"]', '49000,00')
        await dialogButton('Salvar alteração')
        await waitFor(() => findText(dialog, 'Política R01'), 'invalidação R01')
        await dialogButton('Voltar')
        const trace = await services.purchaseService.getPurchaseTrace({
          purchaseId: r01,
        })
        assert.ok(
          trace.approvals.some(({ status }) => status === 'invalidated'),
        )
        assert.equal(trace.auditEvents.at(-1).actorId, 'USR-002')
        const alertId = trace.alerts.find(
          ({ policyCode }) => policyCode === 'R01',
        ).id
        await dialogLink(alertId)
        await waitFor(
          () => findText('main', alertId),
          'alerta vinculado à compra',
        )
        await activate('main button', 'Detalhes')
        await dialogLink('Ver registros relacionados na auditoria')
        await waitFor(
          () => findText('main tbody', 'Mariana Costa'),
          'evento da R01 com identidade histórica',
        )

        await open('/dashboard', '#governance-banner-title')
        await switchActor('Joana Martins')
        await waitFor(
          () => findText('#governance-banner-title', 'Olá, Joana!'),
          'Joana no Dashboard',
        )
        await activate('main a', 'Minhas solicitações')
        await waitFor(() => findText(actorPanel, 'USR-004'), 'Joana em Compras')
        assert.equal(await findText('main tbody', r01), false)
        await waitFor(
          () => findText('main tbody', r02),
          'pedido próprio de Joana',
        )
        await click('[aria-label="Visualizar ' + r02 + '"]')
        await dialogButton('Demonstrar R02')
        await dialogButton('Confirmar tentativa')
        await waitFor(
          () => findText(dialog + ' [role="alert"]', 'Alerta:'),
          'bloqueio R02 com referências',
        )
        const blocked = await services.purchaseService.getPurchaseTrace({
          purchaseId: r02,
        })
        assert.equal(blocked.approvals.length, 0)
        assert.equal(blocked.auditEvents.at(-1).actorId, 'USR-004')
        const missingId = 'PO-SEM-REGISTRO'
        const unrelatedPurchase = await services.purchaseService.createPurchase(
          {
            requesterId: 'USR-002',
            supplierId: ids.supplierIds.datashield,
            amountCents: 12900,
            description: 'Cotação relacionada a ' + r02 + ' e ' + missingId,
          },
        )
        await dialogLink(blocked.alerts[0].id)
        await waitFor(
          () => findText('main', blocked.alerts[0].id),
          'alerta da R02',
        )
        await activate('main button', 'Detalhes')
        await dialogLink('Ver compra')
        await waitFor(
          () => findText('main tbody', r02),
          'link do alerta retorna à compra',
        )
        assert.equal(await findText('main tbody', unrelatedPurchase.id), false)

        const alertR02 = blocked.alerts[0]
        const integratedApi = api
        api = createApp({
          demo: true,
          preparedDemoServices: {
            ...services,
            alertsService: {
              ...services.alertsService,
              async listAlerts(params) {
                const alerts = await services.alertsService.listAlerts(params)
                return alerts.map((alert) =>
                  alert.id === alertR02.id
                    ? { ...alert, subjectId: missingId }
                    : alert,
                )
              },
            },
          },
        })
        await open('/alertas?aba=todos&busca=' + alertR02.id, 'main h1')
        await activate('main button', 'Detalhes')
        await dialogLink('Ver compra')
        await waitFor(
          () => findText('.purchase-empty', 'Compra vinculada não encontrada'),
          'alerta com referência inexistente',
        )
        assert.equal(await findText('main tbody', unrelatedPurchase.id), false)
        api = integratedApi
        await open(
          '/compras?compra=' + r02 + '&aba=pendentes&origem=alerta',
          '[aria-label="Visualizar ' + r02 + '"]',
        )
        await select('[aria-label="Ordenar compras"]', 'oldest')
        await waitFor(
          () =>
            evaluate((id) => {
              const params = new URLSearchParams(location.search)
              return (
                params.get('ordem') === 'oldest' &&
                params.get('compra') === id &&
                params.get('aba') === 'pendentes' &&
                params.get('origem') === 'alerta'
              )
            }, r02),
          'ordenação preserva compra, aba e origem',
        )
        await open(
          '/compras?busca=' + missingId,
          '[aria-label="Visualizar ' + unrelatedPurchase.id + '"]',
        )

        await open('/dashboard', '#governance-banner-title')
        await activate('main a', 'Fornecedores críticos')
        await waitFor(
          () => findText('main tbody', 'CoreStack'),
          'fornecedores críticos',
        )
        assert.equal(
          await evaluate(
            () =>
              document.querySelector('[aria-label="Filtrar criticidade"]')
                .value,
          ),
          'critical',
        )
        assert.equal(await findText('main tbody', 'Prime Office'), false)

        await activate('main button[aria-label="Avaliar DataShield"]', '')
        await waitFor(
          () => findText(dialog, 'Joana Martins · Solicitante e aprovadora'),
          'nome e perfil da avaliadora',
        )
        for (let step = 0; step < 12; step++) {
          const tab = {
            key: 'Tab',
            code: 'Tab',
            windowsVirtualKeyCode: 9,
            modifiers: 8,
          }
          await cdp('Input.dispatchKeyEvent', { ...tab, type: 'rawKeyDown' })
          await cdp('Input.dispatchKeyEvent', { ...tab, type: 'keyUp' })
          assert.ok(
            await evaluate(
              () => document.activeElement.closest('[role="dialog"]') !== null,
            ),
          )
        }
        await click(dialog + ' input[name="accessControl"]')
        const setActorInStore = (id) =>
          evaluate(async (id) => {
            const { useIdentityStore } =
              await import('/src/shared/stores/identityStore.js')
            useIdentityStore.getState().selectActor(id)
          }, id)
        await setActorInStore('USR-001')
        await waitFor(
          () =>
            findText(dialog + ' [role="alert"]', 'A identidade ativa mudou'),
          'troca de identidade com avaliação aberta',
        )
        const blockedAssessment = await evaluate(() => {
          const form = document.querySelector('[role="dialog"] form')
          return {
            submitDisabled: form.querySelector('button[type="submit"]')
              .disabled,
            criterionPreserved: form.elements.accessControl.checked,
          }
        })
        assert.deepEqual(blockedAssessment, {
          submitDisabled: true,
          criterionPreserved: true,
        })
        await dialogButton('Cancelar')
        await switchActor('Joana Martins')
        await activate('main button[aria-label="Avaliar DataShield"]', '')
        const expiry = dialog + ' input[name="expiresAt"]'
        const originalExpiry = await evaluate(
          (selector) => document.querySelector(selector).value,
          expiry,
        )
        await fill(expiry, '2000-01-01')
        await dialogButton('Registrar avaliação')
        await waitFor(
          () =>
            findText(dialog + ' [role="alert"]', 'Confira os dados informados'),
          'validação de vigência visível no modal',
        )
        await fill(expiry, originalExpiry)
        await dialogButton('Registrar avaliação')
        await waitFor(
          async () =>
            (
              await services.supplierService.getSupplier({
                supplierId: ids.supplierIds.datashield,
              })
            ).assessment.assessorId === 'USR-004',
          'avaliação registra Joana como avaliadora',
        )

        await open('/alertas?aba=fila', 'main h1')
        await switchActor('Camila Ribeiro')
        const head = await services.alertsService.peekNextAlert()
        await waitFor(() => findText('main', head.id), 'cabeça da fila')
        await activate('main button', 'Revisar')
        await waitFor(
          () => findText(dialog, 'USR-001'),
          'Camila no formulário de revisão',
        )
        await evaluate(() =>
          document.getElementById('alert-review-decision').focus(),
        )
        await cdp('Input.dispatchKeyEvent', {
          key: 'ArrowDown',
          code: 'ArrowDown',
          windowsVirtualKeyCode: 40,
          type: 'rawKeyDown',
        })
        await activate('[role="option"]', 'Reconhecer')
        await fill(
          '#alert-review-justification',
          'Evidência conferida na apresentação.',
        )
        await dialogButton('Confirmar revisão')
        await waitFor(
          async () =>
            (await services.alertsService.getAlert({ alertId: head.id }))
              .reviewedBy === 'USR-001',
          'revisão atribuída a Camila',
        )
        const auditEvents = await services.auditService.listAuditEvents()
        assert.equal(
          auditEvents.find(
            ({ eventType, entityId }) =>
              eventType === 'ALERT_REVIEWED' && entityId === head.id,
          ).actorId,
          'USR-001',
        )

        await open(
          '/politicas-e-padroes?busca=R02',
          'main button[aria-label^="Ver detalhes de R02"]',
        )
        await click('main button[aria-label^="Ver detalhes de R02"]')
        await dialogLink('Ver ocorrências de R02')
        await waitFor(
          () =>
            evaluate(
              () =>
                location.pathname === '/alertas' &&
                new URLSearchParams(location.search).get('politica') === 'R02',
            ),
          'ocorrências filtradas pela política R02',
        )
      },
    )

    await t.test(
      'prévia isolada mostra as referências de R02 como texto',
      async () => {
        const isolatedApi = createPurchasesDemoApp()
        const isolated = await createServer({
          root: fileURLToPath(new URL('..', import.meta.url)),
          cacheDir: join(profile, 'isolated-vite-cache'),
          define: {
            'import.meta.env.VITE_API_BASE_URL': '"/api"',
            'import.meta.env.VITE_PURCHASES_ISOLATED_DEMO': '"true"',
          },
          logLevel: 'error',
          server: { host: '127.0.0.1', port: 0, hmr: false },
          plugins: [
            {
              name: 'audittrace-isolated-purchases-api',
              configureServer(server) {
                server.middlewares.use((request, response, next) =>
                  request.url.startsWith('/api/')
                    ? isolatedApi(request, response)
                    : next(),
                )
              },
            },
          ],
        })
        t.after(() => isolated.close())
        await isolated.listen()
        const base = 'http://127.0.0.1:' + isolated.httpServer.address().port
        const response = await fetch(base + '/api/purchases', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            requesterId: 'USR-004',
            supplierId: 'SUP-001',
            amountCents: 1200,
          }),
        })
        assert.equal(response.status, 201)
        const { data: purchase } = await response.json()

        await open('/acesso', 'input[value="USR-004"]', base)
        await click('input[value="USR-004"]')
        await click('form button[type="submit"]')
        await waitFor(
          () => evaluate(() => location.pathname === '/dashboard'),
          'Joana selecionada na prévia isolada',
        )
        const details = '[aria-label="Visualizar ' + purchase.id + '"]'
        await open('/compras?compra=' + purchase.id, details, base)
        await click(details)
        await dialogButton('Demonstrar R02')
        await dialogButton('Confirmar tentativa')
        await waitFor(
          () => findText(dialog + ' [role="alert"]', 'Alerta:'),
          'bloqueio R02 na prévia isolada',
        )
        const traceResponse = await fetch(
          base + '/api/purchases/' + purchase.id + '/trace',
        )
        const { data: trace } = await traceResponse.json()
        const referenceIds = [trace.alerts[0].id, trace.auditEvents[0].id]
        for (const id of referenceIds) {
          await waitFor(
            () => findText(dialog + ' .purchase-timeline', id),
            'referência no histórico',
          )
          assert.ok(await findText(dialog + ' [role="alert"]', id))
        }
        assert.equal(
          await evaluate(
            () => document.querySelectorAll('[role="dialog"] a').length,
          ),
          0,
        )
      },
    )
  },
)
