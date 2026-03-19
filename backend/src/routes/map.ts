import { FastifyInstance } from 'fastify'
import { redisSub, redis } from '../redis'
import { MAP_EVENTS_CHANNEL } from '../redis'

const SSE_HEARTBEAT_MS = 30_000

export async function mapRoutes(app: FastifyInstance): Promise<void> {
  // GET /map/stream — Server-Sent Events for live map updates
  app.get('/map/stream', async (request, reply) => {
    reply.raw.setHeader('Content-Type', 'text/event-stream')
    reply.raw.setHeader('Cache-Control', 'no-cache')
    reply.raw.setHeader('Connection', 'keep-alive')
    reply.raw.setHeader('X-Accel-Buffering', 'no')
    reply.raw.flushHeaders()

    let eventId = Date.now()

    // Subscribe to Redis pub/sub channel
    const subscriber = redisSub.duplicate()
    await subscriber.subscribe(MAP_EVENTS_CHANNEL)

    const onMessage = (_channel: string, message: string) => {
      reply.raw.write(`id: ${eventId++}\nevent: country_hop\ndata: ${message}\n\n`)
    }

    subscriber.on('message', onMessage)

    // Heartbeat to keep connection alive
    const heartbeat = setInterval(() => {
      reply.raw.write(': ping\n\n')
    }, SSE_HEARTBEAT_MS)

    // Cleanup on disconnect
    request.raw.on('close', () => {
      clearInterval(heartbeat)
      subscriber.unsubscribe(MAP_EVENTS_CHANNEL)
      subscriber.disconnect()
    })

    // Keep connection open
    await new Promise<void>((resolve) => {
      request.raw.on('close', resolve)
    })
  })

  // GET /map/recent — polling alternative
  app.get('/map/recent', async (request, reply) => {
    const { since } = request.query as { since?: string }
    const sinceTs = since ? parseInt(since, 10) : Date.now() - 60 * 1000

    // Fetch from the recent events list
    const raw = await redis.lrange('map:recent_events', 0, 99)
    const events = raw
      .map(r => {
        try { return JSON.parse(r) } catch { return null }
      })
      .filter((e): e is { fromCountry: string; toCountry: string; ts: number } =>
        e !== null && e.ts > sinceTs
      )
      .sort((a, b) => a.ts - b.ts)

    return reply.send({
      hops: events,
      since: Date.now(),
    })
  })
}
