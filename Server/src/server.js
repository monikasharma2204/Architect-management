import { createApp } from './app.js'
import { prisma } from './config/db.js'
import { env } from './config/env.js'

const server = createApp().listen(env.PORT, () => {
  console.log(`Aditya Constructions API listening on port ${env.PORT} (${env.NODE_ENV}); allowed origins: ${env.corsOrigins.join(', ')}`)
})

async function shutdown(signal) {
  console.log(`${signal} received, shutting down…`)
  server.close(async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
