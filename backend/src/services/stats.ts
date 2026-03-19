import { db } from '../db'
import { config } from '../config'
import { HopStatus } from '@prisma/client'

interface HopNode {
  id: string
  recipientId: string
  countryCode: string | null
  parentHopId: string | null
  status: HopStatus
}

/**
 * Traverses the hop tree to find all descendant hops of a given hop.
 */
function getDescendants(hopId: string, childrenMap: Map<string, HopNode[]>): HopNode[] {
  const children = childrenMap.get(hopId) ?? []
  return [...children, ...children.flatMap(c => getDescendants(c.id, childrenMap))]
}

/**
 * Recomputes DailyStats for all users involved in a chain.
 * Called after every pass, rest, or timeout event.
 */
export async function recomputeStats(chainId: string): Promise<void> {
  const chain = await db.chain.findUnique({
    where: { id: chainId },
    include: {
      sentence: { include: { sender: true } },
      hops: {
        select: {
          id: true,
          recipientId: true,
          countryCode: true,
          parentHopId: true,
          status: true,
        },
      },
    },
  })

  if (!chain) return

  // Exclude timed-out hops from counts (they didn't really "receive" meaningfully)
  const validHops = chain.hops.filter(h => h.status !== 'TIMED_OUT')

  // Build children map for tree traversal
  const childrenMap = new Map<string, HopNode[]>()
  for (const hop of validHops) {
    const key = hop.parentHopId ?? 'ROOT'
    childrenMap.set(key, [...(childrenMap.get(key) ?? []), hop])
  }

  const expiresAt = new Date(Date.now() + config.stats.expiryDays * 24 * 60 * 60 * 1000)

  // Sender stats: all valid hops in the chain
  const senderId = chain.sentence.senderId
  const allRecipientIds = new Set(validHops.map(h => h.recipientId))
  const allCountries = [...new Set(validHops.map(h => h.countryCode).filter((c): c is string => c !== null))]

  await db.dailyStats.upsert({
    where: { userId_chainId: { userId: senderId, chainId } },
    create: {
      userId: senderId,
      chainId,
      sentPeopleCount: allRecipientIds.size,
      sentCountries: allCountries,
      carriedPeopleCount: 0,
      carriedCountries: [],
      expiresAt,
    },
    update: {
      sentPeopleCount: allRecipientIds.size,
      sentCountries: allCountries,
      computedAt: new Date(),
    },
  })

  // Carrier stats: for every user who PASSED the sentence
  const passedHops = validHops.filter(h => h.status === 'PASSED')
  for (const hop of passedHops) {
    if (hop.recipientId === senderId) continue // sender forwarding = already counted in sent

    const descendants = getDescendants(hop.id, childrenMap)
    const carriedPeople = new Set(descendants.map(d => d.recipientId))
    const carriedCountries = [...new Set(descendants.map(d => d.countryCode).filter((c): c is string => c !== null))]

    await db.dailyStats.upsert({
      where: { userId_chainId: { userId: hop.recipientId, chainId } },
      create: {
        userId: hop.recipientId,
        chainId,
        sentPeopleCount: 0,
        sentCountries: [],
        carriedPeopleCount: carriedPeople.size,
        carriedCountries,
        expiresAt,
      },
      update: {
        carriedPeopleCount: carriedPeople.size,
        carriedCountries,
        computedAt: new Date(),
      },
    })
  }
}

/**
 * Aggregates all DailyStats rows for a user across all chains.
 */
export async function aggregateUserStats(userId: string): Promise<{
  totalSentPeople: number
  totalSentCountries: string[]
  totalCarriedPeople: number
  totalCarriedCountries: string[]
}> {
  const rows = await db.dailyStats.findMany({
    where: { userId, expiresAt: { gte: new Date() } },
  })

  const sentCountriesSet = new Set<string>()
  const carriedCountriesSet = new Set<string>()
  let totalSentPeople = 0
  let totalCarriedPeople = 0

  for (const row of rows) {
    totalSentPeople += row.sentPeopleCount
    totalCarriedPeople += row.carriedPeopleCount
    row.sentCountries.forEach(c => sentCountriesSet.add(c))
    row.carriedCountries.forEach(c => carriedCountriesSet.add(c))
  }

  return {
    totalSentPeople,
    totalSentCountries: [...sentCountriesSet],
    totalCarriedPeople,
    totalCarriedCountries: [...carriedCountriesSet],
  }
}
