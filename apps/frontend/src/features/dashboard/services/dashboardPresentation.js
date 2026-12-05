export const severityColors = {
  low: { stroke: 'stroke-data-low', fill: 'bg-data-low' },
  medium: { stroke: 'stroke-data-moderate', fill: 'bg-data-moderate' },
  high: { stroke: 'stroke-data-high', fill: 'bg-data-high' },
  critical: { stroke: 'stroke-data-critical', fill: 'bg-data-critical' },
}

export const severities = Object.keys(severityColors)

const currency = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

export function formatPendingAmount(cents) {
  const amount = BigInt(cents)
  const fraction = String(amount % 100n).padStart(2, '0')
  return currency
    .formatToParts(amount / 100n)
    .map((part) => (part.type === 'fraction' ? fraction : part.value))
    .join('')
}

export function severityDistribution(bySeverity, scope) {
  return severities.map((severity) => ({
    severity,
    count: bySeverity[severity][scope],
  }))
}

export function alertResultsUrl({ scope, policy, severity } = {}) {
  const params = new URLSearchParams({ aba: 'todos' })
  if (scope === 'open') params.set('status', 'Open')
  if (policy) params.set('politica', policy)
  if (severity) params.set('severidade', severity)
  return `/alertas?${params}`
}

export function describeWorkload(pending, inReviewQueue, role) {
  const purchases = `${pending} ${pending === 1 ? 'compra' : 'compras'} aguardando aprovação`
  const alerts = `${inReviewQueue} ${inReviewQueue === 1 ? 'ocorrência' : 'ocorrências'} na fila de revisão`
  const lead = role === 'Solicitante' ? 'Na carteira, há' : 'Há'

  if (pending === 0 && inReviewQueue === 0)
    return 'A fila de revisão está vazia e nenhuma compra aguarda aprovação.'
  if (inReviewQueue == null)
    return pending
      ? `${lead} ${purchases}.`
      : 'Nenhuma compra aguarda aprovação.'
  if (inReviewQueue === 0)
    return `${lead} ${purchases}. A fila de revisão está vazia.`
  if (pending === 0)
    return `${lead} ${alerts}. Nenhuma compra aguarda aprovação.`

  const terms = role === 'Auditora' ? [alerts, purchases] : [purchases, alerts]
  return `${lead} ${terms.join(' e ')}.`
}
