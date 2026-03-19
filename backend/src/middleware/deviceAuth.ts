import { FastifyRequest, FastifyReply } from 'fastify'
import { db } from '../db'
import { touchActiveUser } from '../services/matching'
import geoip from 'geoip-lite'

declare module 'fastify' {
  interface FastifyRequest {
    userId: string
    deviceIdHash: string
    countryCode: string | null
  }
}

/**
 * Middleware that resolves/creates the User from the X-Device-Id header.
 * Also updates lastActiveAt and refreshes the active user pool.
 */
export async function deviceAuthMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const deviceIdHash = request.headers['x-device-id']

  if (!deviceIdHash || typeof deviceIdHash !== 'string' || deviceIdHash.length < 32) {
    reply.code(401).send({ error: 'MISSING_DEVICE_ID' })
    return
  }

  // Derive country from IP (never stored as-is — only the country code)
  const ip = request.ip
  let countryCode: string | null = null

  if (ip && ip !== '127.0.0.1' && ip !== '::1') {
    const geo = geoip.lookup(ip)
    countryCode = geo?.country ?? null
  }

  // Upsert user
  const user = await db.user.upsert({
    where: { deviceIdHash },
    create: { deviceIdHash, countryCode, lastActiveAt: new Date() },
    update: { lastActiveAt: new Date(), countryCode: countryCode ?? undefined },
    select: { id: true, deviceIdHash: true },
  })

  request.userId = user.id
  request.deviceIdHash = deviceIdHash
  request.countryCode = countryCode

  // Update active pool (fire-and-forget, non-blocking)
  touchActiveUser(deviceIdHash).catch(err =>
    console.error('[ActivePool] Failed to touch user:', err)
  )
}
