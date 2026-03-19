# Deliverable 5 — Copy Deck

## Tone Guide
Warm. Quiet. Global-safe English. No slang. No guilt. No urgency pressure.
Short sentences. Present tense. Second person where natural.
Avoid: "amazing", "awesome", "incredible", exclamation marks, emoji in UI text.

---

## Throw Screen

**Prompt above input:**
> What's one sentence you'd send into the world?

**Sub-hint (shown below input):**
> Keep it simple. Others will carry it.

**Character counter hint (appears at 95):**
> Almost there.

**Mode toggle — first use tooltip (shown once only):**
> Pulse spreads to many. Chain travels one by one.

**CTA button:**
> Send it into the world

**Below button:**
> It travels for 24 hours. You cannot edit it after.

**Content filtered:**
> This one can't travel. Try something a little different.

**Already has active chain:**
> Your sentence is still out there. Wait for it to finish.

---

## Receive Screen

**Above sentence card:**
> (blank — let the sentence speak)

**Below sentence card:**
> Travelling from {country} · {depth} hops so far

**Swipe hint (fades after 3s):**
> Swipe right to pass it on  ·  Swipe down to let it rest

**Time remaining:**
> {14m} remaining  (or: A little time left)

**Expired while viewing:**
> The window just closed.

---

## Pass Success — Microcopy Flash (40 lines, random, 0.8s fade)

*Client picks one at random from this pool on each successful pass.*

1. Sent.
2. On its way.
3. Carried.
4. It keeps going.
5. Someone new will read this.
6. Moving.
7. Across the world now.
8. You kept it alive.
9. Thank you.
10. It travels on.
11. One more person will read this today.
12. Somewhere, someone is waiting.
13. It continues.
14. Quietly passed.
15. The chain holds.
16. You passed the light.
17. Off it goes.
18. Still moving.
19. Another hand, another country.
20. You were part of this.
21. Delivered.
22. Gently forwarded.
23. The sentence breathes.
24. Another reader found.
25. You helped it reach further.
26. Passed with care.
27. Still travelling.
28. It lives a little longer.
29. Shared quietly.
30. Someone across the world will see this.
31. You added a moment to someone's day.
32. The distance closes.
33. A small connection made.
34. Moving through time zones now.
35. You were here for this.
36. The world is a little smaller.
37. Quietly carried.
38. It found another reader.
39. The sentence goes on.
40. You were part of the journey.

---

## Rest Confirmation (2-Step)

**Step 1 — Header:**
> Let it rest here?

**Step 1 — Body:**
> The sentence stops with you. It won't travel further.

**Step 1 — Confirm button:**
> Yes, let it rest

**Step 1 — Cancel button:**
> Keep it going

**Step 2 — Header:**
> Are you sure?

**Step 2 — Body:**
> Once you confirm, it rests.

**Step 2 — Confirm button:**
> Confirm rest

**Step 2 — Cancel button:**
> Wait, keep going

---

## Rest Completion Lines (shown after confirmed rest)

*One line shown, selected based on how far the sentence travelled.*

**Travelled far (5+ countries):**
> The sentence rests here. It already went far.

**Travelled a little (2–4 countries):**
> The sentence rests here. Thank you for carrying it.

**Travelled barely (0–1 country):**
> It rests with you. Every stop matters.

**Generic fallback:**
> The sentence rests here. You were part of its journey.

**Below rest completion (always):**
> It reached {N} people across {M} countries before coming to you.

---

## Chain Ended — Timeout (recipient didn't act)

*Shown to sender on Watch screen when all hops time out.*

> Your sentence has come to rest. It reached {N} people.

> The journey ended quietly. That's okay.

> It found {N} readers before stopping. Every one of them matters.

---

## Chain Ended — Natural (24h elapsed)

*Shown on Watch screen / End-of-chain summary.*

> 24 hours. Your sentence travelled.

> The journey is complete.

> It reached as far as it could go.

> Time's up. Let's see where it went.

---

## Chain Ended — Rest (someone chose to rest it)

> Someone let it rest. That's a quiet gift too.

> It rested along the way. Still a journey.

---

## Daily Wrap — 10 Variants

*One shown per day, randomly selected.*

**Variant 1:**
> Yesterday, you helped {N} people feel a little less alone.

**Variant 2:**
> Your words travelled to {M} countries while you slept.

**Variant 3:**
> {N} people carried something of yours yesterday.

**Variant 4:**
> Quietly, your sentence reached {M} different countries.

**Variant 5:**
> You were part of {N} people's day yesterday.

**Variant 6:**
> Yesterday's sentence found {N} readers across the world.

**Variant 7:**
> Something you wrote touched {M} countries in a single day.

**Variant 8:**
> {N} strangers read your words and passed them on.

**Variant 9:**
> In 24 hours, your sentence crossed {M} countries.

**Variant 10:**
> Yesterday you sent, and {N} people received.

---

## Share Card — 10 Variants

*Subtitle line below sentence and stats on the generated image.*

**Variant 1:**
> {N} people. {M} countries. One sentence.

**Variant 2:**
> Sent once. Carried by {N} people across {M} countries.

**Variant 3:**
> {M} countries in 24 hours.

**Variant 4:**
> One sentence reached {N} people today.

**Variant 5:**
> {N} strangers were part of this.

**Variant 6:**
> From one person to {N} people. Quietly.

**Variant 7:**
> Carried across {M} countries by strangers.

**Variant 8:**
> {N} people. No algorithm. Just passing it on.

**Variant 9:**
> One sentence. {M} countries. 24 hours.

**Variant 10:**
> Sent once. Read {N} times. Still going.

---

## Push Notifications (optional, OFF by default)

**New hop received:**
> A sentence is waiting for you.

**Your sentence gained a new reader:**
> (no push — to avoid obsessive checking. Sender sees stats on Watch screen only.)

**Chain ended (24h):**
> Your sentence's journey is complete. See where it went.

**Daily wrap ready:**
> (No push for daily wrap — delivered on first app open instead.)

---

## Error States (warm tone)

| Situation | Copy |
|---|---|
| No connection | No connection right now. |
| Server error | Something got in the way. Try again. |
| Content filtered | This one can't travel. Try something a little different. |
| Already has active chain | Your sentence is still out there. |
| Hop expired | The window just closed. |
| Rest token expired | Take your time. Tap to try again. |
| Report submitted | Noted. We'll look into it. Thank you. |
| No pending hop | Nothing waiting right now. |

---

## Empty States

| Screen | Copy |
|---|---|
| Home — never thrown | Throw your first sentence and watch it travel. |
| Home — chain ended | Your last journey is complete. Ready for another? |
| Watch — no active chain | No sentence travelling right now. |
| Receive — nothing pending | Nothing waiting for you right now. |
