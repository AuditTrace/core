import express from 'express'
import { createSupplierRoutes } from './features/suppliers/supplier-routes.js'
import { createSupplierService } from './features/suppliers/supplier-service.js'
import { createSupplierRepository } from './features/suppliers/supplier-repository.js'

const app = express()

app.use(express.json())

const supplierService = createSupplierService(createSupplierRepository())

app.get('/api/health', (_request, response) => {
  response
    .status(200)
    .json({ status: 'ok', message: 'AuditTrace API is operational' })
})

app.use('/api', createSupplierRoutes(supplierService))

app.use((_request, response) => {
  response.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found.',
      details: [],
    },
  })
})

app.use((error, _request, response, next) => {
  if (response.headersSent) {
    return next(error)
  }

  if (error instanceof SyntaxError && 'body' in error) {
    return response.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid JSON body.',
        details: [],
      },
    })
  }

  if (error.status) {
    return response.status(error.status).json({
      error: {
        code: error.code ?? 'INTERNAL_ERROR',
        message: error.message,
        details: error.details ?? [],
      },
    })
  }

  console.error(error)
  return response.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Internal server error.',
      details: [],
    },
  })
})

export default app
