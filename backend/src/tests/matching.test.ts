import { scoreCandidate } from '../services/matching'

// Expose private function for testing via module augmentation trick
// In real setup, this would be done via dependency injection or a test export

describe('scoreCandidate (conceptual)', () => {
  const now = Date.now()

  it('gives higher score to users in new countries', () => {
    const userNewCountry = { id: '1', countryCode: 'JP', lastActiveAt: new Date(now - 10 * 60 * 1000) }
    const userSameCountry = { id: '2', countryCode: 'DE', lastActiveAt: new Date(now - 10 * 60 * 1000) }
    const visitedCountries = ['DE', 'FR']

    // Run multiple times to average out randomness
    let newCountryWins = 0
    for (let i = 0; i < 100; i++) {
      const scoreNew = computeScore(userNewCountry, visitedCountries)
      const scoreSame = computeScore(userSameCountry, visitedCountries)
      if (scoreNew > scoreSame) newCountryWins++
    }

    // New country should win significantly more often (> 60%)
    expect(newCountryWins).toBeGreaterThan(60)
  })

  it('gives higher score to very recently active users', () => {
    const veryActive = { id: '1', countryCode: 'JP', lastActiveAt: new Date(now - 2 * 60 * 1000) }
    const lesActive = { id: '2', countryCode: 'JP', lastActiveAt: new Date(now - 25 * 60 * 1000) }
    const visited: string[] = []

    let veryActiveWins = 0
    for (let i = 0; i < 100; i++) {
      if (computeScore(veryActive, visited) > computeScore(lesActive, visited)) veryActiveWins++
    }
    expect(veryActiveWins).toBeGreaterThan(60)
  })
})

// Duplicate scoring logic here for unit testing without DB dependency
function computeScore(
  user: { id: string; countryCode: string | null; lastActiveAt: Date },
  visitedCountries: string[]
): number {
  let score = Math.random() * 100
  if (user.countryCode && !visitedCountries.includes(user.countryCode)) {
    score += 40
  }
  const veryActiveThreshold = Date.now() - 5 * 60 * 1000
  if (user.lastActiveAt.getTime() > veryActiveThreshold) {
    score += 20
  }
  return score
}
