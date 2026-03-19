import Filter from 'bad-words'
import { config } from '../config'

const filter = new Filter()

const BLOCKED_PATTERNS = [
  /https?:\/\//i,              // URLs
  /\b\d{10,}\b/,              // Long digit sequences (phone numbers)
  /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i,  // Email addresses
  /\bkys\b/i,                 // Harmful abbreviation
  /\bkill\s+your\s*self\b/i,  // Explicit harm
]

export interface FilterResult {
  blocked: boolean
  reason?: string
}

/**
 * Synchronous content filter — runs in request handler (< 2ms).
 */
export function syncContentFilter(text: string): FilterResult {
  const trimmed = text.trim()

  if (!trimmed || trimmed.length === 0) {
    return { blocked: true, reason: 'empty' }
  }

  if (trimmed.length > 100) {
    return { blocked: true, reason: 'too_long' }
  }

  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(trimmed)) {
      return { blocked: true, reason: 'policy_violation' }
    }
  }

  try {
    if (filter.isProfane(trimmed)) {
      return { blocked: true, reason: 'profanity' }
    }
  } catch {
    // bad-words may throw on some inputs — treat as allowed
  }

  return { blocked: false }
}

/**
 * Async content filter using Perspective API.
 * Runs after sentence is created. Soft-ends chain if toxicity is high.
 */
export async function asyncContentFilter(sentenceId: string, text: string): Promise<void> {
  if (!config.contentFilter.perspectiveApiKey) return

  try {
    const response = await fetch(
      `https://commentanalyzer.googleapis.com/v1alpha1/comments:analyze?key=${config.contentFilter.perspectiveApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          comment: { text },
          requestedAttributes: { TOXICITY: {} },
        }),
      }
    )

    if (!response.ok) return

    const data = await response.json() as {
      attributeScores: { TOXICITY: { summaryScore: { value: number } } }
    }
    const score = data.attributeScores?.TOXICITY?.summaryScore?.value ?? 0

    if (score > config.contentFilter.toxicityThreshold) {
      const { db } = await import('../db')
      await db.sentence.update({
        where: { id: sentenceId },
        data: { flagged: true },
      })
    }
  } catch (err) {
    // Perspective API failure is non-fatal — log and continue
    console.error('[ContentFilter] Perspective API error:', err)
  }
}
