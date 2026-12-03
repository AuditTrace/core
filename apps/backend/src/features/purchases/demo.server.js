import express from 'express'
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

app.listen(3000, '127.0.0.1', () => {
  console.log('API de Compras em http://localhost:3000/api/purchases')
})
