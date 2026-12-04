import { Router } from 'express'
import { sendSuccess } from '../../shared/http/apiResponses.js'

function createSupplierRoutes(service) {
  const router = Router()

  function handle(handler, successStatus = 200) {
    return async (request, response, next) => {
      try {
        const result = await handler(request)
        sendSuccess(response, result, successStatus)
      } catch (error) {
        next(error)
      }
    }
  }

  router.get(
    '/suppliers',
    handle(() => service.listSuppliers()),
  )
  router.post(
    '/suppliers',
    handle((request) => service.createSupplier(request.body ?? {}), 201),
  )
  router.get(
    '/suppliers/:supplierId',
    handle((request) =>
      service.getSupplier({ supplierId: request.params.supplierId }),
    ),
  )
  router.patch(
    '/suppliers/:supplierId',
    handle((request) =>
      service.updateSupplier({
        ...(request.body ?? {}),
        supplierId: request.params.supplierId,
      }),
    ),
  )
  router.delete(
    '/suppliers/:supplierId',
    handle((request) =>
      service.deleteSupplier({ supplierId: request.params.supplierId }),
    ),
  )
  router.post(
    '/suppliers/:supplierId/security-assessments',
    handle(
      (request) =>
        service.recordSecurityAssessment({
          ...(request.body ?? {}),
          supplierId: request.params.supplierId,
        }),
      201,
    ),
  )
  router.post(
    '/suppliers/:supplierId/dependencies',
    handle(
      (request) =>
        service.addDependency({
          ...(request.body ?? {}),
          supplierId: request.params.supplierId,
        }),
      201,
    ),
  )
  router.delete(
    '/suppliers/:supplierId/dependencies/:relatedSupplierId',
    handle((request) =>
      service.removeDependency({
        supplierId: request.params.supplierId,
        relatedSupplierId: request.params.relatedSupplierId,
      }),
    ),
  )
  router.get(
    '/suppliers/:supplierId/dependency-analysis',
    handle((request) =>
      service.analyzeSupplierDependencies({
        supplierId: request.params.supplierId,
      }),
    ),
  )
  router.post(
    '/suppliers/:supplierId/risk-checks',
    handle((request) =>
      service.runSupplierRiskChecks({
        supplierId: request.params.supplierId,
      }),
    ),
  )
  router.get(
    '/policies',
    handle(() => service.listPolicies()),
  )

  return router
}

export { createSupplierRoutes }
