# Deliverable 3 — Matching, Propagation & Algorithms

## 1. Matching Algorithm

### Active User Pool

```typescript
// Redis sorted set: "active_users" → score = lastActiveAt (Unix timestamp)
// Maintained by: ZADD active_users <timestamp> <hashedDeviceId> on every API request
// Pruned by: ZREMRANGEBYSCORE active_users 0 (now - 30min) every minute

async function getActivePool(excludeIds: string[], preferNewCountries: string[]): Promise<User[]> {
  const cutoff = Date.now() - 30 * 60 * 1000  // active in last 30 min
  const candidates = await redis.zrangebyscore('active_users', cutoff, '+inf')

  // Filter out excluded users (sender + already-in-chain users)
  const eligible = candidates.filter(id => !excludeIds.includes(id))

  // Fetch their country codes from DB (bulk query, cached 5min in Redis)
  const users = await fetchUsersByHashedIds(eligible)

  // Score each candidate
  return users.map(u => ({
    ...u,
    score: scoreCandidate(u, preferNewCountries)
  })).sort((a, b) => b.score - a.score)
}

function scoreCandidate(user: User, preferNewCountries: string[]): number {
  // Base score: random noise (ensures no deterministic targeting)
  let score = Math.random() * 100

  // Bonus: user is in a country not yet visited by this chain
  if (preferNewCountries.includes(user.countryCode)) {
    score -= 30  // penalise (we want NEW countries)
  } else {
    score += 40  // bonus for new country
  }

  // Bonus: user has been active in last 5 min (likely to act quickly → reduces chain death)
  const veryRecent = Date.now() - 5 * 60 * 1000
  if (user.lastActiveAt > veryRecent) score += 20

  return score
}
```

**Default assumptions:**
- Active = last API request within 30 minutes
- Very active = within 5 minutes (preferred to reduce chain death)
- Country diversity is gently preferred but not enforced (pure random with weighted score)
- Sender is always excluded from their own chain recipients

---

## 2. Propagation State Machine

```
┌─────────────┐
│   CREATED   │ ← sentence + chain created
└──────┬──────┘
       │ match recipients
       ▼
┌─────────────┐
│   PENDING   │ ← hop delivered to recipient(s)
└──────┬──────┘
       │
    ┌──┴───────────────────────┐
    │          │               │
    ▼          ▼               ▼
┌────────┐ ┌──────┐  ┌─────────────┐
│ PASSED │ │RESTED│  │ TIMED_OUT   │
└───┬────┘ └──────┘  └─────────────┘
    │         │              │
    │      chain_end      chain_end
    │      (branch)       (if all leaves dead)
    ▼
Fan out to next level
(recurse into PENDING)
```

### Pseudocode — Pulse Mode Fan-out

```typescript
async function fanOut(chainId: string, parentHopId: string | null, depth: number) {
  const chain = await db.chain.findUnique({ where: { id: chainId }, include: { sentence: true } })
  if (!chain || chain.status !== 'ACTIVE') return
  if (depth > 8) {
    // Hard cap: max 8 levels. At branch factor 3: 3^8 = 6561 potential recipients.
    // This prevents runaway chains.
    await endChain(chainId, 'ENDED_NATURAL')
    return
  }

  // Get countries already reached (to prefer new ones)
  const visitedCountries = await getChainCountries(chainId)

  // Excluded: sender + all users already in this chain
  const usersInChain = await db.hop.findMany({
    where: { chainId }, select: { recipientId: true }
  })
  const excludeIds = [chain.sentence.senderId, ...usersInChain.map(h => h.recipientId)]

  const pool = await getActivePool(excludeIds, visitedCountries)
  const n = Math.min(chain.branchFactor, pool.length)  // default 3, may be less if pool small
  const chosen = pool.slice(0, n)

  const expiresAt = new Date(Date.now() + chain.actionWindowSec * 1000)

  // Create hops
  const hops = await db.hop.createMany({
    data: chosen.map(user => ({
      chainId,
      recipientId: user.id,
      parentHopId,
      depth,
      countryCode: user.countryCode,
      status: 'PENDING',
      expiresAt
    }))
  })

  // Emit map events
  for (const user of chosen) {
    const parent = parentHopId ? await db.hop.findUnique({ where: { id: parentHopId } }) : null
    await publishMapEvent({
      fromCountry: parent?.countryCode ?? chain.sentence.sender.countryCode,
      toCountry: user.countryCode,
      chainMode: 'PULSE'
    })
  }

  // Schedule timeout jobs
  for (const hop of hops) {
    await timeoutQueue.add(
      'hop_timeout',
      { hopId: hop.id, chainId },
      { delay: chain.actionWindowSec * 1000, jobId: `timeout_${hop.id}` }
    )
  }

  // Send push notifications
  await sendPushToUsers(chosen, 'You have a sentence waiting.')

  // Update stats
  await recomputeStats(chainId)
}
```

### Pseudocode — Chain Mode (1:1)

```typescript
async function fanOutChain(chainId: string, parentHopId: string | null, depth: number) {
  // Identical to Pulse but branchFactor = 1, actionWindowSec = 1800 (30 min)
  // Chain ends if the single recipient times out or rests
  await fanOut(chainId, parentHopId, depth)  // fanOut already handles branchFactor from DB
}
```

---

## 3. Timeout Scheduler

### Strategy: BullMQ Delayed Jobs

```typescript
// When hop is created, enqueue a delayed job:
await timeoutQueue.add(
  'hop_timeout',
  { hopId, chainId },
  {
    delay: actionWindowSec * 1000,
    jobId: `timeout_${hopId}`,   // idempotent: won't duplicate
    removeOnComplete: true,
    removeOnFail: false
  }
)

// Worker:
timeoutQueue.process('hop_timeout', async (job) => {
  const { hopId, chainId } = job.data
  const hop = await db.hop.findUnique({ where: { id: hopId } })

  if (!hop || hop.status !== 'PENDING') {
    return  // already acted — job is stale, discard
  }

  // Mark timed out
  await db.hop.update({ where: { id: hopId }, data: { status: 'TIMED_OUT', actedAt: new Date() } })
  await logEvent('timeout', chainId, hopId, hop.recipientId)

  // Check if chain is fully dead (no PENDING or PASSED-but-not-fanned-out hops remain)
  await checkChainAlive(chainId)
})

async function checkChainAlive(chainId: string) {
  const activeHops = await db.hop.count({
    where: { chainId, status: { in: ['PENDING'] } }
  })
  if (activeHops === 0) {
    await endChain(chainId, 'ENDED_TIMEOUT')
  }
}
```

### Cron Jobs (pg_cron + BullMQ repeatable)

```typescript
// 1. Timeout safety net — catches any missed BullMQ jobs (e.g., worker restart)
// Runs every 2 minutes
safetyNetQueue.add('timeout_sweep', {}, { repeat: { every: 2 * 60 * 1000 } })

// Worker:
async function timeoutSweep() {
  const expired = await db.hop.findMany({
    where: { status: 'PENDING', expiresAt: { lt: new Date() } },
    take: 500  // batch limit
  })
  for (const hop of expired) {
    await processTimeout(hop)
  }
}

// 2. Daily wrap generation — runs at 01:00 UTC
dailyWrapQueue.add('generate_daily_wraps', {}, { repeat: { cron: '0 1 * * *' } })

// Worker:
async function generateDailyWraps() {
  // Find all users who touched a chain in the last 24h
  const activeUsers = await db.user.findMany({
    where: { lastActiveAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } }
  })
  for (const user of activeUsers) {
    // Aggregate DailyStats rows for this user
    const stats = await aggregateUserStats(user.id)
    if (stats.totalPeople > 0) {
      // Mark daily wrap as ready (will be served on next app open)
      await redis.set(`daily_wrap:${user.id}`, JSON.stringify(stats), 'EX', 86400)
    }
  }
}

// 3. Sentence text purge (48h post-expiry)
// Runs daily via pg_cron SQL
// UPDATE sentences SET text = '[removed]' WHERE expires_at < NOW() - INTERVAL '48 hours';

// 4. 24-hour chain natural end
// Runs every 5 minutes
async function expireOldChains() {
  const expired = await db.chain.findMany({
    where: {
      status: 'ACTIVE',
      sentence: { expiresAt: { lt: new Date() } }
    }
  })
  for (const chain of expired) {
    await endChain(chain.id, 'ENDED_NATURAL')
    await generateShareCard(chain.id)
  }
}
```

---

## 4. Rest (2-Step Confirmation) Flow

```typescript
// Step 1: User taps "let it rest"
async function initiateRest(hopId: string, userId: string): Promise<{ token: string }> {
  const hop = await db.hop.findUnique({ where: { id: hopId } })
  assertHopBelongsToUser(hop, userId)
  assertHopPending(hop)

  const token = crypto.randomBytes(16).toString('hex')
  // Token stored in Redis, expires in 30 seconds
  await redis.set(`rest_token:${hopId}`, token, 'EX', 30)

  return { token }
}

// Step 2: User confirms rest
async function confirmRest(hopId: string, userId: string, token: string): Promise<void> {
  const stored = await redis.get(`rest_token:${hopId}`)
  if (!stored || stored !== token) throw new Error('INVALID_TOKEN')

  await redis.del(`rest_token:${hopId}`)  // one-time use
  await db.hop.update({ where: { id: hopId }, data: { status: 'RESTED', actedAt: new Date() } })

  // Cancel timeout job for this hop (no longer needed)
  await timeoutQueue.remove(`timeout_${hopId}`)

  await logEvent('rest_confirm', hop.chainId, hopId, userId)
  await checkChainAlive(hop.chainId)  // may end chain
  await recomputeStats(hop.chainId)
}
```

---

## 5. Sent vs Carried Stats

### Definitions

**Sent:** You are the original author. Counts all hops in your chain (all levels).
```
Sent people = COUNT(DISTINCT recipientId) across all hops in chain
Sent countries = DISTINCT(countryCode) across all hops in chain
```

**Carried:** You forwarded someone else's sentence. Counts only your direct forward and its downstream tree.
```
// Find this user's hop in the chain (their received + forwarded hop)
// Traverse all descendants of that hop
Carried people = COUNT(DISTINCT recipientId) in descendant hops
Carried countries = DISTINCT(countryCode) in descendant hops
```

**Default choice rationale:** Carried counts the FULL downstream subtree from your forward, not just the next level. This maximises the emotional impact ("you carried this to 47 people") and is the most motivating design choice. It is also technically honest: your forward did cause all those downstream hops.

### Algorithm

```typescript
async function recomputeStats(chainId: string): Promise<void> {
  const chain = await db.chain.findUnique({
    where: { id: chainId },
    include: { sentence: { include: { sender: true } }, hops: true }
  })

  const allHops = chain.hops.filter(h => h.status !== 'TIMED_OUT')

  // Build adjacency for tree traversal
  const childrenMap = new Map<string | null, Hop[]>()
  for (const hop of allHops) {
    const key = hop.parentHopId ?? null
    childrenMap.set(key, [...(childrenMap.get(key) ?? []), hop])
  }

  function getDescendants(hopId: string): Hop[] {
    const children = childrenMap.get(hopId) ?? []
    return [...children, ...children.flatMap(c => getDescendants(c.id))]
  }

  // Sender stats (all hops in chain)
  const senderId = chain.sentence.senderId
  const senderStats = {
    sentPeopleCount: new Set(allHops.map(h => h.recipientId)).size,
    sentCountries: [...new Set(allHops.map(h => h.countryCode).filter(Boolean))]
  }
  await upsertDailyStats(senderId, chainId, senderStats, { carriedPeopleCount: 0, carriedCountries: [] })

  // Carrier stats (users who forwarded — status=PASSED)
  const forwarders = allHops.filter(h => h.status === 'PASSED')
  for (const hop of forwarders) {
    const descendants = getDescendants(hop.id)
    const carriedStats = {
      carriedPeopleCount: new Set(descendants.map(d => d.recipientId)).size,
      carriedCountries: [...new Set(descendants.map(d => d.countryCode).filter(Boolean))]
    }
    await upsertDailyStats(hop.recipientId, chainId, { sentPeopleCount: 0, sentCountries: [] }, carriedStats)
  }
}
```

---

## 6. Anti-Abuse Heuristics

### Content Filter (Layered)

```typescript
// Layer 1: Sync (fast block — runs in request handler, < 2ms)
function syncContentFilter(text: string): FilterResult {
  if (text.length > 100) return { blocked: true, reason: 'too_long' }

  // Blocked patterns: urls, phone numbers, emails (prevent doxxing/spam)
  const patterns = [
    /https?:\/\//i,
    /\b\d{10,}\b/,
    /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i,
    /\b(kys|kill yourself)\b/i  // hard-blocked phrases (expanded in production)
  ]
  for (const p of patterns) {
    if (p.test(text)) return { blocked: true, reason: 'policy_violation' }
  }

  // Bad-words library check (maintained blocklist)
  if (badWords.isProfane(text)) return { blocked: true, reason: 'profanity' }

  return { blocked: false }
}

// Layer 2: Async (Perspective API — fires after sentence created, within 5s)
// If Perspective returns TOXICITY > 0.85, marks sentence as flagged.
// Flagged sentences: existing hops complete, no new fan-out.
async function asyncContentFilter(sentenceId: string, text: string) {
  const score = await perspectiveApi.score(text)
  if (score.TOXICITY > 0.85) {
    await db.sentence.update({ where: { id: sentenceId }, data: { flagged: true } })
    // Gracefully end chain after current hop completes
    await softEndChain(sentenceId)
  }
}
```

### Rate Limits

```typescript
// Per device_id, per endpoint, enforced via Redis sliding window
const rateLimits = {
  'POST /sentences':          { max: 1,   window: '24h' },   // One active chain at a time
  'POST /hops/:id/pass':      { max: 50,  window: '1h'  },   // Anti-spam pass flooding
  'POST /hops/:id/rest/*':    { max: 10,  window: '1h'  },
  'POST /hops/:id/report':    { max: 3,   window: '24h' },   // Limit report abuse
  'default':                  { max: 100, window: '1min' }
}
```

### Additional Heuristics

| Threat | Mitigation |
|---|---|
| Sybil (fake device IDs) | Each device_id can only have 1 active chain. Creating many IDs gives no benefit since the user sees no feed. |
| Chain harvesting (keep passing to inflate stats) | Stats are transparent but not competitive. No leaderboard. No reward for high numbers. |
| Coordinated abuse (same text from many devices) | Sentence text similarity hashing (SimHash). If >10 similar sentences in 1h → auto-flag and notify moderation. |
| Timeout farming (let all time out, retry) | No retry. Once chain ends, must wait until chain entry cleared. 24h cooldown baked into single-chain rule. |
| Report brigading | Reports are reviewed before action. Auto-hide only if 5+ reports in < 1h from diverse device hashes. |
