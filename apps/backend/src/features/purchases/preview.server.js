import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { createPurchasesDemoApp } from './demo.app.js'

const app = createPurchasesDemoApp()

const backend = app.listen(3001, '127.0.0.1')
const frontend = await createServer({
  root: fileURLToPath(new URL('../../../../frontend/', import.meta.url)),
  define: {
    'import.meta.env.VITE_PURCHASES_ISOLATED_DEMO': JSON.stringify('true'),
  },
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
