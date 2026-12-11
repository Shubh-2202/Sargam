import { createApp } from './app.js'
import { connectDB, disconnectDB } from './config/db.js'
import { env } from './config/env.js'
import { ytmusic } from './services/ytmusic.js'

async function start() {
  await connectDB()
  const app = createApp()

  const server = app.listen(env.port, env.host, () => {
    console.log(`✔ SARGAM API listening on http://${env.host}:${env.port}`)
  })

  // Warm the YT Music session in the background so the first user search is fast.
  ytmusic.preload().catch(() => {})

  const shutdown = async (signal) => {
    console.log(`\n${signal} received — shutting down`)
    server.close(async () => {
      await disconnectDB()
      process.exit(0)
    })
  }

  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))
}

start().catch((err) => {
  console.error('✖ Failed to start server:', err)
  process.exit(1)
})
