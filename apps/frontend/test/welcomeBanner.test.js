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

function renderBanner(actor) {
  return renderToStaticMarkup(createElement(WelcomeBanner, { actor }))
}

test('personaliza a saudação pelo primeiro nome e a mensagem pelo perfil ativo', () => {
  const profiles = [
    [
      'Auditora',
      'Beatriz Silva',
      'Beatriz',
      'Acompanhe as decisões e os riscos do cenário.',
    ],
    [
      'Solicitante',
      '  João da Silva  ',
      'João',
      'Acompanhe suas solicitações e o andamento das compras.',
    ],
    [
      'Aprovador',
      'Lucas Costa',
      'Lucas',
      'Consulte as compras que aguardam sua decisão.',
    ],
  ]
  for (const [role, name, firstName, message] of profiles) {
    const markup = renderBanner({ name, role })
    assert.ok(markup.includes(`Olá, ${firstName}!`))
    assert.ok(markup.includes(message))
  }
})

test('usa mensagem genérica para perfis combinados e saudação neutra sem identidade', () => {
  const generic = 'Acompanhe as compras, os alertas e os riscos do cenário.'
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
    'Acompanhe as decisões e os riscos do cenário.',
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
