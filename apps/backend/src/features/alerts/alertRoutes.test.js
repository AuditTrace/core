import express from 'express'
import {
  apiErrorHandler,
  apiNotFoundHandler,
  createApiError,
} from '../../shared/http/apiResponses.js'
import { createAlertController } from './alertController.js'
import { createAlertQueue } from './alertQueue.js'
import { createAlertRoutes } from './alertRoutes.js'
import { createAlertsService } from './alertService.js'
import { createDomainError } from './alertSeverity.js'
import { createInMemoryAlertRepository } from './inMemoryAlertRepository.js'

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
 * Cria um servidor Express efêmero para testar as rotas de alertas via HTTP.
 *
 * @param {object} alertsService
 */
async function startTestServer(alertsService) {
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

  const address = server.address()
  return {
    baseUrl: `http://127.0.0.1:${address.port}/api/alerts`,
    close: () => new Promise((resolve) => server.close(resolve)),
  }
}

/**
 * Cria um serviço stub apenas para operações ainda pendentes de merge da PR #18
 * (`peekNextAlert` e `reviewAlert`), mantendo os testes de revisão e fila.
 */
function createReviewFlowStub() {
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
    async listAlerts() {
      return alerts
    },
    async peekNextAlert() {
      return nextPending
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
 * Executa testes HTTP com o serviço real (compatível com `develop` e com a PR #18),
 * regressão de sanitização 5xx e fluxo de revisão/fila.
 */
async function runAlertRoutesTests() {
  // Parte 1: Testes HTTP usando o serviço real + alertQueue + alertFilters
  const realRepository = createInMemoryAlertRepository()
  const realQueue = createAlertQueue()
  const recordedAuditEvents = []
  const realService = createAlertsService({
    alertRepository: realRepository,
    alertQueue: realQueue,
    auditWriter: {
      async appendAuditEvent(eventInput) {
        const event = {
          id: `EVT-REAL-${recordedAuditEvents.length + 1}`,
          ...eventInput,
        }
        recordedAuditEvents.push(event)
        return event
      },
    },
  })

  await realService.createAlert({
    id: 'ALT-101',
    policyCode: 'R04',
    subjectId: 'SUP-002',
    subjectName: 'CloudSec',
    title: 'Risco indireto na cadeia',
    description: 'Caminho identificado via DFS.',
    evidenceIds: ['EVT-101'],
  })
  await realService.createAlert({
    id: 'ALT-102',
    policyCode: 'R02',
    subjectId: 'PO-1042',
    subjectName: 'Licenças Cloud',
    title: 'Tentativa de autoaprovação',
    evidenceIds: ['EVT-102'],
  })
  await realService.createAlert({
    id: 'ALT-103',
    policyCode: 'R01',
    subjectId: 'PO-1043',
    subjectName: 'Hardware',
    title: 'Valor alterado pós-aprovação',
  })

  const realServer = await startTestServer(realService)
  try {
    // 1.1 Ordenação real por severidade decrescente
    const sortedRes = await fetch(`${realServer.baseUrl}?sort=severity:desc`)
    const sortedPayload = await sortedRes.json()
    assert(
      sortedRes.status === 200,
      'GET /api/alerts?sort=severity:desc -> 200',
    )
    assert(
      JSON.stringify(sortedPayload.data.map((item) => item.id)) ===
        JSON.stringify(['ALT-102', 'ALT-103', 'ALT-101']),
      'GET /api/alerts?sort=severity:desc must order critical -> high -> medium',
    )

    // 1.2 Direção de ordenação inválida -> 400 VALIDATION_ERROR
    const invalidSortDirRes = await fetch(
      `${realServer.baseUrl}?sort=createdAt:wrong`,
    )
    const invalidSortDirPayload = await invalidSortDirRes.json()
    assert(
      invalidSortDirRes.status === 400 &&
        invalidSortDirPayload.error?.code === 'VALIDATION_ERROR',
      'sort=createdAt:wrong must return 400 VALIDATION_ERROR',
    )

    // 1.3 Filtros combinados: search + evidenceAvailable
    const searchRes = await fetch(
      `${realServer.baseUrl}?search=dfs&evidenceAvailable=true`,
    )
    const searchPayload = await searchRes.json()
    assert(
      searchRes.status === 200 &&
        searchPayload.data.length === 1 &&
        searchPayload.data[0].id === 'ALT-101',
      'search + evidenceAvailable must filter matching alerts',
    )

    // 1.4 Múltiplos valores de policyCode
    const multiPolicyRes = await fetch(
      `${realServer.baseUrl}?policyCode=R01&policyCode=R03&policyCode=R02`,
    )
    const multiPolicyPayload = await multiPolicyRes.json()
    assert(
      multiPolicyRes.status === 200 &&
        JSON.stringify(multiPolicyPayload.data.map((item) => item.id)) ===
          JSON.stringify(['ALT-102', 'ALT-103']),
      'Multiple policyCode query values must return all matching alerts',
    )

    // 1.5 GET /api/alerts/:alertId -> 200 e 404 com serviço real
    const detailRes = await fetch(`${realServer.baseUrl}/ALT-102`)
    const detailPayload = await detailRes.json()
    assert(
      detailRes.status === 200 && detailPayload.data?.id === 'ALT-102',
      'GET /api/alerts/:id must return alert from real service',
    )

    const notFoundRes = await fetch(`${realServer.baseUrl}/ALT-999`)
    const notFoundPayload = await notFoundRes.json()
    assert(
      notFoundRes.status === 404 && notFoundPayload.error?.code === 'NOT_FOUND',
      'Unknown alert ID must return 404 NOT_FOUND',
    )

    // 1.6 Preservação da ordem FIFO após filtros/ordenações visuais
    assert(
      JSON.stringify(realQueue.toArray()) ===
        JSON.stringify(['ALT-101', 'ALT-102', 'ALT-103']),
      'HTTP filtering and sorting must never alter FIFO queue order',
    )

    // 1.7 Quando integrado com a PR #18 (peekNextAlert/reviewAlert disponíveis no serviço real)
    if (
      typeof realService.peekNextAlert === 'function' &&
      typeof realService.reviewAlert === 'function'
    ) {
      const realNextRes = await fetch(`${realServer.baseUrl}/next`)
      const realNextPayload = await realNextRes.json()
      assert(
        realNextRes.status === 200 && realNextPayload.data?.id === 'ALT-101',
        'Real service /next must return ALT-101 as FIFO head',
      )

      const realInvalidReviewRes = await fetch(
        `${realServer.baseUrl}/ALT-101/reviews`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ actorId: 'USR-019', justification: '  ' }),
        },
      )
      assert(
        realInvalidReviewRes.status === 400,
        'Real service review with empty justification must return 400',
      )

      const realReviewRes = await fetch(
        `${realServer.baseUrl}/ALT-101/reviews`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            actorId: 'USR-019',
            decision: 'acknowledged',
            justification: 'Revisão HTTP integrada com sucesso.',
          }),
        },
      )
      const realReviewPayload = await realReviewRes.json()
      assert(
        realReviewRes.status === 200 &&
          realReviewPayload.data?.alert?.status === 'Reviewed' &&
          realReviewPayload.data?.auditEvent?.id === 'EVT-REAL-1',
        'Real service review must return 200 with Reviewed alert and auditEvent',
      )

      const realConflictRes = await fetch(
        `${realServer.baseUrl}/ALT-101/reviews`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            actorId: 'USR-020',
            justification: 'Segunda tentativa.',
          }),
        },
      )
      assert(
        realConflictRes.status === 409,
        'Real service duplicate review must return 409',
      )

      const realNextAfterRes = await fetch(`${realServer.baseUrl}/next`)
      const realNextAfterPayload = await realNextAfterRes.json()
      assert(
        realNextAfterRes.status === 200 &&
          realNextAfterPayload.data?.id === 'ALT-102',
        'Real service /next must advance to ALT-102 after ALT-101 is reviewed',
      )
    }
  } finally {
    await realServer.close()
  }

  // Parte 2: Sanitização de erros 5xx (inclusive createApiError com expose/details) e preservação de 4xx
  let nextSimulatedError = null
  const errorTestServer = await startTestServer({
    async listAlerts() {
      throw nextSimulatedError
    },
    async peekNextAlert() {
      throw nextSimulatedError
    },
    async getAlert() {
      throw nextSimulatedError
    },
    async reviewAlert() {
      throw nextSimulatedError
    },
  })

  try {
    // 2.1 PERSISTENCE_ERROR já encapsulado por createApiError com mensagem e details sensíveis -> 500 sanitizado
    nextSimulatedError = createApiError(
      'PERSISTENCE_ERROR',
      'mensagem secreta SQL: pg connection refused',
      { details: { sql: 'SELECT * FROM users' } },
    )
    const persistenceRes = await fetch(errorTestServer.baseUrl)
    const persistencePayload = await persistenceRes.json()
    assert(
      persistenceRes.status === 500 &&
        persistencePayload.error?.code === 'PERSISTENCE_ERROR' &&
        persistencePayload.error?.details === undefined &&
        !persistencePayload.error?.message?.includes('mensagem secreta SQL'),
      'createApiError(PERSISTENCE_ERROR) must be sanitized to generic 500 without details',
    )

    // 2.2 SUPABASE_UNAVAILABLE já encapsulado com details -> 503 sanitizado
    nextSimulatedError = createApiError(
      'SUPABASE_UNAVAILABLE',
      'secret internal supabase endpoint down',
      { details: { host: 'internal.supabase.local' } },
    )
    const unavailableRes = await fetch(errorTestServer.baseUrl)
    const unavailablePayload = await unavailableRes.json()
    assert(
      unavailableRes.status === 503 &&
        unavailablePayload.error?.code === 'SUPABASE_UNAVAILABLE' &&
        unavailablePayload.error?.details === undefined &&
        !unavailablePayload.error?.message?.includes('secret internal'),
      'createApiError(SUPABASE_UNAVAILABLE) must be sanitized to generic 503 without details',
    )

    // 2.3 INTERNAL_ERROR explícito com status 500 -> 500 sanitizado
    nextSimulatedError = createApiError(
      'INTERNAL_ERROR',
      'unexpected stack detail',
      { status: 500, details: { stack: 'secret' } },
    )
    const internalRes = await fetch(errorTestServer.baseUrl)
    const internalPayload = await internalRes.json()
    assert(
      internalRes.status === 500 &&
        internalPayload.error?.code === 'INTERNAL_ERROR' &&
        internalPayload.error?.details === undefined &&
        !internalPayload.error?.message?.includes('unexpected stack'),
      'INTERNAL_ERROR must be sanitized to generic 500 without details',
    )

    // 2.4 Preservação de mensagens públicas para erros 4xx (400, 404, 409)
    nextSimulatedError = createDomainError(
      'VALIDATION_ERROR',
      'Public validation message',
    )
    const err400Res = await fetch(errorTestServer.baseUrl)
    const err400Payload = await err400Res.json()
    assert(
      err400Res.status === 400 &&
        err400Payload.error?.message === 'Public validation message',
      '400 VALIDATION_ERROR must preserve public message',
    )

    nextSimulatedError = createDomainError(
      'NOT_FOUND',
      'Public not found message',
    )
    const err404Res = await fetch(`${errorTestServer.baseUrl}/ALT-X`)
    const err404Payload = await err404Res.json()
    assert(
      err404Res.status === 404 &&
        err404Payload.error?.message === 'Public not found message',
      '404 NOT_FOUND must preserve public message',
    )

    nextSimulatedError = createDomainError(
      'CONFLICT',
      'Public conflict message',
    )
    const err409Res = await fetch(`${errorTestServer.baseUrl}/ALT-X/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actorId: 'USR-1', justification: 'x' }),
    })
    const err409Payload = await err409Res.json()
    assert(
      err409Res.status === 409 &&
        err409Payload.error?.message === 'Public conflict message',
      '409 CONFLICT must preserve public message',
    )
  } finally {
    await errorTestServer.close()
  }

  // Parte 3: Testes HTTP de /next e /reviews com stub
  const reviewServer = await startTestServer(createReviewFlowStub())
  try {
    const badQueryRes = await fetch(
      `${reviewServer.baseUrl}?evidenceAvailable=maybe`,
    )
    const badQueryPayload = await badQueryRes.json()
    assert(
      badQueryRes.status === 400 &&
        badQueryPayload.error?.code === 'VALIDATION_ERROR',
      'Invalid evidenceAvailable query must return 400 VALIDATION_ERROR',
    )

    const badSortRes = await fetch(`${reviewServer.baseUrl}?sort=:desc`)
    const badSortPayload = await badSortRes.json()
    assert(
      badSortRes.status === 400 &&
        badSortPayload.error?.code === 'VALIDATION_ERROR',
      'Malformed sort query must return 400 VALIDATION_ERROR',
    )

    const nextRes = await fetch(`${reviewServer.baseUrl}/next`)
    const nextPayload = await nextRes.json()
    assert(
      nextRes.status === 200 && nextPayload.data?.id === 'ALT-001',
      'GET /api/alerts/next must return head alert',
    )

    const invalidReviewRes = await fetch(
      `${reviewServer.baseUrl}/ALT-001/reviews`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actorId: 'USR-019', justification: '   ' }),
      },
    )
    const invalidReviewPayload = await invalidReviewRes.json()
    assert(
      invalidReviewRes.status === 400 &&
        invalidReviewPayload.error?.code === 'VALIDATION_ERROR',
      'Empty justification review must return 400 VALIDATION_ERROR',
    )

    const validReviewRes = await fetch(
      `${reviewServer.baseUrl}/ALT-001/reviews`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorId: 'USR-019',
          decision: 'rejected',
          justification: 'Bloqueio confirmado em trilha.',
        }),
      },
    )
    const validReviewPayload = await validReviewRes.json()
    assert(
      validReviewRes.status === 200 &&
        validReviewPayload.data?.alert?.status === 'Reviewed',
      'Valid review must return 200 with updated alert',
    )

    const conflictRes = await fetch(`${reviewServer.baseUrl}/ALT-001/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        actorId: 'USR-020',
        justification: 'Tentativa duplicada.',
      }),
    })
    const conflictPayload = await conflictRes.json()
    assert(
      conflictRes.status === 409 && conflictPayload.error?.code === 'CONFLICT',
      'Duplicate review must return 409 CONFLICT',
    )

    const emptyNextRes = await fetch(`${reviewServer.baseUrl}/next`)
    const emptyNextPayload = await emptyNextRes.json()
    assert(
      emptyNextRes.status === 404 &&
        emptyNextPayload.error?.code === 'NOT_FOUND' &&
        emptyNextPayload.error.details?.reason === 'ALERT_QUEUE_EMPTY',
      'Empty FIFO queue on /next must return a structured 404 NOT_FOUND',
    )
  } finally {
    await reviewServer.close()
  }
}

await runAlertRoutesTests()
