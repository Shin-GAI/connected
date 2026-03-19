import { Worker } from 'bullmq'
import { db } from '../db'
import { redis } from '../redis'
import { config } from '../config'
import { checkChainAlive, endChain } from '../services/propagation'
import { recomputeStats, aggregateUserStats } from '../services/stats'
import { pruneActivePool } from '../services/matching'
import { generateShareCard } from '../services/shareCard'
import { DAILY_WRAP_PREFIX } from '../redis'

const redisConnection = {
  host: new URL(config.redisUrl).hostname,
  port: parseInt(new URL(config.redisUrl).port || '6379', 10),
  password: new URL(config.redisUrl).password || undefined,
}

/**
 * Hop timeout worker — fires when a hop's action window expires.
 */
export const timeoutWorker = new Worker(
  'hop-timeout',
  async (job) => {
    const { hopId, chainId } = job.data as { hopId: string; chainId: string }

    const hop = await db.hop.findUnique({ where: { id: hopId } })
    if (!hop || hop.status !== 'PENDING') {
      return // Already acted — discard stale job
    }

    await db.hop.update({
      where: { id: hopId },
      data: { status: 'TIMED_OUT', actedAt: new Date() },
    })

    await db.event.create({
      data: { type: 'timeout', chainId, hopId, userId: hop.recipientId },
    })

    await checkChainAlive(chainId)
    await recomputeStats(chainId)
  },
  {
    connection: redisConnection,
    concurrency: 20,
  }
)

/**
 * Share card generation worker.
 */
export const shareCardWorker = new Worker(
  'share-card',
  async (job) => {
    const { chainId } = job.data as { chainId: string }
    await generateShareCard(chainId)
  },
  {
    connection: redisConnection,
    concurrency: 5,
  }
)

/**
 * Maintenance worker — handles periodic jobs.
 */
export const maintenanceWorker = new Worker(
  'maintenance',
  async (job) => {
    switch (job.name) {
      case 'timeout_sweep':
        await timeoutSweep()
        break
      case 'daily_wrap':
        await generateDailyWraps()
        break
      case 'prune_active_pool':
        await pruneActivePool()
        break
      case 'expire_chains':
        await expireOldChains()
        break
    }
  },
  {
    connection: redisConnection,
    concurrency: 1, // maintenance jobs are sequential
  }
)

/**
 * Safety-net: catches any PENDING hops whose expiresAt has passed
 * but whose timeout job may have been missed (e.g., worker downtime).
 */
async function timeoutSweep(): Promise<void> {
  const expired = await db.hop.findMany({
    where: { status: 'PENDING', expiresAt: { lt: new Date() } },
    take: 500,
    select: { id: true, chainId: true, recipientId: true },
  })

  for (const hop of expired) {
    await db.hop.update({
      where: { id: hop.id },
      data: { status: 'TIMED_OUT', actedAt: new Date() },
    })
    await db.event.create({
      data: { type: 'timeout', chainId: hop.chainId, hopId: hop.id, userId: hop.recipientId },
    })
    await checkChainAlive(hop.chainId)
  }

  if (expired.length > 0) {
    console.log(`[TimeoutSweep] Processed ${expired.length} missed timeouts`)
  }
}

/**
 * Generates daily wrap data for all recently active users.
 */
async function generateDailyWraps(): Promise<void> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
  const activeUsers = await db.user.findMany({
    where: { lastActiveAt: { gte: since } },
    select: { id: true },
    take: 10000,
  })

  for (const user of activeUsers) {
    const stats = await aggregateUserStats(user.id)
    if (stats.totalSentPeople > 0 || stats.totalCarriedPeople > 0) {
      const variant = Math.ceil(Math.random() * 10)
      await redis.set(
        `${DAILY_WRAP_PREFIX}${user.id}`,
        JSON.stringify({ ...stats, variant }),
        'EX',
        86400 // 24 hours
      )
    }
  }

  console.log(`[DailyWrap] Generated wraps for ${activeUsers.length} users`)
}

/**
 * Ends chains whose sentence has passed the 24h TTL.
 */
async function expireOldChains(): Promise<void> {
  const now = new Date()
  const expiredChains = await db.chain.findMany({
    where: {
      status: 'ACTIVE',
      sentence: { expiresAt: { lt: now } },
    },
    select: { id: true },
    take: 100,
  })

  for (const chain of expiredChains) {
    await endChain(chain.id, 'ENDED_NATURAL')
  }

  if (expiredChains.length > 0) {
    console.log(`[ExpireChains] Ended ${expiredChains.length} chains`)
  }
}

// Error handling for all workers
for (const worker of [timeoutWorker, shareCardWorker, maintenanceWorker]) {
  worker.on('failed', (job, err) => {
    console.error(`[Worker:${worker.name}] Job ${job?.id} failed:`, err.message)
  })
}
