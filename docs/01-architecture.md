# Deliverable 1 — End-to-End Architecture

## 1. Architecture Diagram (Text)

```
┌─────────────────────────────────────────────────────────────────────┐
│                         CLIENT (Mobile)                              │
│  React Native (Expo)                                                 │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  │
│  │   Home   │ │  Throw   │ │  Watch   │ │ Receive  │ │  Wrap    │  │
│  │  (Map)   │ │ (Input)  │ │ (Status) │ │ (Swipe)  │ │(Daily)   │  │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘  │
│       └────────────┴────────────┴────────────┴────────────┘         │
│                          API Client + Local Store                    │
│                          (device_id in AsyncStorage)                 │
└───────────────────────────────┬─────────────────────────────────────┘
                                │ HTTPS REST + SSE
                                │
┌───────────────────────────────▼─────────────────────────────────────┐
│                         API GATEWAY (Fastify / Node.js)              │
│                         Rate limiting · Auth · Content filter        │
│                                                                      │
│  ┌─────────────┐  ┌──────────────┐  ┌───────────────────────────┐   │
│  │  /sentences │  │   /chains    │  │   /hops (pass/rest/event) │   │
│  └──────┬──────┘  └──────┬───────┘  └────────────┬──────────────┘   │
│         │                │                        │                  │
│  ┌──────▼────────────────▼────────────────────────▼──────────────┐  │
│  │                    Service Layer                               │  │
│  │  MatchingService  PropagationService  StatsService  CardGen    │  │
│  └──────┬────────────────┬───────────────────────────────────────┘  │
│         │                │                                           │
│  ┌──────▼──────┐  ┌───────▼──────┐  ┌──────────────────────────┐   │
│  │  PostgreSQL │  │   Redis      │  │  Job Queue (BullMQ)      │   │
│  │  (primary)  │  │  (sessions   │  │  • timeout_check (cron)  │   │
│  │             │  │   active     │  │  • daily_wrap (cron)     │   │
│  │  sentences  │  │   users set) │  │  • chain_end             │   │
│  │  chains     │  │              │  │  • share_card_gen        │   │
│  │  hops       │  │  SSE fanout  │  │                          │   │
│  │  daily_stats│  │              │  └──────────────────────────┘   │
│  │  reports    │  └──────────────┘                                  │
│  └─────────────┘                                                    │
│                                                                      │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │  SSE Hub (map_events stream)                                │    │
│  │  country_hop events → all connected clients (map pulses)   │    │
│  └─────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────┘
                                │
                         ┌──────▼───────┐
                         │  Cloudflare  │
                         │  R2 / CDN    │
                         │  Share cards │
                         │  (PNG/SVG)   │
                         └──────────────┘
```

### Data Flow — Sentence Throw (Happy Path)

```
User throws sentence
  → POST /sentences          (create sentence + chain, device_id header)
  → MatchingService picks N recipients from active pool (N=3 Pulse / N=1 Chain)
  → INSERT hops (status=pending, expires_at = now + window)
  → Enqueue timeout jobs in BullMQ (delay = window duration)
  → Recipients receive SSE or next-poll notification: "you have a sentence"
  → Recipient opens app → GET /hops/:id (sentence text, chain path countries)
  → Recipient swipes right → POST /hops/:id/pass
      → PropagationService fans out to next-level recipients
      → EMIT country_hop SSE event → map pulses globally
  → Recipient swipes down → POST /hops/:id/rest/initiate (step 1)
      → POST /hops/:id/rest/confirm (step 2) → chain_end on that branch
  → Timeout fires → hop marked timed_out → chain dies if leaf node
```

### Data Flow — Stats & Wrap

```
On pass/rest/timeout:
  → StatsService.recompute(chainId)
     → Traverse all hops in chain tree
     → Sent stats: hops that originate from the original sentence
     → Carried stats: hops that the *current* user forwarded
  → Daily cron (00:00 UTC per user TZ-bucket):
     → Aggregate stats across all chains user touched in past 24h
     → Set daily_wrap_pending = true in Redis
  → On next app open → GET /users/me/daily-wrap → served once, cleared
```

---

## 2. Stack Options

### Option A — Lean MVP (Recommended for launch)

| Layer | Technology | Rationale |
|---|---|---|
| Mobile | React Native + Expo SDK 51 | Single codebase, OTA updates, fast iteration |
| API | Node.js 20 + Fastify 4 | Low overhead, plugin ecosystem, TS-first |
| ORM | Prisma 5 | Type-safe, migration-friendly |
| DB | PostgreSQL 15 (Supabase or Railway) | JSONB for hop paths, pg_cron for retention |
| Cache / Queue | Upstash Redis (serverless Redis) | No Redis server to manage, BullMQ-compatible |
| Jobs | BullMQ 5 (timeout + daily wrap workers) | Reliable delayed jobs, visibility |
| Push | Expo Push Notification Service | Zero infra, wraps APNs/FCM |
| Map tiles | react-native-maps + GeoJSON country polygons (static) | No tile server needed at MVP |
| Share cards | Canvas API / node-canvas (server-side PNG generation) | Simple, no external deps |
| CDN | Cloudflare Pages (frontend web preview) + R2 (share cards) | Free tier generous |
| Content filter | Bad-words library + Perspective API (async) | Fast sync block + async ML |
| Hosting | Fly.io (API + workers on same machine for MVP) | Global edge, cheap, easy Docker |

**MVP cost estimate:** ~$30/month up to 10k MAU.

### Option B — Scalable Production

| Layer | Technology | Rationale |
|---|---|---|
| Mobile | Same (Expo) | |
| API | Same (Fastify) + horizontal scaling behind load balancer | |
| DB | Supabase (managed Postgres) + read replicas | |
| Cache | Redis Cluster (ElastiCache or Upstash Pro) | |
| Queue | BullMQ Pro + separate worker fleet | |
| Map realtime | Dedicated SSE service (or Ably/Pusher for 50k+ concurrent) | |
| Push | Firebase Cloud Messaging (direct) | Cheaper at scale |
| Content filter | Custom ML model (fine-tuned on community reports) | |
| CDN | Cloudflare R2 + CDN for share card images | |
| Hosting | AWS ECS / GKE with auto-scaling | |
| Analytics | PostHog (self-hosted) — privacy-first | |

---

## 3. Rationale

### Low Friction
- **Guest mode by default.** No login. `device_id` (UUID v4, generated locally) is the only identity. Stored in device AsyncStorage. Never transmitted in cleartext — always as a header.
- **Polling for map (MVP).** SSE for map events is included but optional. At MVP scale, 10-second polling with `ETag` caching is fine and reduces complexity. SSE is wired in for readiness.
- **Single region initially.** Fly.io auto-deploys in closest region; at scale, multi-region Postgres read replicas handle the map query load.

### Global Performance
- Country detection is IP-based on the server (no GPS). Uses `geoip-lite` library (MaxMind GeoLite2 bundled at deploy time — no API call). Result stored as ISO-3166-1 alpha-2 string only.
- GeoJSON country polygons are bundled in the mobile app (< 500 KB, simplified). Map renders entirely offline.
- SSE connection is stateless — any API instance can serve map events via Redis pub/sub fan-out.

---

## 4. Privacy Choices

| Data | Stored | Retention | Notes |
|---|---|---|---|
| Exact IP | **Never stored** | — | Used only to derive country, then discarded |
| GPS / location | **Never collected** | — | App never requests location permission |
| Country code | Stored (ISO-3166-1 alpha-2) | 72h after chain end | Coarse. Cannot identify person |
| Device ID | SHA-256 hashed before DB insert | 90 days | UUID v4, user-generated. Not linkable to real identity |
| Sentence text | Stored encrypted at rest | 48h after chain end, then hard-deleted | AES-256 via DB encryption |
| Push token | Stored if opted in | Until opt-out or 90 days | Expo push token only, no APNS/GCM token stored |
| Report content | Stored | 30 days (for moderation) | Auto-purged after review |
| Daily stats | Aggregated counts only | 7 days | No text, no countries after 48h |
| Share card | Country list + counts only | 7 days | Generated server-side, no personal data |

**What is explicitly NOT stored:**
- Message history or content beyond chain lifetime
- Who sent to whom (hop graph uses hashed device_ids, not raw)
- Any biometric, payment, or demographic data
- Timestamps precise enough to fingerprint a user's timezone
