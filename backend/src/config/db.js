import mongoose from 'mongoose'
import { env } from './env.js'

let memoryServer = null

function isConnectError(err) {
  const msg = String(err?.message || '')
  return (
    err?.name === 'MongooseServerSelectionError' ||
    /ECONNREFUSED|Server selection timed out|failed to connect/i.test(msg)
  )
}

async function connectWithUri(uri, timeoutMs = 5000) {
  mongoose.set('strictQuery', true)
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: timeoutMs,
    maxPoolSize: 10,
  })
}

export async function connectDB() {
  try {
    await connectWithUri(env.mongoUri)
    console.log(`✔ MongoDB connected → ${mongoose.connection.name}`)
    return { uri: env.mongoUri, memory: false }
  } catch (err) {
    if (!isConnectError(err)) throw err

    if (!env.allowMemoryFallback || env.isProd) {
      console.error('✖ MongoDB connection failed:', err.message)
      throw err
    }

    console.warn(
      `⚠ Could not reach MongoDB at "${env.mongoUri}".\n` +
        '  Starting an in-memory MongoDB for development (data resets on restart).\n' +
        '  Set MONGODB_URI in server/.env to use a persistent database.'
    )

    const { MongoMemoryServer } = await import('mongodb-memory-server')
    memoryServer = await MongoMemoryServer.create({
      instance: { dbName: 'sargam' },
    })
    const uri = memoryServer.getUri('sargam')
    await connectWithUri(uri, 10000)
    console.log('✔ In-memory MongoDB connected')
    return { uri, memory: true }
  }
}

export async function disconnectDB() {
  await mongoose.disconnect()
  if (memoryServer) {
    await memoryServer.stop()
    memoryServer = null
  }
}

export function dbStatus() {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting']
  return {
    state: states[mongoose.connection.readyState] || 'unknown',
    name: mongoose.connection.name || null,
    memory: Boolean(memoryServer),
  }
}
