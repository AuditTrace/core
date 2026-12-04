import { Router } from 'express'

export function createPurchasesRouter(service) {
  const router = Router()

  router.get('/', async (_request, response) => {
    const purchases = await service.listPurchases()
    response.json({ data: purchases })
  })

  router.get('/demo-actors', async (_request, response) => {
    response.json({ data: await service.listDemoActors() })
  })

  router.get('/:purchaseId', async (request, response) => {
    const purchase = await service.getPurchase({
      purchaseId: request.params.purchaseId,
    })

    response.json({ data: purchase })
  })

  // Read-only purchase projections; external audit/alert readers may be absent.
  router.get('/:purchaseId/history', async (request, response) => {
    const approvals = await service.getPurchaseHistory({
      purchaseId: request.params.purchaseId,
    })
    response.json({ data: approvals })
  })

  router.get('/:purchaseId/trace', async (request, response) => {
    const trace = await service.getPurchaseTrace({
      purchaseId: request.params.purchaseId,
    })
    response.json({ data: trace })
  })

  router.patch('/:purchaseId', async (request, response) => {
    const input = request.body
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return response.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Envie os dados da alteração em JSON.',
        },
      })
    }

    const result = await service.changePurchaseAmount({
      purchaseId: request.params.purchaseId,
      actorId: input.actorId,
      amountCents: input.amountCents,
    })
    return response.json({ data: result })
  })

  router.post('/:purchaseId/approvals', async (request, response) => {
    const input = request.body

    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return response.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Envie o ator da aprovação em JSON.',
        },
      })
    }

    const result = await service.approvePurchase({
      purchaseId: request.params.purchaseId,
      actorId: input.actorId,
    })

    return response.status(201).json({ data: result })
  })

  router.post('/:purchaseId/rejection', async (request, response) => {
    const input = request.body
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return response.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Envie a decisão em JSON.',
        },
      })
    }
    const result = await service.rejectPurchase({
      purchaseId: request.params.purchaseId,
      actorId: input.actorId,
      reason: input.reason,
    })
    return response.json({ data: result })
  })

  router.post('/', async (request, response) => {
    const input = request.body

    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return response.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Envie os dados da compra em JSON.',
        },
      })
    }

    const purchase = await service.createPurchase(input)
    response.status(201).json({ data: purchase })
  })

  router.use((error, _request, response, next) => {
    if (response.headersSent) {
      return next(error)
    }

    if (error.code === 'VALIDATION_ERROR') {
      return response.status(400).json({
        error: { code: error.code, message: error.message },
      })
    }

    if (
      error.code === 'NOT_FOUND' ||
      error.code === 'ACTOR_NOT_FOUND' ||
      error.code === 'SUPPLIER_NOT_FOUND'
    ) {
      return response.status(404).json({
        error: { code: error.code, message: error.message },
      })
    }

    if (error.code === 'ACTOR_FORBIDDEN') {
      return response.status(403).json({
        error: { code: error.code, message: error.message },
      })
    }

    if (error.code === 'DEMO_CONTEXT_UNAVAILABLE') {
      return response.status(503).json({
        error: { code: error.code, message: error.message },
      })
    }

    if (error.code === 'CONFLICT' || error.code === 'SELF_APPROVAL_FORBIDDEN') {
      return response.status(409).json({
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      })
    }

    return response.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Não foi possível concluir a operação.',
      },
    })
  })

  return router
}
