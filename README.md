# connected.

> Send one sentence into the world. Watch it travel.

An anonymous, ephemeral sentence-passing app. No profiles, no feeds, no follows. Just one sentence, 24 hours, and a world map that pulses as it reaches new countries.

---

## What It Is

You throw **one sentence** (max 100 characters). It travels anonymously between strangers for 24 hours, visualised at country level on a world map.

**Two modes:**
- **Pulse** — branches to 3 people at once (1→3→9…). 10-minute action window.
- **Chain** — one person at a time. 30-minute window. Chain dies if no action.

**Two actions:**
- **Swipe right** — pass it on
- **Swipe down** — let it rest (2-step confirmation)

**Your impact:**
- **Sent** — people + countries your own sentence reached
- **Carried** — people + countries reached by sentences you forwarded

---

## Repository Structure

```
connected/
├── docs/                          # All design deliverables
│   ├── 01-architecture.md         # System architecture + stack choices
│   ├── 02-data-model.md           # Prisma schema + REST API contract
│   ├── 03-algorithms.md           # Matching, propagation, anti-abuse
│   ├── 04-ui-spec.md              # All screens + interaction details
│   ├── 05-microcopy.md            # Full copy deck (40 pass lines, 10 wrap variants…)
│   ├── 06-roadmap.md              # MVP scope + staged roadmap
│   └── 07-edge-cases.md           # Edge cases + test plan
│
├── backend/                       # Node.js + Fastify API
│   ├── prisma/schema.prisma       # Database schema
│   ├── src/
│   │   ├── server.ts              # Fastify entrypoint
│   │   ├── config.ts              # All configuration
│   │   ├── routes/                # users, sentences, hops, map, chains
│   │   ├── services/              # contentFilter, matching, propagation, stats, shareCard
│   │   ├── jobs/                  # BullMQ queues + workers (timeout, shareCard, maintenance)
│   │   └── middleware/            # deviceAuth (X-Device-Id header)
│   └── .env.example
│
├── mobile/                        # React Native (Expo)
│   ├── App.tsx                    # Navigation root
│   ├── src/
│   │   ├── screens/               # Home, Throw, Watch, Receive, RestConfirm, EndChain, Settings
│   │   ├── components/            # WorldMap, SwipeableCard, MicroCopyFlash, StatBlock, CountryPill…
│   │   ├── services/api.ts        # All API calls
│   │   ├── store/appStore.ts      # Zustand global state
│   │   └── constants/             # colors.ts, microcopy.ts
│   └── .env.example
│
├── Dockerfile.backend
└── fly.toml                       # Fly.io deployment
```

---

## Quick Start

### Backend

```bash
cd backend
cp .env.example .env
# Edit .env with your DATABASE_URL and REDIS_URL

npm install
npx prisma migrate dev
npm run dev
```

### Mobile

```bash
cd mobile
cp .env.example .env
# Set EXPO_PUBLIC_API_URL to your backend URL

npm install
npx expo start
```

---

## Key Design Decisions

| Decision | Choice | Why |
|---|---|---|
| Identity | Device UUID (hashed SHA-256) | No login, no friction, no PII |
| Location | IP → country code only | Privacy. No GPS ever. |
| Map updates | 10s polling (SSE ready) | Simple at MVP scale |
| Timeouts | BullMQ delayed jobs + cron safety-net | Reliable at scale, not lossy |
| Content filter | Sync bad-words + async Perspective API | Fast block + ML catch |
| Stats | Sent (full chain) + Carried (downstream subtree) | Maximises emotional impact honestly |
| Share card | Server-side PNG (node-canvas) | No client-side complexity |
| Retention | Sentence text purged after 48h | Privacy by design |

---

## Stack

**Backend:** Node.js 20 + Fastify 4 + Prisma 5 + PostgreSQL + Redis (Upstash) + BullMQ

**Mobile:** React Native + Expo 51 + Zustand + react-native-reanimated + react-native-maps

**Infra:** Fly.io (API) + Cloudflare R2 (share cards) + Expo Push (notifications)

---

## Privacy

- No exact IP stored. No GPS. No PII.
- Device IDs are SHA-256 hashed before storage.
- Sentence text hard-deleted 48h after chain expiry.
- Hop data purged 72h after chain ends.
- Push tokens purged after 90 days of inactivity.

See `docs/01-architecture.md` for the full privacy table.
