import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

let vite
let WelcomeBanner

before(async () => {
  vite = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    logLevel: 'silent',
    server: { middlewareMode: true },
    appType: 'custom',
  })
  ;({ WelcomeBanner } = await vite.ssrLoadModule(
    '/src/features/dashboard/components/WelcomeBanner.jsx',
  ))
})

after(() => vite?.close())

function renderBanner(
  actor,
  { pendingApprovals = 3, reviewQueueCount = 6 } = {},
) {
  return renderToStaticMarkup(
    createElement(WelcomeBanner, { actor, pendingApprovals, reviewQueueCount }),
  )
}

test('personaliza a saudação pelo primeiro nome e a mensagem pelo perfil ativo', () => {
  const profiles = [
    [
      'Auditora',
      'Beatriz Silva',
      'Beatriz',
      'Há 6 ocorrências na fila de revisão e 3 compras aguardando aprovação.',
    ],
    [
      'Solicitante',
      '  João da Silva  ',
      'João',
      'Na carteira, há 3 compras aguardando aprovação e 6 ocorrências na fila de revisão.',
    ],
    [
      'Aprovador',
      'Lucas Costa',
      'Lucas',
      'Há 3 compras aguardando aprovação e 6 ocorrências na fila de revisão.',
    ],
  ]
  for (const [role, name, firstName, message] of profiles) {
    const markup = renderBanner({ name, role })
    assert.ok(markup.includes(`Olá, ${firstName}!`))
    assert.ok(markup.includes(message))
    assert.ok(markup.includes(`<strong>${role.toLowerCase()}</strong>`))
  }
})

test('usa mensagem genérica para perfis combinados e saudação neutra sem identidade', () => {
  const generic =
    'Há 3 compras aguardando aprovação e 6 ocorrências na fila de revisão.'
  assert.ok(
    renderBanner({
      name: 'Lia Paiva',
      role: 'Solicitante e Aprovador',
    }).includes(generic),
  )
  assert.ok(
    renderBanner({ name: 'Lia Paiva', role: 'Perfil desconhecido' }).includes(
      generic,
    ),
  )
  const anonymous = renderBanner(undefined)
  assert.match(anonymous, />Olá!<\/h2>/)
  assert.ok(anonymous.includes(generic))
})

test('preserva a ordem institucional, a pose oficial e a região de saudação acessível', () => {
  const markup = renderBanner({ name: 'Camila Ribeiro', role: 'Auditora' })
  const messages = [
    'Gestão de riscos e conformidade',
    'Governança em cada compra.',
    'Transparência e rastreabilidade em toda a cadeia de fornecimento.',
    'Olá, Camila!',
    'Há 6 ocorrências na fila de revisão e 3 compras aguardando aprovação.',
  ]
  let previousPosition = -1
  for (const message of messages) {
    const position = markup.indexOf(message)
    assert.ok(position > previousPosition, message)
    previousPosition = position
  }
  assert.match(
    markup,
    /data-slot="trace-mascot"[^>]*src="[^"]*acenando-olhos-abertos\.svg"[^>]*alt=""/,
  )
  assert.match(markup, /aria-labelledby="governance-banner-title"/)
  assert.match(markup, /aria-live="polite" aria-atomic="true"/)
})

test('distingue fila vazia, contagem indisponível e números no singular', () => {
  const actor = { name: 'Camila Ribeiro', role: 'Auditora' }
  assert.match(
    renderBanner(actor, { pendingApprovals: 0, reviewQueueCount: 0 }),
    /A fila de revisão está vazia e nenhuma compra aguarda aprovação/,
  )
  assert.match(
    renderBanner(actor, { pendingApprovals: 1, reviewQueueCount: 1 }),
    /Há 1 ocorrência na fila de revisão e 1 compra aguardando aprovação/,
  )
  const unavailable = renderBanner(actor, {
    pendingApprovals: 1,
    reviewQueueCount: null,
  })
  assert.match(unavailable, /Há 1 compra aguardando aprovação/)
  assert.ok(!unavailable.includes('fila de revisão'))
})
