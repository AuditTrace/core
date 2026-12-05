const TIME_ZONE = 'America/Sao_Paulo'

const dateTimeFormatter = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: TIME_ZONE,
})
const dateFilterFormatter = new Intl.DateTimeFormat('en-CA', {
  dateStyle: 'short',
  timeZone: TIME_ZONE,
})

const ENTITY_LABELS = new Map([
  ['purchase_order', 'Compra'],
  ['supplier', 'Fornecedor'],
  ['alert', 'Alerta'],
  ['purchase_approval', 'Aprovação'],
  ['security_assessment', 'Avaliação de segurança'],
  ['policy', 'Política'],
])

const EVENT_LABELS = new Map([
  ['purchase_created', 'Pedido criado'],
  ['purchase_amount_changed', 'Alteração de valor'],
  ['self_approval_blocked', 'Autoaprovação bloqueada'],
  ['dependency_alert_recorded', 'Risco em dependência registrado'],
  ['PO created', 'Pedido criado'],
  ['Value changed', 'Alteração de valor'],
  ['Approval pending', 'Aprovação pendente'],
])

function entityLabel(event) {
  return (
    ENTITY_LABELS.get(event.entityType) ?? event.entityType.replaceAll('_', ' ')
  )
}

function entityText(event) {
  return event ? `${entityLabel(event)} · ${event.entityId}` : '—'
}

function entityKey(event) {
  return event ? JSON.stringify([event.entityType, event.entityId]) : ''
}

function resolveEntityKey(value, events) {
  if (!value) return ''

  // Older URLs provide only the ID. Resolve them only when the type is clear.
  const legacyMatches = new Set()
  for (const event of events) {
    const key = entityKey(event)
    if (key === value) return key
    if (event.entityId === value) legacyMatches.add(key)
  }
  return legacyMatches.size === 1 ? legacyMatches.values().next().value : value
}

function eventsForEntity(events, key) {
  return events.filter((event) => entityKey(event) === key)
}

function readAuditFilters(params, keys) {
  return Object.fromEntries(
    keys.map((key) => {
      const value = params.get(key) ?? ''
      if (key === 'ordem' && value !== 'cronologica') return [key, '']
      if (key === 'de' || key === 'ate') {
        return [key, isCalendarDate(value) ? value : '']
      }
      return [key, value]
    }),
  )
}

function isCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) {
    return false
  }
  const date = new Date(`${value}T00:00:00Z`)
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  )
}

function selectionForSource(selection, source) {
  return selection?.source === source ? selection : null
}

function eventLabel(event) {
  return (
    EVENT_LABELS.get(event.eventType) ?? event.eventType.replaceAll('_', ' ')
  )
}

function formatAuditDate(date) {
  return dateTimeFormatter.format(new Date(date))
}

function normalizeSearch(value) {
  return value
    .normalize('NFD')
    .replace(/\p{Mark}/gu, '')
    .toLocaleLowerCase('pt-BR')
}

function matchesSearch(search, fields) {
  return fields.some(
    (value) => value && normalizeSearch(value).includes(search),
  )
}

function compareEvents(a, b) {
  return (
    Date.parse(a.createdAt) - Date.parse(b.createdAt) ||
    (a.sequenceNumber ?? 0) - (b.sequenceNumber ?? 0) ||
    a.id.localeCompare(b.id)
  )
}

function orderEvents(events, oldestFirst = true) {
  return events.toSorted(
    oldestFirst ? compareEvents : (a, b) => compareEvents(b, a),
  )
}

// Associate by explicit event ID in O(n + m) time and space.
function indexAuditRecords(events, evidence = []) {
  const eventsById = new Map(events.map((event) => [event.id, event]))
  const evidenceByEvent = new Map()
  for (const item of evidence) {
    if (!eventsById.has(item.auditEventId)) continue
    const linked = evidenceByEvent.get(item.auditEventId) ?? []
    linked.push(item)
    evidenceByEvent.set(item.auditEventId, linked)
  }
  return { eventsById, evidenceByEvent }
}

function filterAuditEvents(events, filters, actorName) {
  const search = normalizeSearch(filters.busca.trim())
  const filtered = events.filter((event) => {
    if (filters.entidade && entityKey(event) !== filters.entidade) return false
    if (filters.ator && event.actorId !== filters.ator) return false
    if (filters.tipo && event.eventType !== filters.tipo) return false
    if (filters.de || filters.ate) {
      const day = dateFilterFormatter.format(new Date(event.createdAt))
      if (filters.de && day < filters.de) return false
      if (filters.ate && day > filters.ate) return false
    }

    return (
      !search ||
      matchesSearch(search, [
        event.id,
        event.eventType,
        eventLabel(event),
        event.actorId,
        actorName(event.actorId),
        event.entityId,
        typeof event.evidenceData?.alertId === 'string'
          ? event.evidenceData.alertId
          : null,
        entityLabel(event),
        event.relatedPolicyCode,
        event.details,
      ])
    )
  })
  return orderEvents(filtered, filters.ordem === 'cronologica')
}

function filterEvidence(evidence, filters, eventsById, descriptions) {
  const search = normalizeSearch(filters.busca.trim())
  return evidence.filter((item) => {
    const relatedEvent = eventsById.get(item.auditEventId)
    if (filters.entidade && entityKey(relatedEvent) !== filters.entidade)
      return false
    if (filters.alerta && item.alertId !== filters.alerta) return false
    return (
      !search ||
      matchesSearch(search, [
        item.id,
        item.title,
        descriptions[item.id],
        item.auditEventId,
        item.alertId,
        item.externalReference,
        relatedEvent?.entityId,
        relatedEvent && entityLabel(relatedEvent),
      ])
    )
  })
}

export {
  entityKey,
  entityText,
  eventLabel,
  eventsForEntity,
  filterAuditEvents,
  filterEvidence,
  formatAuditDate,
  indexAuditRecords,
  orderEvents,
  readAuditFilters,
  resolveEntityKey,
  selectionForSource,
}
