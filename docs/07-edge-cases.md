# Deliverable 7 — Edge Cases & Test Plan

## Edge Cases

### Chain Lifecycle
| Edge Case | Behaviour |
|---|---|
| Active pool is empty when fan-out fires | Create 0 hops. Mark chain ENDED_TIMEOUT. Notify sender: "No readers available right now." |
| Active pool has < branchFactor users | Fan out to however many are available (min 1). Never fail silently. |
| All recipients time out at same depth simultaneously | `checkChainAlive` runs after each timeout → detects 0 PENDING → ends chain once. Idempotent. |
| User receives hop, app is killed before acting | Hop stays PENDING until timeout. No data loss. On next open, `GET /users/me` returns `hasPendingHop: true`. |
| User passes, network drops before server confirms | Client retries POST /hops/:id/pass up to 3 times (exponential backoff 1s, 2s, 4s). Server is idempotent (returns 200 if already passed). |
| User passes mid-timeout (race) | Server checks hop status in transaction. If already TIMED_OUT: return 410 HOP_EXPIRED. Client shows "The window just closed." |
| Sender throws two sentences rapidly (double-tap) | Second POST /sentences returns 409 ACTIVE_CHAIN_EXISTS. Client disables button on first tap. |
| Chain reaches depth 8 (hard cap) | No new hops created. Existing pending hops complete their window, then chain ends naturally. |
| Sentence text is exactly 100 chars | Valid. Enforced with `<= 100`. |
| Sentence text is empty or all whitespace | Rejected at client (button disabled) and at server (400). |
| Unicode characters (CJK, RTL, emoji) | Stored as-is. Character count uses `.length` (JS/UTF-16). Note: emoji can be 2 chars. Document this to users. Render in `<Text>` — safe. |
| User's country is unknown (VPN, Tor) | `countryCode = null`. User participates normally. Their hops show no country on map. Country preference scoring ignores null. |

### Matching
| Edge Case | Behaviour |
|---|---|
| Same user receives same chain twice (Pulse overlap) | `excludeIds` list prevents it. All hop recipients in chain are excluded before fan-out. |
| Sender is the only active user | Chain created, fan-out finds 0 eligible recipients → immediate ENDED_TIMEOUT. Warm message: "No one to pass to right now. Try again later." |
| Two users from same country at same depth | Allowed. Country diversity is scored, not enforced. If only US users are active, chain still travels. |
| User deletes app / goes permanently inactive | Their PENDING hops time out. No special handling needed. Active pool naturally prunes them. |

### Rest Flow
| Edge Case | Behaviour |
|---|---|
| User initiates rest but doesn't complete step 2 within 30s | Token expires. If they return to screen, they can initiate rest again (new token). Hop remains PENDING. |
| User completes rest step 2 with expired token | 400 INVALID_TOKEN. Client shows "Take your time. Tap to try again." (re-initiates step 1). |
| User passes then immediately tries to rest | Server returns 410 (hop already actioned). Client shows "Already sent." |
| Network drop between step 1 and step 2 | Token stored in Redis. Client caches token locally. Step 2 retried up to 3 times. |

### Stats & Daily Wrap
| Edge Case | Behaviour |
|---|---|
| User carried a sentence but sender chain later flagged for abuse | Stats for that chain are zeroed out (soft delete DailyStats rows). Already-shown wrap is not retroactively changed. |
| Daily wrap fires but user has 0 stats | No wrap shown (server returns 204). Daily wrap only shown if `totalPeople > 0`. |
| User opens app multiple times in one day | Daily wrap only shown once (`dailyWrapShown` field). Subsequent opens: 204 No Content. |
| Stats computed during active chain (partial) | Watch screen shows live partial stats. Daily wrap shows final stats from last completed chain. Two sources of truth are clearly separated. |

### Share Card
| Edge Case | Behaviour |
|---|---|
| Chain still active when user taps "Share early" | Generate card with current partial stats. Card includes "(in progress)" text. |
| node-canvas fails (memory/timeout) | Fallback: return text-only share data. Client constructs simple text share: "My sentence reached {N} people in {M} countries. connected.app" |
| Share card image URL expires (> 7 days) | User re-requests. Server regenerates from DailyStats. If stats purged (> 7 days), show generic card. |

### Content & Moderation
| Edge Case | Behaviour |
|---|---|
| Async Perspective API flags sentence after 3 hops | `softEndChain`: no new fan-out after current PENDING hops complete. Current recipients can still pass/rest. Graceful degradation. |
| Perspective API is down | Skip async check. Log for manual review queue. Chain proceeds normally. |
| User reports their own received sentence then passes it | Both are valid. Report is queued for moderation. Pass is processed. No conflict. |
| Same sentence reported by many users simultaneously | Idempotent: multiple reports create multiple Report rows. Auto-hide threshold: 5 reports in 1h. Only 1 auto-hide action regardless of report count. |

### Infrastructure
| Edge Case | Behaviour |
|---|---|
| BullMQ worker crashes mid-job | Jobs are not acked until complete. On worker restart, job retried (max 3 retries). Idempotent job handlers prevent double-processing. |
| Redis is unavailable | Fallback: timeout safety-net cron (pg_cron) catches missed jobs. Active pool degrades to DB query (slower). Rate limiting temporarily disabled (log alert). |
| Database connection pool exhausted | Fastify returns 503. Client retries with backoff. |
| SSE connection drops | Client reconnects automatically with `Last-Event-ID`. Server replays events since last ID. |

---

## Test Plan

### Unit Tests (Jest)

#### Content Filter
- [ ] Blocks URLs (http://, https://)
- [ ] Blocks email addresses
- [ ] Blocks phone numbers (10+ digits)
- [ ] Blocks hard-blocked phrases
- [ ] Allows normal sentences
- [ ] Allows short sentences (1 word)
- [ ] Blocks empty string
- [ ] Blocks > 100 chars
- [ ] Allows exactly 100 chars

#### Matching Algorithm
- [ ] Returns empty array when pool is empty
- [ ] Excludes sender from recipients
- [ ] Excludes all existing chain recipients
- [ ] Returns at most `branchFactor` recipients
- [ ] Prefers users active in last 5 min (score test)
- [ ] Prefers users in new countries (score test)
- [ ] Returns 1 recipient for Chain mode
- [ ] Handles null countryCode gracefully

#### Stats Computation
- [ ] Sent: counts all unique recipients in chain
- [ ] Sent: deduplicates countries correctly
- [ ] Carried: counts only descendants of user's hop
- [ ] Carried: excludes TIMED_OUT hops from count
- [ ] Returns 0 for user not in chain

#### Rest Flow
- [ ] Step 1 generates unique token
- [ ] Step 2 succeeds with valid token
- [ ] Step 2 fails with wrong token (400)
- [ ] Step 2 fails with expired token (400, > 30s)
- [ ] Token is single-use (second confirm fails)
- [ ] Concurrent confirm calls: only one succeeds

#### Timeout Handler
- [ ] Marks PENDING hop as TIMED_OUT
- [ ] Does not re-process already-acted hop (PASSED/RESTED)
- [ ] Calls checkChainAlive after timeout
- [ ] Ends chain when all leaves timed out
- [ ] Does not end chain if siblings still PENDING

### Integration Tests (Supertest + test DB)

#### Core Flow — Pulse
- [ ] POST /sentences → creates chain + 3 hops (with mocked active pool)
- [ ] GET /hops/pending → returns correct hop for recipient
- [ ] POST /hops/:id/pass → marks hop PASSED, creates 3 child hops
- [ ] Depth cap: at depth 8, no new hops created
- [ ] Chain ends when all leaves timeout

#### Core Flow — Rest
- [ ] POST /hops/:id/rest/initiate → returns token
- [ ] POST /hops/:id/rest/confirm → marks hop RESTED, ends chain branch
- [ ] Double confirm → 400

#### Daily Wrap
- [ ] GET /users/me/daily-wrap → 200 on first call
- [ ] GET /users/me/daily-wrap → 204 on second call same day

#### Share Card
- [ ] GET /chains/:id/share-card → 425 if chain ACTIVE
- [ ] GET /chains/:id/share-card → 200 with URL if chain ENDED

#### Rate Limits
- [ ] POST /sentences: second throw while active chain → 409
- [ ] More than 100 requests/min from same device_id → 429

### End-to-End Tests (Detox or Maestro)

- [ ] First open: register, see home map
- [ ] Throw sentence: input → send → watch screen
- [ ] Receive flow: receive hop → swipe right → microcopy flash → home
- [ ] Rest flow: receive → swipe down → step 1 confirm → step 2 confirm → rest complete
- [ ] Rest cancel: receive → swipe down → step 1 → "wait, keep going" → back on receive
- [ ] End of chain: chain ends → summary screen appears
- [ ] Daily wrap: appears on first open of new day, not on second open
- [ ] Share card: tapped → preview shown → share sheet opens
- [ ] Offline: home map freezes gracefully, no crash
- [ ] Settings: push toggle → permission prompt (if off) or disabled (if on)

### Performance Tests (k6 or Artillery)

- [ ] POST /sentences: < 200ms p95 under 100 concurrent users
- [ ] GET /hops/pending: < 100ms p95
- [ ] POST /hops/:id/pass: < 300ms p95 (includes fan-out)
- [ ] GET /map/recent: < 50ms p95 (cached)
- [ ] SSE /map/stream: 1000 concurrent connections without event loss

### Privacy/Security Tests

- [ ] Confirm no raw IP stored in any DB table or log
- [ ] Confirm device_id in DB is hashed, not raw UUID
- [ ] Confirm sentence text is absent from DB rows where `expiresAt < now - 48h`
- [ ] Confirm hop recipientId cannot be inferred from public API
- [ ] Confirm rate limit is applied before DB access (no DB hit on 429)
- [ ] Fuzz test: sentence with 10,000 chars → rejected cleanly (no 500)
- [ ] SQL injection in sentence text → stored safely as parameterised query (Prisma)
- [ ] XSS in sentence text → rendered as plain text in RN, no HTML eval
