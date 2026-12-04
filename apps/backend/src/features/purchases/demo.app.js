import express from 'express'
import { apiErrorHandler } from '../../shared/http/apiResponses.js'
import {
  createDemoActorDirectory,
  createMemoryGovernanceMock,
  createMemoryPurchaseStore,
  createPurchaseService,
  createPurchasesRouter,
} from './index.js'

// Explicit local composition. No fallback when a real integration fails.
export function createPurchasesDemoApp() {
  const app = express()
  const repository = createMemoryPurchaseStore()
  const governance = createMemoryGovernanceMock()
  const actorDirectory = createDemoActorDirectory()
  const service = createPurchaseService({
    repository,
    actorDirectory,
    ...governance,
  })
  app.use(express.json())
  app.use('/api/purchases', createPurchasesRouter(service))
  app.use(apiErrorHandler)
  return app
}
