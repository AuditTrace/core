import express from 'express'
import {
  apiErrorHandler,
  apiNotFoundHandler,
  sendSuccess,
} from './shared/http/apiResponses.js'

const app = express()

app.use(express.json())

app.get('/api/health', (_request, response) => {
  sendSuccess(response, {
    status: 'ok',
    message: 'AuditTrace API is operational',
  })
})

app.use(apiNotFoundHandler)
app.use(apiErrorHandler)

export default app
