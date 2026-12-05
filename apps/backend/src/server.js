import app, { createApp } from './app.js'
import { createSeededDemoServices } from './demo/scenarios.js'

const port = Number(process.env.PORT ?? 3000)
const demo = process.argv.includes('--demo')
const serverApp = demo
  ? createApp({
      demo: true,
      preparedDemoServices: (await createSeededDemoServices()).services,
    })
  : app

serverApp.listen({ port, host: demo ? '127.0.0.1' : undefined }, () => {
  console.log(
    demo
      ? `AuditTrace demo API (in-memory) at http://127.0.0.1:${port}`
      : `AuditTrace API listening on port ${port}`,
  )
})
