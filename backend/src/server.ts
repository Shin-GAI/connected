import Fastify from 'fastify'
import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import { config } from './config'
import { redis } from './redis'
import { deviceAuthMiddleware } from './middleware/deviceAuth'
import { usersRoutes } from './routes/users'
import { sentencesRoutes } from './routes/sentences'
import { hopsRoutes } from './routes/hops'
import { mapRoutes } from './routes/map'
import { chainsRoutes } from './routes/chains'
import { registerRepeatableJobs } from './jobs/queues'
import './jobs/workers' // Start workers on server boot

async function bootstrap(): Promise<void> {
  const app = Fastify({
    logger: {
      level: config.nodeEnv === 'production' ? 'warn' : 'info',
      // Never log request bodies (may contain sentence text)
      serializers: {
        req: (req) => ({ method: req.method, url: req.url }),
      },
    },
    trustProxy: true,
  })

  // ─── Plugins ───────────────────────────────────────────────────────────────

  await app.register(cors, {
    origin: config.nodeEnv === 'production'
      ? ['https://connected.app', /^exp:\/\//]
      : true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  })

  await app.register(rateLimit, {
    global: true,
    max: config.rateLimit.defaultMax,
    timeWindow: config.rateLimit.defaultWindow,
    redis,
    keyGenerator: (request) =>
      (request.headers['x-device-id'] as string) ?? request.ip,
    errorResponseBuilder: () => ({
      error: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests. Please slow down.',
    }),
  })

  // ─── Health check (no auth required) ───────────────────────────────────────

  app.get('/health', async (_, reply) => {
    return reply.send({ status: 'ok', ts: new Date().toISOString() })
  })

  // ─── Auth middleware (all /v1/* routes require X-Device-Id) ────────────────

  app.addHook('preHandler', async (request, reply) => {
    // Skip auth for health check and non-versioned routes
    if (!request.routerPath?.startsWith('/v1')) return
    await deviceAuthMiddleware(request, reply)
  })

  // ─── Routes ────────────────────────────────────────────────────────────────

  const API_PREFIX = '/v1'

  await app.register(usersRoutes, { prefix: API_PREFIX })
  await app.register(sentencesRoutes, { prefix: API_PREFIX })
  await app.register(hopsRoutes, { prefix: API_PREFIX })
  await app.register(mapRoutes, { prefix: API_PREFIX })
  await app.register(chainsRoutes, { prefix: API_PREFIX })

  // ─── Start ─────────────────────────────────────────────────────────────────

  try {
    await redis.connect()
    await registerRepeatableJobs()
    await app.listen({ port: config.port, host: '0.0.0.0' })
    console.log(`[Server] Running on port ${config.port}`)
  } catch (err) {
    app.log.error(err)
    process.exit(1)
  }

  // Graceful shutdown
  const shutdown = async () => {
    await app.close()
    await redis.quit()
    process.exit(0)
  }

  process.on('SIGTERM', shutdown)
  process.on('SIGINT', shutdown)
}

bootstrap()
