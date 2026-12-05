import { Router } from 'express'
import { sendSuccess } from '../../shared/http/apiResponses.js'

export function createDashboardRouter(dashboardService) {
  const router = Router()

  router.get('/summary', async (_request, response) => {
    response.set('Cache-Control', 'no-store')
    if (!dashboardService) {
      return response.status(503).json({
        error: {
          code: 'DASHBOARD_UNAVAILABLE',
          message: 'An integrated data source is required for the dashboard.',
        },
      })
    }
    return sendSuccess(response, await dashboardService.getDashboardSummary())
  })

  return router
}
