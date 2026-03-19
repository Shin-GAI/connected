import { db } from '../db'
import { redis, ACTIVE_USERS_KEY } from '../redis'
import { config } from '../config'

export interface MatchCandidate {
  id: string
  countryCode: string | null
  lastActiveAt: Date
  score: number
}

/**
 * Scores a candidate user for selection as next hop recipient.
 * Higher score = more likely to be selected.
 * Exported for unit testing.
 */
export function scoreCandidate(
  user: { id: string; countryCode: string | null; lastActiveAt: Date },
  visitedCountries: string[]
): number {
  // Base: random noise so ordering is never deterministic
  let score = Math.random() * 100

  // Prefer users in countries not yet reached by this chain
  if (user.countryCode && !visitedCountries.includes(user.countryCode)) {
    score += 40
  }

  // Prefer very recently active users (likely to respond, reduces chain death)
  const veryActiveThreshold = Date.now() - config.veryActiveUserWindowMs
  if (user.lastActiveAt.getTime() > veryActiveThreshold) {
    score += 20
  }

  return score
}

/**
 * Returns the set of countries already touched by this chain.
 */
export async function getChainCountries(chainId: string): Promise<string[]> {
  const hops = await db.hop.findMany({
    where: { chainId },
    select: { countryCode: true },
  })
  return [...new Set(hops.map(h => h.countryCode).filter((c): c is string => c !== null))]
}

/**
 * Returns up to `limit` eligible recipients for the next hop.
 * Excludes `excludeIds` (sender + all users already in chain).
 * Prefers users from new countries.
 */
export async function pickRecipients(
  chainId: string,
  excludeIds: string[],
  limit: number
): Promise<MatchCandidate[]> {
  const visitedCountries = await getChainCountries(chainId)

  // Get active users from Redis sorted set (scored by lastActiveAt)
  const activeThreshold = (Date.now() - config.activeUserWindowMs) / 1000
  const activeHashes = await redis.zrangebyscore(
    ACTIVE_USERS_KEY,
    activeThreshold,
    '+inf',
    'LIMIT',
    0,
    500 // fetch top 500 candidates max
  )

  if (activeHashes.length === 0) return []

  // Resolve hashes to user rows
  const eligible = activeHashes.filter(h => !excludeIds.includes(h))
  if (eligible.length === 0) return []

  const users = await db.user.findMany({
    where: { deviceIdHash: { in: eligible } },
    select: { id: true, deviceIdHash: true, countryCode: true, lastActiveAt: true },
    take: 200,
  })

  // Score and sort
  const scored = users.map(u => ({
    ...u,
    score: scoreCandidate(u, visitedCountries),
  }))
  scored.sort((a, b) => b.score - a.score)

  return scored.slice(0, limit)
}

/**
 * Updates the active users sorted set for a given user.
 * Called on every API request.
 */
export async function touchActiveUser(deviceIdHash: string): Promise<void> {
  await redis.zadd(ACTIVE_USERS_KEY, Date.now() / 1000, deviceIdHash)
}

/**
 * Prunes users inactive for > 30 minutes from the active pool.
 * Called periodically by the maintenance worker.
 */
export async function pruneActivePool(): Promise<void> {
  const threshold = (Date.now() - config.activeUserWindowMs) / 1000
  await redis.zremrangebyscore(ACTIVE_USERS_KEY, 0, threshold)
}
