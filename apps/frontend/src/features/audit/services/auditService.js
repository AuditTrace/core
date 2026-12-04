import { apiClient } from '@/shared/api/apiClient'
import { auditDemoData } from '../data/auditDemoData'

const requiredText = ['id', 'entityType', 'entityId', 'eventType', 'createdAt']
const optionalText = [
  'actorId',
  'relatedPolicyCode',
  'correlationId',
  'details',
]

async function getAuditData({ source, signal }) {
  if (source === 'demo') {
    return auditDemoData
  }

  const events = await apiClient.get('/audit-events', {
    query: { order: 'desc' },
    signal,
  })

  // GET /audit-events exposes embedded evidenceData, but has no evidence
  // collection. A null collection denotes an unavailable capability.
  if (
    !Array.isArray(events) ||
    events.some(
      (event) =>
        !event ||
        requiredText.some(
          (key) => typeof event[key] !== 'string' || !event[key].trim(),
        ) ||
        optionalText.some(
          (key) => event[key] != null && typeof event[key] !== 'string',
        ) ||
        (event.sequenceNumber != null &&
          !Number.isSafeInteger(event.sequenceNumber)) ||
        !Number.isFinite(Date.parse(event.createdAt)),
    ) ||
    new Set(events.map(({ id }) => id)).size !== events.length
  ) {
    throw new Error('Unexpected audit response.')
  }

  return { events, evidence: null }
}

export { getAuditData }
