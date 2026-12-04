import express from 'express'
import {
  apiErrorHandler,
  apiNotFoundHandler,
} from '../../shared/http/apiResponses.js'
import { createAlertController } from './alertController.js'
import { createAlertRoutes } from './alertRoutes.js'
import { createDomainError } from './alertSeverity.js'

/**
 * Executa `console.assert` e lança erro caso a asserção falhe,
 * garantindo código de saída diferente de zero em caso de falha.
 *
 * @param {boolean} condition
 * @param {string} message
 */
function assert(condition, message) {
  console.assert(condition, message)
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`)
  }
}

/**
 * Cria um serviço stub controlado para testar o contrato HTTP das rotas de alertas
 * sem depender do merge de outras PRs.
 */
function createAlertsServiceStub() {
  const alerts = [
    {
      id: 'ALT-001',
      policyCode: 'R02',
      subjectId: 'PO-1042',
      severity: 'critical',
      status: 'Open',
      evidenceIds: ['EVT-410'],
      evidenceAvailable: true,
    },
  ]

  let nextPending = alerts[0]

  return {
    lastListParams: null,
    async listAlerts(params) {
      this.lastListParams = params
      return alerts
    },
    async peekNextAlert() {
      return nextPending
    },
    setNextPending(value) {
      nextPending = value
    },
    async getAlert({ alertId }) {
      const found = alerts.find((item) => item.id === alertId)
      if (!found) {
        throw createDomainError('NOT_FOUND', `Alert not found: ${alertId}`)
      }
      return found
    },
    async reviewAlert({ alertId, actorId, decision, justification }) {
      const found = alerts.find((item) => item.id === alertId)
      if (!found) {
        throw createDomainError('NOT_FOUND', `Alert not found: ${alertId}`)
      }
      if (!actorId || !justification || String(justification).trim() === '') {
        throw createDomainError(
          'VALIDATION_ERROR',
          'actorId and justification are required',
        )
      }
      if (found.status === 'Reviewed') {
        throw createDomainError(
          'CONFLICT',
          `Alert already reviewed: ${alertId}`,
        )
      }
      found.status = 'Reviewed'
      found.decision = decision ?? 'acknowledged'
      found.decisionJustification = justification
      nextPending = null
      return {
        alert: { ...found },
        auditEvent: { id: 'EVT-900', eventType: 'ALERT_REVIEWED' },
      }
    },
  }
}

/**
 * Executa testes HTTP das rotas de alertas cobrindo envelopes `{ data }` / `{ error }`
 * e códigos `200`, `400`, `404` e `409`.
 */
async function runAlertRoutesTests() {
  const alertsService = createAlertsServiceStub()
  const alertController = createAlertController({ alertsService })
  const alertRoutes = createAlertRoutes({ alertController })

  const app = express()
  app.use(express.json())
  app.use('/api/alerts', alertRoutes)
  app.use(apiNotFoundHandler)
  app.use(apiErrorHandler)

  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance))
  })

  try {
    const address = server.address()
    const baseUrl = `http://127.0.0.1:${address.port}/api/alerts`

    // 1. GET /api/alerts com filtros e ordenação na query
    const listResponse = await fetch(
      `${baseUrl}?policyCode=R02&evidenceAvailable=true&sort=severity:desc,createdAt:asc`,
    )
    const listPayload = await listResponse.json()
    assert(listResponse.status === 200, 'GET /api/alerts must return 200')
    assert(
      Array.isArray(listPayload.data) && listPayload.data.length === 1,
      'GET /api/alerts must return { data: [...] } envelope',
    )
    assert(
      alertsService.lastListParams?.filters?.evidenceAvailable === true &&
        alertsService.lastListParams?.sort?.[0]?.field === 'severity',
      'Controller must parse filters and sort from query string',
    )

    // 2. GET /api/alerts com evidenceAvailable inválido -> 400 VALIDATION_ERROR
    const badQueryResponse = await fetch(`${baseUrl}?evidenceAvailable=maybe`)
    const badQueryPayload = await badQueryResponse.json()
    assert(badQueryResponse.status === 400, 'Invalid query must return 400')
    assert(
      badQueryPayload.error?.code === 'VALIDATION_ERROR',
      'Invalid query must return VALIDATION_ERROR envelope',
    )

    const badSortResponse = await fetch(`${baseUrl}?sort=:desc`)
    const badSortPayload = await badSortResponse.json()
    assert(
      badSortResponse.status === 400 &&
        badSortPayload.error?.code === 'VALIDATION_ERROR',
      'Malformed sort query must return 400 VALIDATION_ERROR',
    )

    // 3. GET /api/alerts/next -> 200
    const nextResponse = await fetch(`${baseUrl}/next`)
    const nextPayload = await nextResponse.json()
    assert(nextResponse.status === 200, 'GET /api/alerts/next must return 200')
    assert(
      nextPayload.data?.id === 'ALT-001',
      'GET /api/alerts/next must return head alert',
    )

    // 4. GET /api/alerts/:alertId -> 200 e 404
    const detailResponse = await fetch(`${baseUrl}/ALT-001`)
    const detailPayload = await detailResponse.json()
    assert(detailResponse.status === 200, 'GET /api/alerts/:id must return 200')
    assert(
      detailPayload.data?.id === 'ALT-001',
      'GET /api/alerts/:id must return matching alert',
    )

    const notFoundResponse = await fetch(`${baseUrl}/ALT-999`)
    const notFoundPayload = await notFoundResponse.json()
    assert(
      notFoundResponse.status === 404 &&
        notFoundPayload.error?.code === 'NOT_FOUND',
      'Unknown alert ID must return 404 NOT_FOUND',
    )

    // 5. POST /api/alerts/:alertId/reviews -> 400, 200, 409
    const invalidReviewResponse = await fetch(`${baseUrl}/ALT-001/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actorId: 'USR-019', justification: '   ' }),
    })
    const invalidReviewPayload = await invalidReviewResponse.json()
    assert(
      invalidReviewResponse.status === 400 &&
        invalidReviewPayload.error?.code === 'VALIDATION_ERROR',
      'Empty justification review must return 400 VALIDATION_ERROR',
    )

    const validReviewResponse = await fetch(`${baseUrl}/ALT-001/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        actorId: 'USR-019',
        decision: 'rejected',
        justification: 'Bloqueio confirmado em trilha.',
      }),
    })
    const validReviewPayload = await validReviewResponse.json()
    assert(
      validReviewResponse.status === 200 &&
        validReviewPayload.data?.alert?.status === 'Reviewed',
      'Valid review must return 200 with updated alert',
    )

    // 6. Segunda revisão no mesmo alerta -> 409 CONFLICT
    const conflictResponse = await fetch(`${baseUrl}/ALT-001/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        actorId: 'USR-020',
        justification: 'Tentativa duplicada.',
      }),
    })
    const conflictPayload = await conflictResponse.json()
    assert(
      conflictResponse.status === 409 &&
        conflictPayload.error?.code === 'CONFLICT',
      'Duplicate review must return 409 CONFLICT',
    )

    // 7. GET /api/alerts/next com fila vazia -> 404 NOT_FOUND
    const emptyNextResponse = await fetch(`${baseUrl}/next`)
    const emptyNextPayload = await emptyNextResponse.json()
    assert(
      emptyNextResponse.status === 404 &&
        emptyNextPayload.error?.code === 'NOT_FOUND',
      'Empty FIFO queue on /next must return 404 NOT_FOUND',
    )
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
}

await runAlertRoutesTests()
