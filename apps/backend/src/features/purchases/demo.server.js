import { createPurchasesDemoApp } from './demo.app.js'

const app = createPurchasesDemoApp()

app.listen(3000, '127.0.0.1', () => {
  console.log('API de Compras em http://localhost:3000/api/purchases')
})
