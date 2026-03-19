# Deliverable 6 — MVP Scope & Staged Roadmap

## MVP Definition (6–8 weeks, 1–2 engineers)

### In Scope — MVP
| Feature | Priority | Notes |
|---|---|---|
| Guest mode (device_id, no login) | P0 | Core to "no friction" |
| Throw sentence (PULSE mode only) | P0 | Chain mode deferred to v1.1 |
| Receive + swipe right (Pass) | P0 | Core action |
| Swipe down + 2-step Rest confirmation | P0 | Safety requirement |
| Timeout handling (BullMQ) | P0 | Chain survival |
| Country-level map (static polygons) | P0 | Core visual |
| Sent stats (people + countries) | P0 | Meaning layer |
| Basic content filter (sync, bad-words) | P0 | Safety |
| End-of-chain summary | P0 | Closure |
| Share card generation (server-side PNG) | P1 | Virality |
| Daily wrap (once per day) | P1 | Retention |
| Carried stats | P1 | Meaning depth |
| Report a sentence | P1 | Moderation |
| SSE map events (live pulses) | P1 | Delight |
| Settings (push opt-in toggle) | P1 | Privacy |
| Push notifications (receive) | P1 | Retention |

### Deferred to v1.1
| Feature | Reason |
|---|---|
| CHAIN mode (1:1) | Validate core loop first |
| Perspective API (async content filter) | Add after launch learnings |
| Multiple languages | English-first validated first |
| Web version | Mobile validates core experience |
| Moderation dashboard | Manual review acceptable at low scale |
| Custom share card templates | Ship one warm template first |
| Animated map (country-by-country replay) | End-of-chain: static list first |

### Explicitly Out (never unless clear demand)
- User profiles
- Follower graph
- Feed / history
- Leaderboards
- Streaks / gamification
- Chat or reply
- Premium tiers (evaluate at 100k MAU)

---

## Staged Roadmap

### Stage 0 — Foundation (Weeks 1–2)
- [ ] Repo setup (monorepo: `/backend`, `/mobile`)
- [ ] Prisma schema + migrations
- [ ] Fastify server skeleton + health check
- [ ] User register endpoint (device_id hash)
- [ ] Redis setup (Upstash)
- [ ] BullMQ worker skeleton
- [ ] Expo app skeleton + navigation
- [ ] IP → country lookup (geoip-lite)
- [ ] Basic content filter (sync)

### Stage 1 — Core Loop (Weeks 3–4)
- [ ] POST /sentences (throw)
- [ ] Matching algorithm (active pool + scoring)
- [ ] Fan-out (Pulse, depth 0→1)
- [ ] GET /hops/pending
- [ ] POST /hops/:id/pass
- [ ] POST /hops/:id/rest/* (2-step)
- [ ] Timeout job (BullMQ delayed)
- [ ] Chain state machine (active → ended)
- [ ] Receive screen (SwipeableCard)
- [ ] Throw screen
- [ ] Watch screen (polling, 10s)
- [ ] Rest confirmation screen
- [ ] Pass success microcopy flash
- [ ] End-of-chain summary

### Stage 2 — Map + Stats (Week 5)
- [ ] GET /map/stream (SSE)
- [ ] GET /map/recent (polling fallback)
- [ ] Home screen map (static polygons + country_hop pulses)
- [ ] Sent stats computation
- [ ] Carried stats computation
- [ ] DailyStats table population
- [ ] Daily wrap endpoint + banner

### Stage 3 — Virality + Safety (Week 6)
- [ ] Share card generation (node-canvas server-side)
- [ ] GET /chains/:id/share-card
- [ ] End-of-chain share card preview
- [ ] Share sheet integration (Expo Sharing)
- [ ] POST /hops/:id/report
- [ ] Push notification opt-in (Settings screen)
- [ ] Expo Push integration
- [ ] Retention purge cron jobs
- [ ] Rate limiting middleware

### Stage 4 — Polish + QA (Weeks 7–8)
- [ ] Offline graceful handling (all screens)
- [ ] Loading shimmer states
- [ ] Micro-animations (swipe, map pulse, microcopy flash)
- [ ] Daily wrap variant system
- [ ] Share card copy variants
- [ ] End-to-end test: throw → receive → pass → chain_end
- [ ] Performance: response times < 200ms p95
- [ ] Privacy audit (no PII leaking in logs)
- [ ] Beta TestFlight + Play Store internal track

### v1.1 Post-Launch (Month 2–3)
- [ ] CHAIN mode
- [ ] Perspective API filter
- [ ] Moderation dashboard (minimal)
- [ ] Analytics (PostHog self-hosted)
- [ ] A/B test: action window lengths (10m vs 15m Pulse)
- [ ] A/B test: branching factor (3 vs 5)

---

## Success Metrics (MVP)

| Metric | Target (30 days post-launch) |
|---|---|
| D1 retention | > 35% |
| Chain survival rate (% chains reaching 5+ hops) | > 40% |
| Pass rate (swipe right / total receives) | > 65% |
| Rest rate | < 20% |
| Timeout rate | < 30% |
| Share card generated per ended chain | > 25% |
| Avg countries reached per chain | > 3 |
| Daily active users / Monthly active users | > 25% |
| Content filter block rate | < 5% (if high → retune) |
| Report rate | < 1% of sentences |
