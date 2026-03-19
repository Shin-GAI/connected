import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { db } from '../db'
import { redis, REST_TOKEN_PREFIX } from '../redis'
import { onPass, checkChainAlive } from '../services/propagation'
import { recomputeStats } from '../services/stats'
import { config } from '../config'
import crypto from 'crypto'

const reportSchema = z.object({
  reason: z.enum(['harmful_content', 'spam', 'other']),
})

const restConfirmSchema = z.object({
  token: z.string().length(32),
})

const PASS_MICROCOPY_COUNT = 40

export async function hopsRoutes(app: FastifyInstance): Promise<void> {
  // GET /hops/pending — get the user's current pending hop
  app.get('/hops/pending', async (request, reply) => {
    const { userId } = request

    const hop = await db.hop.findFirst({
      where: { recipientId: userId, status: 'PENDING' },
      include: {
        chain: {
          include: {
            sentence: { select: { text: true } },
            hops: {
              where: { status: { not: 'TIMED_OUT' } },
              select: { countryCode: true, depth: true, createdAt: true },
              orderBy: { createdAt: 'asc' },
            },
          },
        },
      },
    })

    if (!hop) {
      return reply.code(204).send()
    }

    const now = Date.now()
    const expiresAt = hop.expiresAt.getTime()

    if (now > expiresAt) {
      // Hop already expired — clean up
      await db.hop.update({
        where: { id: hop.id },
        data: { status: 'TIMED_OUT', actedAt: new Date() },
      })
      await checkChainAlive(hop.chainId)
      return reply.code(204).send()
    }

    // Build path countries (last 5 for display)
    const pathCountries = [...new Set(
      hop.chain.hops
        .filter(h => h.countryCode)
        .map(h => h.countryCode as string)
    )].slice(-5)

    return reply.send({
      hopId: hop.id,
      sentenceText: hop.chain.sentence.text,
      chainMode: hop.chain.mode,
      expiresAt: hop.expiresAt.toISOString(),
      timeRemainingMs: Math.max(0, expiresAt - now),
      pathCountries,
      depth: hop.depth,
    })
  })

  // POST /hops/:id/pass — swipe right
  app.post('/hops/:id/pass', async (request, reply) => {
    const { id } = request.params as { id: string }
    const { userId } = request

    const hop = await db.hop.findUnique({
      where: { id },
      select: { id: true, chainId: true, recipientId: true, status: true, expiresAt: true, countryCode: true },
    })

    if (!hop) {
      return reply.code(404).send({ error: 'NOT_FOUND' })
    }

    if (hop.recipientId !== userId) {
      return reply.code(403).send({ error: 'FORBIDDEN' })
    }

    // Idempotent: already passed
    if (hop.status === 'PASSED') {
      return reply.send({ success: true, microcopyVariant: 1, nextHopCount: 0 })
    }

    if (hop.status !== 'PENDING') {
      return reply.code(410).send({ error: 'HOP_EXPIRED' })
    }

    if (hop.expiresAt < new Date()) {
      await db.hop.update({ where: { id }, data: { status: 'TIMED_OUT', actedAt: new Date() } })
      await checkChainAlive(hop.chainId)
      return reply.code(410).send({ error: 'HOP_EXPIRED' })
    }

    // Mark as passed
    await db.hop.update({
      where: { id },
      data: { status: 'PASSED', actedAt: new Date() },
    })

    await db.event.create({
      data: { type: 'pass', chainId: hop.chainId, hopId: id, userId, country: hop.countryCode },
    })

    // Fan out to next level (non-blocking)
    onPass(id).catch(err => console.error('[Pass] Fan-out failed:', err))

    const microcopyVariant = Math.ceil(Math.random() * PASS_MICROCOPY_COUNT)
    const chain = await db.chain.findUnique({ where: { id: hop.chainId }, select: { branchFactor: true } })

    return reply.send({
      success: true,
      microcopyVariant,
      nextHopCount: chain?.branchFactor ?? 1,
    })
  })

  // POST /hops/:id/rest/initiate — step 1 of rest confirmation
  app.post('/hops/:id/rest/initiate', async (request, reply) => {
    const { id } = request.params as { id: string }
    const { userId } = request

    const hop = await db.hop.findUnique({
      where: { id },
      select: { id: true, recipientId: true, status: true, expiresAt: true },
    })

    if (!hop) return reply.code(404).send({ error: 'NOT_FOUND' })
    if (hop.recipientId !== userId) return reply.code(403).send({ error: 'FORBIDDEN' })
    if (hop.status !== 'PENDING') return reply.code(410).send({ error: 'HOP_EXPIRED' })
    if (hop.expiresAt < new Date()) return reply.code(410).send({ error: 'HOP_EXPIRED' })

    const token = crypto.randomBytes(16).toString('hex')
    await redis.set(`${REST_TOKEN_PREFIX}${id}`, token, 'EX', config.restTokenTtlSec)

    return reply.send({ token, expiresIn: config.restTokenTtlSec })
  })

  // POST /hops/:id/rest/confirm — step 2 of rest confirmation
  app.post('/hops/:id/rest/confirm', async (request, reply) => {
    const { id } = request.params as { id: string }
    const { userId } = request

    const body = restConfirmSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: 'INVALID_REQUEST' })
    }

    const { token } = body.data

    // Verify token
    const storedToken = await redis.get(`${REST_TOKEN_PREFIX}${id}`)
    if (!storedToken || storedToken !== token) {
      return reply.code(400).send({ error: 'INVALID_TOKEN' })
    }

    const hop = await db.hop.findUnique({
      where: { id },
      select: { id: true, chainId: true, recipientId: true, status: true, countryCode: true },
    })

    if (!hop) return reply.code(404).send({ error: 'NOT_FOUND' })
    if (hop.recipientId !== userId) return reply.code(403).send({ error: 'FORBIDDEN' })
    if (hop.status !== 'PENDING') return reply.code(410).send({ error: 'HOP_EXPIRED' })

    // Single-use token — delete immediately
    await redis.del(`${REST_TOKEN_PREFIX}${id}`)

    await db.hop.update({
      where: { id },
      data: { status: 'RESTED', actedAt: new Date() },
    })

    await db.event.create({
      data: { type: 'rest_confirm', chainId: hop.chainId, hopId: id, userId, country: hop.countryCode },
    })

    // Cancel timeout job for this hop
    const { timeoutQueue } = await import('../jobs/queues')
    await timeoutQueue.remove(`timeout_${id}`).catch(() => null) // ignore if job already ran

    await checkChainAlive(hop.chainId)
    await recomputeStats(hop.chainId)

    // Get how far the sentence travelled before this rest
    const chainHops = await db.hop.findMany({
      where: { chainId: hop.chainId, status: { not: 'TIMED_OUT' } },
      select: { recipientId: true, countryCode: true },
    })

    const peopleCount = new Set(chainHops.map(h => h.recipientId)).size
    const countriesCount = new Set(chainHops.map(h => h.countryCode).filter(Boolean)).size

    return reply.send({
      success: true,
      message: 'The sentence rests here. Thank you for carrying it.',
      stats: { peopleReached: peopleCount, countriesReached: countriesCount },
    })
  })

  // POST /hops/:id/report
  app.post('/hops/:id/report', async (request, reply) => {
    const { id } = request.params as { id: string }
    const { userId } = request

    const body = reportSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: 'INVALID_REQUEST' })
    }

    const hop = await db.hop.findUnique({ where: { id }, select: { id: true } })
    if (!hop) return reply.code(404).send({ error: 'NOT_FOUND' })

    // Check if user already reported this hop
    const existingReport = await db.report.findFirst({
      where: { hopId: id, reporterId: userId },
    })
    if (existingReport) {
      return reply.code(409).send({ error: 'ALREADY_REPORTED' })
    }

    const report = await db.report.create({
      data: { hopId: id, reporterId: userId, reason: body.data.reason },
    })

    // Auto-hide check: if 5+ reports in 1h, flag the sentence
    const recentReports = await db.report.count({
      where: {
        hopId: id,
        createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) },
      },
    })

    if (recentReports >= 5) {
      // Soft-flag the chain's sentence
      const hopFull = await db.hop.findUnique({ where: { id }, include: { chain: { include: { sentence: true } } } })
      if (hopFull) {
        await db.sentence.update({
          where: { id: hopFull.chain.sentenceId },
          data: { flagged: true },
        })
      }
    }

    return reply.code(201).send({ reportId: report.id })
  })
}
