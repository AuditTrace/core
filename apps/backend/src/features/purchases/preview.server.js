import { fileURLToPath } from 'node:url'
import express from 'express'
import { createServer } from 'vite'
import {
  createMemoryGovernanceMock,
  createMemoryPurchaseStore,
  createPurchaseService,
  createPurchasesRouter,
} from './index.js'

const app = express()
const repository = createMemoryPurchaseStore()
const governance = createMemoryGovernanceMock()
const service = createPurchaseService({ repository, ...governance })

app.use(express.json())
app.use('/api/purchases', createPurchasesRouter(service))

const backend = app.listen(3001, '127.0.0.1')
const frontend = await createServer({
  root: fileURLToPath(new URL('../../../../frontend/', import.meta.url)),
  server: {
    host: '127.0.0.1',
    port: 5174,
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:3001' },
  },
})

try {
  await frontend.listen()
  console.log('Pré-visualização de compras: http://127.0.0.1:5174/compras')
} catch (error) {
  backend.close()
  throw error
}

async function close() {
  await frontend.close()
  await new Promise((resolve) => backend.close(resolve))
}

process.once('SIGINT', close)
process.once('SIGTERM', close)
