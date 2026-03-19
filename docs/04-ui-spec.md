# Deliverable 4 — UI/UX Spec

## Design Principles

- **One hand, one thumb.** All critical actions reachable without stretching.
- **2–3 seconds to read, 1 second to act.** No decision fatigue.
- **Quiet by default.** No animations unless triggered by user action or meaningful data.
- **Warmth through space.** Generous whitespace, soft palette, no hard edges.

## Colour System

```
Background:     #FAFAF8   (warm off-white)
Surface:        #FFFFFF
Text Primary:   #1A1A1A   (near-black)
Text Secondary: #8A8A85   (soft grey)
Accent:         #C9A96E   (warm gold — used sparingly)
Pass Green:     #4CAF78   (swipe-right indicator)
Rest Blue:      #6B8EAD   (swipe-down indicator)
Pulse Orange:   #E8845A   (Pulse mode accent)
Chain Teal:     #5B9E9A   (Chain mode accent)
Map Pulse:      #C9A96E @ 60% opacity (country highlight)
```

## Typography

```
Font:         System font (SF Pro on iOS, Roboto on Android)
Sentence:     24sp, Regular, #1A1A1A, line-height 1.4
Body:         15sp, Regular, #1A1A1A
Secondary:    13sp, Regular, #8A8A85
Microcopy:    13sp, Italic, #8A8A85
Stat number:  28sp, Light, #1A1A1A
Stat label:   11sp, Regular, #8A8A85, letter-spacing 0.8
```

---

## Screen 1 — Home (Map)

### Purpose
Ambient screen. Shows the world is alive. Shows your own tiny footprint.

### Layout
```
┌──────────────────────────────────┐
│                                  │
│   [Status bar — system]          │
│                                  │
│   ┌──────────────────────────┐   │
│   │                          │   │
│   │   WORLD MAP              │   │
│   │   (country polygons)     │   │
│   │   Pulsing dots on hop    │   │
│   │   countries (live)       │   │
│   │                          │   │
│   │   [dim countries not     │   │
│   │    yet reached today]    │   │
│   │                          │   │
│   └──────────────────────────┘   │
│                                  │
│   ┌────────────┬─────────────┐   │
│   │  SENT      │  CARRIED    │   │
│   │  12 people │  34 people  │   │
│   │  3 countries│ 8 countries│   │
│   └────────────┴─────────────┘   │
│                                  │
│   [ Throw a sentence + ]  ← FAB  │
│                                  │
└──────────────────────────────────┘
```

### Interactions
- **Map pulses:** When a hop fires (SSE or poll), the destination country briefly highlights with a soft radial pulse (opacity 0–0.6–0, 800ms, ease-out). Triggered by `country_hop` events.
- **Tap country:** No action. Countries are not interactive (ambient only).
- **Tap Sent/Carried stats:** Opens Watch screen if user has active chain; else opens End-of-chain summary.
- **FAB (+ button):** Routes to Throw screen. Disabled (greyed) if user has active chain.
- **Daily wrap:** If `dailyWrapReady === true`, shows a soft banner at top (see Daily Wrap spec). Auto-dismissed after 5s or tap.

### States
- **No chain ever:** Map shows global activity only (anonymised live hops from all users). Stats show "—".
- **Active chain:** Stats show live numbers. Map highlights countries your sentence has reached (slightly brighter than global noise).
- **Offline:** Map freezes. Soft "no connection" text below stats. No error screen — just graceful freeze.
- **Loading:** Map fades in over 400ms. Stats shimmer placeholder.

---

## Screen 2 — Throw

### Purpose
Pure, frictionless sentence input. No second-guessing after throw.

### Layout
```
┌──────────────────────────────────┐
│   ←  [back]                      │
│                                  │
│                                  │
│                                  │
│   What's one sentence            │
│   you'd send into the world?     │  ← 15sp secondary
│                                  │
│   ┌──────────────────────────┐   │
│   │                          │   │
│   │  _                       │   │  ← auto-focused
│   │                          │   │
│   └──────────────────────────┘   │
│         87 / 100                 │  ← char counter, appears at 80
│                                  │
│   Mode:  [PULSE ●] [CHAIN ○]    │  ← toggle, default PULSE
│                                  │
│                                  │
│   [  Send it into the world  ]   │  ← CTA button
│                                  │
│   It travels for 24 hours.       │  ← 11sp secondary, centred
│   You cannot edit it after.      │
│                                  │
└──────────────────────────────────┘
```

### Interactions
- **Auto-focus:** Keyboard opens immediately on screen load. No tap needed.
- **Character counter:** Hidden until 80 chars. Shows as `87 / 100`, turns accent gold at 95, red at 100.
- **Mode toggle:** Small pill toggle. PULSE default. Tiny tooltip on first use: "Pulse = branches out. Chain = one by one." — shown once, never again.
- **Send button:** Disabled if text is empty or == 100 chars exceeded. Enabled otherwise.
- **On Send:** Button animates to spinner → success haptic → navigate to Watch screen. If error (active chain exists), show inline error — no modal.
- **Back:** Taps back discards text with standard back navigation (no confirmation — text is not precious until sent).
- **Uneditable after send:** Enforce by navigating away immediately. The Watch screen shows the text read-only.

### States
- **Loading (post-send):** Button shows spinner, input disabled. Duration typically < 300ms.
- **Error:** Inline error under input. Warm tone: "Something got in the way. Try again."
- **Content filtered:** "This one can't travel. Try something a little different." — no scary language.
- **Offline:** CTA disabled with soft text: "No connection right now."

---

## Screen 3 — Watch

### Purpose
Sender's live view of their sentence. Satisfaction without obsession.

### Layout
```
┌──────────────────────────────────┐
│   ←  Your sentence               │
│                                  │
│   ┌──────────────────────────┐   │
│   │ "Someone out there is    │   │
│   │  also watching the       │   │
│   │  same moon."             │   │
│   └──────────────────────────┘   │  ← read-only, 24sp
│                                  │
│   ──── PULSE ────                │  ← mode chip
│                                  │
│   ┌───────────────────────────┐  │
│   │  [WORLD MAP — small]      │  │
│   │  Countries reached:       │  │
│   │  🌏 DE  FR  JP  BR  US   │  │
│   └───────────────────────────┘  │
│                                  │
│   47  people reached             │
│    5  countries                  │
│    3  still travelling           │  ← live pending hops
│                                  │
│   Ends in  14h 32m               │  ← countdown, soft
│                                  │
│   ─────────────────────────────  │
│   [Share early]  [Done]          │
└──────────────────────────────────┘
```

### Interactions
- **Country flags/codes:** Non-interactive. Appear as they're reached (fade in one by one).
- **"Still travelling":** Number of active PENDING hops. Pulses softly (opacity 0.6–1.0, 2s loop) when > 0.
- **Countdown:** Counts down to 24h expiry. Updates every minute.
- **Share early:** Generates share card with current stats (partial). Shows preview then share sheet.
- **Done:** Returns to Home.
- **Refresh:** Auto-refreshes every 10s via polling. No pull-to-refresh needed (it's ambient).

### States
- **Chain just started:** "Finding its first readers..." while initial hops are being created.
- **All hops timed out:** "Resting now." + summary.
- **Chain ended:** Transitions to End-of-chain summary automatically.

---

## Screen 4 — Receive

### Purpose
The core moment. Quiet, gentle. No pressure.

### Layout
```
┌──────────────────────────────────┐
│                           ╱      │  ← subtle "let rest" caret hint (top)
│                                  │
│   ┌──────────────────────────┐   │
│   │                          │   │
│   │                          │   │
│   │  "Someone out there is   │   │
│   │   also watching the      │   │
│   │   same moon."            │   │
│   │                          │   │  ← centred, 24sp, lots of space
│   │                          │   │
│   └──────────────────────────┘   │
│                                  │
│   Travelling from  DE → FR → … │  ← small, secondary, shows 2 countries max
│   [  ···  ·  ··  ]              │  ← subtle map: visited countries dim-highlighted
│                                  │
│   ← swipe left to skip          │  ← ghost hint, fades after 3s
│   ↓ swipe down to rest          │
│   → swipe right to pass it on   │  ← soft arrows, disappear after user acts
│                                  │
│   14 min remaining               │  ← countdown timer, bottom
└──────────────────────────────────┘
```

### Swipe Interactions
- **Swipe right (PASS):**
  - Threshold: 40% of screen width
  - During drag: card slides right, green tint fades in on right edge
  - On release past threshold: card exits right with spring animation (300ms)
  - Then: MicroCopy flash (see below) → return to Home
- **Swipe down (REST INIT):**
  - Threshold: 30% of screen height
  - During drag: card slides down, blue tint on bottom edge
  - On release past threshold: navigate to Rest Confirmation screen
  - Card does NOT exit until confirmation is complete (returns if cancelled)
- **Swipe left (cancel / skip if no action):**
  - No action taken. Card snaps back.
  - Note: in Chain mode, there's no "skip" — ignoring means timeout. Hint text says "You have time."

### Micro-Animation: Pass Success
```
1. Card exits right (spring, 300ms)
2. After 200ms: fade in microcopy line, centred, 13sp italic, #8A8A85
3. Hold 600ms
4. Fade out microcopy (300ms)
5. Navigate to Home
Total: ~1.1s
```

### States
- **Loading:** Blank card with shimmer.
- **Hop expired while viewing:** Soft banner: "The window just closed." Card fades. Return to Home.
- **Offline:** Card shows cached sentence. Pass button shows "Reconnecting…". Queues action for retry.

---

## Screen 5 — Rest Confirmation (2-Step)

### Purpose
Prevent accidental rest. Warm, not scary.

### Step 1 Layout
```
┌──────────────────────────────────┐
│                                  │
│                                  │
│   Let it rest here?              │  ← 20sp
│                                  │
│   "Someone out there is…"        │  ← sentence preview, truncated
│                                  │
│   The sentence stops with you.   │  ← 15sp secondary
│   It won't travel further.       │
│                                  │
│   [  Yes, let it rest  ]         │  ← confirms → step 2
│   [  Keep it going     ]         │  ← cancels → returns to Receive
│                                  │
└──────────────────────────────────┘
```

### Step 2 Layout
```
┌──────────────────────────────────┐
│                                  │
│                                  │
│   Are you sure?                  │  ← 20sp
│                                  │
│   Once you confirm, it rests.    │  ← 15sp secondary
│                                  │
│   [  Confirm rest  ]             │  ← final confirm → POST rest/confirm
│   [  Wait, keep going  ]         │  ← cancel → back to Receive
│                                  │
└──────────────────────────────────┘
```

### After Confirmation
```
┌──────────────────────────────────┐
│                                  │
│   ✦                              │  ← single soft icon, centred
│                                  │
│   The sentence rests here.       │  ← 20sp
│   Thank you for carrying it.     │  ← 15sp secondary
│                                  │
│   It reached  12 people          │
│   across       3 countries       │
│   before coming to you.          │
│                                  │
│   [  Go home  ]                  │
│                                  │
└──────────────────────────────────┘
```

---

## Screen 6 — Daily Wrap (Banner)

### Purpose
Once per day, on first open. Tiny, warm, non-intrusive.

### Layout (slides down from top, over Home map)
```
┌──────────────────────────────────┐
│  ┌────────────────────────────┐  │
│  │ Yesterday,                 │  │
│  │ you helped 47 people feel  │  │
│  │ a little less alone.       │  │  ← warm line from template
│  │                            │  │
│  │  Sent  12 ·  5 countries   │  │
│  │  Carried 35 · 9 countries  │  │
│  │                    [×]     │  │
│  └────────────────────────────┘  │
│                                  │
│   [map below, dimmed]            │
└──────────────────────────────────┘
```

### Behaviour
- Slides in from top on app open, if `dailyWrapReady === true`.
- Auto-dismisses after 6 seconds OR on tap of `[×]` or tap-anywhere.
- Never shown twice in same day.
- No sound. No vibration (unless user has push notifications on, in which case the push itself is the notification — app open is silent).

---

## Screen 7 — End-of-Chain Summary + Share Card

### Purpose
Closure. Pride without competition.

### Layout
```
┌──────────────────────────────────┐
│   ←  Journey complete            │
│                                  │
│   "Someone out there is          │
│    also watching the             │
│    same moon."                   │  ← sentence, read-only
│                                  │
│   ── Your sentence travelled ──  │
│                                  │
│   47   people received it        │
│    5   countries                 │
│   DE  FR  JP  BR  US            │  ← flag codes
│                                  │
│   [MINI MAP — countries reached] │
│                                  │
│   ── You also carried ──         │
│                                  │
│   103   people reached           │
│     8   countries                │
│                                  │
│   [  Share your journey  ]       │  ← generates share card
│   [  Done  ]                     │
└──────────────────────────────────┘
```

### Share Card (generated image — 1080×1080px for social)
```
┌──────────────────────────────────┐
│                                  │
│         connected.               │  ← app name, small, top-left
│                                  │
│   "Someone out there is          │
│    also watching the             │
│    same moon."                   │  ← sentence, large, centred
│                                  │
│    ──────────────────────        │
│                                  │
│    reached  47 people            │
│    across    5 countries         │
│                                  │
│    DE  FR  JP  BR  US            │  ← ISO codes, spaced
│                                  │
│    connected.app                 │  ← footer, small
│                                  │
└──────────────────────────────────┘
Palette: warm off-white background, gold accent line, near-black text.
```

---

## Screen 8 — Settings

### Purpose
Minimal. One meaningful toggle.

### Layout
```
┌──────────────────────────────────┐
│   ←  Settings                    │
│                                  │
│   Notifications                  │
│   Get a nudge when a sentence    │  ← 13sp secondary
│   is waiting for you.            │
│                                  │
│   [  OFF  ●────────────]         │  ← toggle, default OFF
│                                  │
│   ─────────────────────────────  │
│                                  │
│   About    Privacy    Feedback   │  ← text links, small
│                                  │
└──────────────────────────────────┘
```

---

## Reusable Components

| Component | Description | Used In |
|---|---|---|
| `SentenceCard` | Rounded rect, 24sp text, generous padding, shadow-none | Receive, Watch, Rest |
| `CountryPill` | ISO code chip, 11sp, subtle border | Watch, End-of-chain |
| `StatBlock` | Number (28sp) + label (11sp) stacked | Home, Watch, End-of-chain |
| `SwipeableCard` | Animated swipe container with threshold detection | Receive |
| `MicroCopyFlash` | Centred italic text, fade in/out 0.8s | Post-pass |
| `WorldMap` | react-native-maps with GeoJSON country layer | Home (large), Watch (small) |
| `CountryPulse` | Animated radial highlight on map country | Home map |
| `ModePill` | PULSE / CHAIN pill chip with accent colour | Watch, Receive hint |
| `DailyWrapBanner` | Slide-in top banner | Home overlay |
| `ShareCardPreview` | 1:1 image preview of share card | End-of-chain |
| `ProgressCountdown` | Countdown timer string + subtle bar | Receive, Watch |
| `LoadingShimmer` | Animated placeholder for async content | All loading states |
| `InlineError` | Warm-toned inline error message | Throw, generic errors |
