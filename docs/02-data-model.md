# Deliverable 2 — Data Model & API Contract

## 1. Prisma Schema

```prisma
// prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ─── ENUMS ────────────────────────────────────────────────────────────────────

enum ChainMode {
  PULSE   // branching 1→3→9
  CHAIN   // 1:1 survival
}

enum ChainStatus {
  ACTIVE
  ENDED_REST       // someone chose to let it rest
  ENDED_TIMEOUT    // all leaves timed out
  ENDED_NATURAL    // 24h TTL reached
}

enum HopStatus {
  PENDING    // delivered, waiting for action
  PASSED     // forwarded (user swiped right)
  RESTED     // user confirmed rest (2-step)
  TIMED_OUT  // action window expired
}

// ─── ENTITIES ─────────────────────────────────────────────────────────────────

model User {
  // device_id is a SHA-256 hash of the raw UUID4 stored on device.
  // Never the raw UUID. Treated as a pseudonymous opaque identifier.
  id              String   @id @default(cuid())
  deviceIdHash    String   @unique  // SHA-256(device_uuid)
  countryCode     String?  // ISO-3166-1 alpha-2 e.g. "DE". Derived from IP at first request.
  pushToken       String?  // Expo push token; null if user has not opted in
  pushOptIn       Boolean  @default(false)
  lastActiveAt    DateTime @default(now())
  dailyWrapShown  DateTime? // last time daily wrap was served to this user
  createdAt       DateTime @default(now())

  sentSentences   Sentence[]   @relation("SentenceSender")
  hopsReceived    Hop[]        @relation("HopRecipient")
  reports         Report[]

  @@index([lastActiveAt])
  @@index([countryCode])
}

model Sentence {
  id          String   @id @default(cuid())
  text        String   @db.VarChar(100)  // max 100 chars, enforced at API level too
  senderId    String                      // FK → User.id
  sender      User     @relation("SentenceSender", fields: [senderId], references: [id])
  createdAt   DateTime @default(now())
  expiresAt   DateTime                   // createdAt + 24h

  chains      Chain[]

  @@index([senderId])
  @@index([expiresAt])
}

model Chain {
  id           String      @id @default(cuid())
  sentenceId   String
  sentence     Sentence    @relation(fields: [sentenceId], references: [id])
  mode         ChainMode
  status       ChainStatus @default(ACTIVE)
  branchFactor Int         @default(3)    // Pulse only; always 1 for Chain mode
  actionWindowSec Int      @default(600)  // 10min Pulse / 1800 = 30min Chain
  createdAt    DateTime    @default(now())
  endedAt      DateTime?

  hops         Hop[]
  dailyStats   DailyStats[]

  @@index([sentenceId])
  @@index([status, createdAt])
}

model Hop {
  id            String    @id @default(cuid())
  chainId       String
  chain         Chain     @relation(fields: [chainId], references: [id])
  recipientId   String
  recipient     User      @relation("HopRecipient", fields: [recipientId], references: [id])
  parentHopId   String?   // null for root hops (first delivery from sender)
  parentHop     Hop?      @relation("HopTree", fields: [parentHopId], references: [id])
  children      Hop[]     @relation("HopTree")

  depth         Int       @default(0)     // 0 = first hop from sender
  countryCode   String?                   // recipient's country at time of delivery
  status        HopStatus @default(PENDING)
  createdAt     DateTime  @default(now())
  expiresAt     DateTime                  // now + actionWindowSec
  actedAt       DateTime?                 // when user swiped or confirmed rest

  @@index([chainId, status])
  @@index([recipientId, status])
  @@index([expiresAt, status])           // used by timeout cron
  @@index([parentHopId])
}

// Pre-aggregated stats, rebuilt on each pass/rest/timeout event.
// One row per (user, chain). Kept 7 days.
model DailyStats {
  id               String   @id @default(cuid())
  userId           String
  chainId          String
  chain            Chain    @relation(fields: [chainId], references: [id])

  // "Sent" = this user is the original sender
  sentPeopleCount  Int      @default(0)
  sentCountries    String[] // ISO codes, deduped

  // "Carried" = this user forwarded a sentence they received
  carriedPeopleCount Int    @default(0)
  carriedCountries   String[]

  computedAt       DateTime @default(now())
  expiresAt        DateTime // computedAt + 7d

  @@unique([userId, chainId])
  @@index([userId])
  @@index([expiresAt])
}

model Report {
  id          String   @id @default(cuid())
  hopId       String
  reporterId  String
  reporter    User     @relation(fields: [reporterId], references: [id])
  reason      String   @db.VarChar(200)
  createdAt   DateTime @default(now())
  resolvedAt  DateTime?

  @@index([hopId])
  @@index([createdAt])
}
```

### Retention Policy

| Table | Auto-purge trigger | Mechanism |
|---|---|---|
| `Sentence.text` | `expiresAt + 48h` | pg_cron daily job: `UPDATE sentences SET text = '[removed]' WHERE expires_at < now() - interval '48h'` |
| `Hop` rows | 72h after chain ends | pg_cron: `DELETE FROM hops WHERE chain.ended_at < now() - interval '72h'` |
| `Chain` rows | 72h after end | pg_cron cascade |
| `DailyStats` | `expiresAt` field | pg_cron: delete where `expires_at < now()` |
| `Report` | 30 days | pg_cron: delete resolved reports older than 30d |
| `User.pushToken` | 90 days inactivity | pg_cron: null out if `last_active_at < now() - interval '90d'` |

---

## 2. REST API Contract

**Base URL:** `https://api.connected.app/v1`

**Auth:** Every request carries `X-Device-Id: <sha256-hash>` header. Server resolves/creates User row. No JWT needed at MVP.

**Rate limits:** 100 req/min per device_id (Redis sliding window).

---

### Users

#### `POST /users/register`
Called once on first app open.
```json
// Request
{
  "deviceIdHash": "a3f2...c1d9"   // SHA-256(device_uuid) — computed on device
}

// Response 201
{
  "userId": "clx1abc...",
  "countryCode": "DE",
  "isNew": true
}
```

#### `GET /users/me`
```json
// Response 200
{
  "userId": "clx1abc...",
  "countryCode": "DE",
  "pushOptIn": false,
  "hasPendingHop": true,          // true if there's a PENDING hop for this user
  "hasActiveChain": false,        // true if user has an ACTIVE sentence chain
  "dailyWrapReady": true          // true if daily wrap not yet shown today
}
```

#### `PATCH /users/me/settings`
```json
// Request
{ "pushOptIn": true, "pushToken": "ExponentPushToken[xxx]" }

// Response 200
{ "pushOptIn": true }
```

#### `GET /users/me/daily-wrap`
Returns once per day (server tracks `dailyWrapShown`). Subsequent calls return 204.
```json
// Response 200
{
  "totalSentPeople": 47,
  "totalSentCountries": ["DE","FR","JP","BR","US"],
  "totalCarriedPeople": 103,
  "totalCarriedCountries": ["IN","KR","AU","MX","NG","ZA"],
  "variant": 3   // 1–10, used by client to pick microcopy template
}
// Response 204 — already shown today
```

---

### Sentences

#### `POST /sentences`
Throws a new sentence. Fails if user already has `hasActiveChain = true`.

```json
// Request
{
  "text": "Someone out there is also watching the same moon.",
  "mode": "PULSE"    // "PULSE" | "CHAIN"
}

// Response 201
{
  "sentenceId": "clx2...",
  "chainId": "clx3...",
  "mode": "PULSE",
  "expiresAt": "2026-03-20T14:32:00Z",
  "initialRecipientCount": 3
}

// Error 409 — user already has active chain
{ "error": "ACTIVE_CHAIN_EXISTS", "chainId": "clx3..." }

// Error 400 — content filter blocked
{ "error": "CONTENT_FILTERED", "hint": "Please rephrase." }
```

#### `GET /sentences/:id/watch`
Live status of sender's own sentence journey.
```json
// Response 200
{
  "sentenceId": "clx2...",
  "chainId": "clx3...",
  "mode": "PULSE",
  "status": "ACTIVE",
  "expiresAt": "2026-03-20T14:32:00Z",
  "stats": {
    "peopleReached": 12,
    "countriesReached": ["DE","JP","BR","US","IN"],
    "currentDepth": 2,
    "liveHopCount": 3    // hops currently PENDING (in-flight)
  },
  "pathCountries": ["DE","FR","JP","BR","US","IN","NG"]  // ordered by hop time
}
```

---

### Hops (Receive / Act)

#### `GET /hops/pending`
Returns the user's current pending hop (if any).
```json
// Response 200
{
  "hopId": "clx4...",
  "sentenceText": "Someone out there is also watching the same moon.",
  "chainMode": "PULSE",
  "expiresAt": "2026-03-20T14:42:00Z",
  "timeRemainingMs": 573000,
  "pathCountries": ["DE","FR"],   // countries already visited, for map animation
  "depth": 2
}
// Response 204 — no pending hop
```

#### `POST /hops/:id/pass`
Swipe right. Idempotent (returns 200 if already passed).
```json
// Response 200
{
  "success": true,
  "microcopyVariant": 17,   // 1–40, client picks from pool
  "nextHopCount": 3         // how many new recipients just got it (Pulse) or 1 (Chain)
}
// Error 410 — hop expired or already acted
{ "error": "HOP_EXPIRED" }
```

#### `POST /hops/:id/rest/initiate`
Step 1 of 2-step rest confirmation.
```json
// Response 200
{ "token": "rst_abc123", "expiresIn": 30 }  // token valid 30s only
```

#### `POST /hops/:id/rest/confirm`
Step 2. Requires token from step 1.
```json
// Request
{ "token": "rst_abc123" }

// Response 200
{ "success": true, "message": "The sentence rests here. Thank you for carrying it." }

// Error 400 — token invalid or expired
{ "error": "INVALID_TOKEN" }
```

#### `POST /hops/:id/report`
```json
// Request
{ "reason": "harmful_content" }  // enum: harmful_content | spam | other

// Response 201
{ "reportId": "clx5..." }
```

---

### Map Events (SSE)

#### `GET /map/stream`
Server-Sent Events stream. Client connects once; reconnects with `Last-Event-ID`.

```
Content-Type: text/event-stream

// Country hop event (fires on every PASSED hop)
id: 1234
event: country_hop
data: {"fromCountry":"DE","toCountry":"JP","chainMode":"PULSE","ts":1710853200000}

// Chain end event
id: 1235
event: chain_end
data: {"chainId":"clx3...","totalCountries":5,"mode":"PULSE"}

// Heartbeat every 30s
: ping
```

#### `GET /map/recent` (polling alternative)
For clients that prefer polling over SSE.
```json
// Response 200
{
  "hops": [
    { "fromCountry": "DE", "toCountry": "JP", "ts": 1710853200000 },
    { "fromCountry": "JP", "toCountry": "BR", "ts": 1710853260000 }
  ],
  "since": 1710853200000   // pass as ?since= on next poll
}
```

---

### Share Cards

#### `GET /chains/:id/share-card`
Generated server-side after chain end. Returns pre-signed URL valid 7 days.
```json
// Response 200
{
  "imageUrl": "https://cdn.connected.app/cards/clx3_abc.png",
  "stats": {
    "sentPeople": 47,
    "sentCountries": 5,
    "carriedPeople": 0,
    "carriedCountries": 0
  },
  "variant": 4   // 1–10 share card copy template
}
// Response 425 — chain still active
{ "error": "CHAIN_STILL_ACTIVE" }
```

---

## 3. Event Log (Internal)

All significant state transitions are written to an append-only `events` table (not exposed via API). Used for debugging, analytics, and stat recomputation.

```sql
CREATE TABLE events (
  id          BIGSERIAL PRIMARY KEY,
  type        TEXT NOT NULL,      -- throw|receive|pass|rest_init|rest_confirm|timeout|chain_end|daily_wrap_shown
  chain_id    TEXT,
  hop_id      TEXT,
  user_id     TEXT,
  country     TEXT,
  payload     JSONB,
  created_at  TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX events_chain_id_idx ON events(chain_id);
CREATE INDEX events_type_created_idx ON events(type, created_at);
-- Retention: delete events older than 30 days
```

---

## 4. Idempotency & Security

| Concern | Mechanism |
|---|---|
| Duplicate POST /hops/:id/pass | `status` field check + DB unique constraint on (hop_id, status=PASSED). Return 200 if already passed. |
| Replay of rest confirm | One-time token stored in Redis with 30s TTL. Deleted on first use. |
| Forged device_id | Device ID hash is not a secret — it's a pseudonymous identifier. Rate limiting prevents brute-force. |
| Content injection | Sentence text stored as-is; rendered as `<Text>` in React Native (no HTML rendering). |
| Chain hijacking | `hopId` is a cuid — unguessable. Recipient check on every hop action. |
| Spam sentence flood | One active chain per user enforced in DB. New chain blocked until current ends. |
| Over-reporting | Max 3 reports per user per day. |
| CORS | API only accepts requests from app bundle origin + wildcard for mobile (standard RN pattern). |
| TLS | All traffic HTTPS only. HSTS enforced. |
