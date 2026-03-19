import { db } from '../db'
import { redis, redisPub, MAP_EVENTS_CHANNEL } from '../redis'
import { pickRecipients } from './matching'
import { recomputeStats } from './stats'
import { timeoutQueue } from '../jobs/queues'
import { config } from '../config'
import { ChainStatus } from '@prisma/client'

export interface MapHopEvent {
  fromCountry: string | null
  toCountry: string | null
  chainMode: string
  ts: number
}

/**
 * Publishes a country_hop event to Redis pub/sub for SSE delivery.
 */
async function publishMapEvent(event: MapHopEvent): Promise<void> {
  await redisPub.publish(MAP_EVENTS_CHANNEL, JSON.stringify(event))
  // Also store in a recent-events list for polling clients (capped at 500)
  await redis.lpush('map:recent_events', JSON.stringify({ ...event }))
  await redis.ltrim('map:recent_events', 0, 499)
}

/**
 * Sends push notifications to a list of users if they have push opted in.
 */
async function sendPushNotifications(recipientIds: string[], message: string): Promise<void> {
  const users = await db.user.findMany({
    where: { id: { in: recipientIds }, pushOptIn: true, pushToken: { not: null } },
    select: { pushToken: true },
  })

  if (users.length === 0) return

  // Expo Push Notification Service
  const messages = users.map(u => ({
    to: u.pushToken!,
    title: 'connected.',
    body: message,
    sound: 'default',
  }))

  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(messages),
    })
  } catch (err) {
    console.error('[Push] Failed to send notifications:', err)
  }
}

/**
 * Core fan-out: creates next-level hops, schedules timeouts, emits map events.
 */
export async function fanOut(
  chainId: string,
  parentHopId: string | null,
  parentCountryCode: string | null,
  depth: number
): Promise<void> {
  const chain = await db.chain.findUnique({
    where: { id: chainId },
    include: { sentence: true },
  })

  if (!chain || chain.status !== 'ACTIVE') return

  // Hard depth cap to prevent runaway chains
  const maxDepth = chain.mode === 'PULSE'
    ? config.chain.pulse.maxDepth
    : config.chain.chain.maxDepth

  if (depth > maxDepth) {
    await endChain(chainId, 'ENDED_NATURAL')
    return
  }

  if (chain.sentence.flagged) {
    // Content was flagged async — stop fan-out
    return
  }

  // Collect all users already in this chain to exclude
  const existingHops = await db.hop.findMany({
    where: { chainId },
    select: { recipientId: true },
  })
  const excludeIds = [chain.sentence.senderId, ...existingHops.map(h => h.recipientId)]

  const candidates = await pickRecipients(chainId, excludeIds, chain.branchFactor)

  if (candidates.length === 0) {
    // No recipients available
    if (parentHopId === null) {
      // Root fan-out with no recipients → end chain
      await endChain(chainId, 'ENDED_TIMEOUT')
    }
    return
  }

  const expiresAt = new Date(Date.now() + chain.actionWindowSec * 1000)

  // Batch create hops
  const created = await Promise.all(
    candidates.map(candidate =>
      db.hop.create({
        data: {
          chainId,
          recipientId: candidate.id,
          parentHopId,
          depth,
          countryCode: candidate.countryCode,
          status: 'PENDING',
          expiresAt,
        },
      })
    )
  )

  // Emit map events and schedule timeouts
  for (const [i, hop] of created.entries()) {
    // Map event
    await publishMapEvent({
      fromCountry: parentCountryCode,
      toCountry: candidates[i].countryCode,
      chainMode: chain.mode,
      ts: Date.now(),
    })

    // Timeout job
    await timeoutQueue.add(
      'hop_timeout',
      { hopId: hop.id, chainId },
      {
        delay: chain.actionWindowSec * 1000,
        jobId: `timeout_${hop.id}`,
        removeOnComplete: true,
        removeOnFail: { count: 3 },
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
      }
    )
  }

  // Send push notifications
  const recipientIds = created.map(h => h.recipientId)
  await sendPushNotifications(recipientIds, 'A sentence is waiting for you.')

  await db.event.create({
    data: {
      type: 'receive',
      chainId,
      payload: { depth, recipientCount: created.length },
    },
  })

  await recomputeStats(chainId)
}

/**
 * Called when a hop is PASSED. Triggers next-level fan-out.
 */
export async function onPass(hopId: string): Promise<void> {
  const hop = await db.hop.findUnique({
    where: { id: hopId },
    include: { chain: true },
  })

  if (!hop) return

  await fanOut(hop.chainId, hopId, hop.countryCode, hop.depth + 1)
}

/**
 * Checks if any PENDING hops remain in the chain. Ends it if not.
 */
export async function checkChainAlive(chainId: string): Promise<void> {
  const pendingCount = await db.hop.count({
    where: { chainId, status: 'PENDING' },
  })

  if (pendingCount === 0) {
    const chain = await db.chain.findUnique({ where: { id: chainId } })
    if (chain?.status === 'ACTIVE') {
      await endChain(chainId, 'ENDED_TIMEOUT')
    }
  }
}

/**
 * Ends a chain with the given status. Triggers share card generation.
 */
export async function endChain(chainId: string, status: ChainStatus): Promise<void> {
  await db.chain.update({
    where: { id: chainId },
    data: { status, endedAt: new Date() },
  })

  await db.event.create({
    data: { type: 'chain_end', chainId, payload: { status } },
  })

  // Trigger share card generation asynchronously
  const { shareCardQueue } = await import('../jobs/queues')
  await shareCardQueue.add('generate_card', { chainId }, {
    delay: 2000, // small delay to allow final stats to settle
    jobId: `share_card_${chainId}`,
    removeOnComplete: true,
  })

  await recomputeStats(chainId)
}
