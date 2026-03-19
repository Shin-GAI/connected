import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { db } from '../db'
import { redis, DAILY_WRAP_PREFIX } from '../redis'

const settingsSchema = z.object({
  pushOptIn: z.boolean().optional(),
  pushToken: z.string().max(200).optional(),
})

export async function usersRoutes(app: FastifyInstance): Promise<void> {
  // GET /users/me — current user state
  app.get('/users/me', async (request, reply) => {
    const { userId } = request

    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, countryCode: true, pushOptIn: true, dailyWrapShown: true },
    })

    if (!user) {
      return reply.code(404).send({ error: 'USER_NOT_FOUND' })
    }

    // Check pending hop
    const pendingHop = await db.hop.findFirst({
      where: { recipientId: userId, status: 'PENDING' },
      select: { id: true },
    })

    // Check active chain
    const activeChain = await db.chain.findFirst({
      where: { sentence: { senderId: userId }, status: 'ACTIVE' },
      select: { id: true },
    })

    // Check daily wrap
    const wrapData = await redis.get(`${DAILY_WRAP_PREFIX}${userId}`)
    const dailyWrapReady = wrapData !== null

    return reply.send({
      userId: user.id,
      countryCode: user.countryCode,
      pushOptIn: user.pushOptIn,
      hasPendingHop: pendingHop !== null,
      hasActiveChain: activeChain !== null,
      dailyWrapReady,
    })
  })

  // PATCH /users/me/settings
  app.patch('/users/me/settings', async (request, reply) => {
    const body = settingsSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: 'INVALID_REQUEST', details: body.error.format() })
    }

    const { pushOptIn, pushToken } = body.data
    const update: Record<string, unknown> = {}

    if (pushOptIn !== undefined) update.pushOptIn = pushOptIn
    if (pushToken !== undefined) update.pushToken = pushToken

    const user = await db.user.update({
      where: { id: request.userId },
      data: update,
      select: { pushOptIn: true },
    })

    return reply.send({ pushOptIn: user.pushOptIn })
  })

  // GET /users/me/daily-wrap — returns once per day
  app.get('/users/me/daily-wrap', async (request, reply) => {
    const { userId } = request
    const key = `${DAILY_WRAP_PREFIX}${userId}`

    const raw = await redis.get(key)
    if (!raw) {
      return reply.code(204).send()
    }

    const data = JSON.parse(raw)

    // Mark as shown — delete from Redis so it's not served again today
    await redis.del(key)

    await db.event.create({
      data: { type: 'daily_wrap_shown', userId },
    })

    return reply.send(data)
  })
}
