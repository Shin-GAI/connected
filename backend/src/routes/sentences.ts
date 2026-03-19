import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { db } from '../db'
import { syncContentFilter, asyncContentFilter } from '../services/contentFilter'
import { fanOut } from '../services/propagation'
import { recomputeStats } from '../services/stats'
import { config } from '../config'

const throwSchema = z.object({
  text: z.string().min(1).max(100),
  mode: z.enum(['PULSE', 'CHAIN']),
})

export async function sentencesRoutes(app: FastifyInstance): Promise<void> {
  // POST /sentences — throw a new sentence
  app.post('/sentences', async (request, reply) => {
    const body = throwSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: 'INVALID_REQUEST', details: body.error.format() })
    }

    const { text, mode } = body.data
    const { userId } = request

    // Check content filter (sync)
    const filterResult = syncContentFilter(text)
    if (filterResult.blocked) {
      return reply.code(400).send({ error: 'CONTENT_FILTERED', hint: 'Please rephrase.' })
    }

    // Ensure user doesn't already have an active chain
    const existingChain = await db.chain.findFirst({
      where: { sentence: { senderId: userId }, status: 'ACTIVE' },
      select: { id: true },
    })

    if (existingChain) {
      return reply.code(409).send({
        error: 'ACTIVE_CHAIN_EXISTS',
        chainId: existingChain.id,
      })
    }

    const chainConfig = mode === 'PULSE' ? config.chain.pulse : config.chain.chain

    const expiresAt = new Date(Date.now() + config.chain.ttlHours * 60 * 60 * 1000)

    // Create sentence + chain in a transaction
    const { sentence, chain } = await db.$transaction(async tx => {
      const sentence = await tx.sentence.create({
        data: { text, senderId: userId, expiresAt },
      })

      const chain = await tx.chain.create({
        data: {
          sentenceId: sentence.id,
          mode,
          branchFactor: chainConfig.branchFactor,
          actionWindowSec: chainConfig.actionWindowSec,
        },
      })

      await tx.event.create({
        data: { type: 'throw', chainId: chain.id, userId, payload: { mode } },
      })

      return { sentence, chain }
    })

    // Kick off async fan-out (non-blocking)
    fanOut(chain.id, null, request.countryCode, 0).catch(err =>
      console.error('[FanOut] Initial fan-out failed:', err)
    )

    // Async content filter (fire-and-forget)
    asyncContentFilter(sentence.id, text).catch(err =>
      console.error('[ContentFilter] Async filter failed:', err)
    )

    return reply.code(201).send({
      sentenceId: sentence.id,
      chainId: chain.id,
      sentenceText: sentence.text,
      mode,
      expiresAt: sentence.expiresAt.toISOString(),
      initialRecipientCount: chainConfig.branchFactor,
    })
  })

  // GET /sentences/:id/watch — sender's live view
  app.get('/sentences/:id/watch', async (request, reply) => {
    const { id } = request.params as { id: string }
    const { userId } = request

    const sentence = await db.sentence.findUnique({
      where: { id },
      include: {
        chains: {
          include: {
            hops: {
              select: {
                id: true,
                countryCode: true,
                status: true,
                depth: true,
                createdAt: true,
              },
              orderBy: { createdAt: 'asc' },
            },
          },
        },
      },
    })

    if (!sentence) {
      return reply.code(404).send({ error: 'NOT_FOUND' })
    }

    if (sentence.senderId !== userId) {
      return reply.code(403).send({ error: 'FORBIDDEN' })
    }

    const chain = sentence.chains[0]
    if (!chain) {
      return reply.code(404).send({ error: 'CHAIN_NOT_FOUND' })
    }

    const validHops = chain.hops.filter(h => h.status !== 'TIMED_OUT')
    const countriesReached = [...new Set(validHops.map(h => h.countryCode).filter(Boolean))]
    const pathCountries = chain.hops
      .filter(h => h.countryCode)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map(h => h.countryCode as string)

    const uniquePathCountries = [...new Set(pathCountries)]
    const liveHopCount = chain.hops.filter(h => h.status === 'PENDING').length
    const maxDepth = chain.hops.reduce((max, h) => Math.max(max, h.depth), 0)

    return reply.send({
      sentenceId: sentence.id,
      chainId: chain.id,
      sentenceText: sentence.text,
      mode: chain.mode,
      status: chain.status,
      expiresAt: sentence.expiresAt.toISOString(),
      stats: {
        peopleReached: validHops.length,
        countriesReached,
        currentDepth: maxDepth,
        liveHopCount,
      },
      pathCountries: uniquePathCountries,
    })
  })
}
