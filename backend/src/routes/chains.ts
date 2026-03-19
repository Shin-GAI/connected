import { FastifyInstance } from 'fastify'
import { db } from '../db'
import { generateShareCard } from '../services/shareCard'
import { config } from '../config'

export async function chainsRoutes(app: FastifyInstance): Promise<void> {
  // GET /chains/:id/share-card
  app.get('/chains/:id/share-card', async (request, reply) => {
    const { id } = request.params as { id: string }
    const { userId } = request

    const chain = await db.chain.findUnique({
      where: { id },
      include: {
        sentence: { select: { senderId: true } },
        hops: {
          where: { status: { not: 'TIMED_OUT' } },
          select: { recipientId: true, countryCode: true, status: true },
        },
      },
    })

    if (!chain) return reply.code(404).send({ error: 'NOT_FOUND' })

    // Sender can see their own chain's share card
    if (chain.sentence.senderId !== userId) {
      // Also allow if user was a carrier
      const wasCarrier = chain.hops.some(h => h.recipientId === userId)
      if (!wasCarrier) return reply.code(403).send({ error: 'FORBIDDEN' })
    }

    if (chain.status === 'ACTIVE') {
      return reply.code(425).send({ error: 'CHAIN_STILL_ACTIVE' })
    }

    // Generate or return cached share card
    const imageUrl = await generateShareCard(id)
    const validHops = chain.hops
    const variant = Math.ceil(Math.random() * 10)

    return reply.send({
      imageUrl,
      stats: {
        sentPeople: new Set(validHops.map(h => h.recipientId)).size,
        sentCountries: [...new Set(validHops.map(h => h.countryCode).filter(Boolean))].length,
        carriedPeople: 0,  // Carried stats are user-specific; use DailyStats for full breakdown
        carriedCountries: 0,
      },
      variant,
    })
  })
}
