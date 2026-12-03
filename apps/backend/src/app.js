import express from 'express'

const app = express()

app.use(express.json())

app.get('/api/health', (_request, response) => {
  response
    .status(200)
    .json({ status: 'ok', message: 'AuditTrace API is operational' })
})

app.use((_request, response) => {
  response.status(404).json({ error: 'Route not found' })
})

app.use((error, _request, response, next) => {
  if (response.headersSent) {
    return next(error)
  }

  if (error instanceof SyntaxError && 'body' in error) {
    return response.status(400).json({ error: 'Invalid JSON body' })
  }

  return response.status(500).json({ error: 'Internal server error' })
})

export default app
