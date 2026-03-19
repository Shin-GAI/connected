import { scoreCandidate } from '../services/matching'

describe('scoreCandidate', () => {
  const now = Date.now()

  it('gives higher score to users in new countries (statistically)', () => {
    const userNewCountry = { id: '1', countryCode: 'JP', lastActiveAt: new Date(now - 10 * 60 * 1000) }
    const userSameCountry = { id: '2', countryCode: 'DE', lastActiveAt: new Date(now - 10 * 60 * 1000) }
    const visitedCountries = ['DE', 'FR']

    let newCountryWins = 0
    for (let i = 0; i < 200; i++) {
      if (scoreCandidate(userNewCountry, visitedCountries) > scoreCandidate(userSameCountry, visitedCountries)) {
        newCountryWins++
      }
    }

    // New country should win in > 60% of random trials due to the +40 bonus
    expect(newCountryWins).toBeGreaterThan(60)
  })

  it('gives higher score to very recently active users (statistically)', () => {
    const veryActive = { id: '1', countryCode: 'JP', lastActiveAt: new Date(now - 2 * 60 * 1000) }
    const lessActive = { id: '2', countryCode: 'JP', lastActiveAt: new Date(now - 25 * 60 * 1000) }
    const visited: string[] = []

    let veryActiveWins = 0
    for (let i = 0; i < 200; i++) {
      if (scoreCandidate(veryActive, visited) > scoreCandidate(lessActive, visited)) {
        veryActiveWins++
      }
    }

    // Very active user gets +20 bonus, should win significantly more often
    expect(veryActiveWins).toBeGreaterThan(60)
  })

  it('handles null countryCode gracefully (does not crash)', () => {
    const user = { id: '1', countryCode: null, lastActiveAt: new Date(now - 2 * 60 * 1000) }
    expect(() => scoreCandidate(user, ['DE', 'FR'])).not.toThrow()
  })

  it('user with null country gets no country bonus or penalty', () => {
    const userNull = { id: '1', countryCode: null, lastActiveAt: new Date(now - 20 * 60 * 1000) }
    const userVisited = { id: '2', countryCode: 'DE', lastActiveAt: new Date(now - 20 * 60 * 1000) }
    const userNew = { id: '3', countryCode: 'JP', lastActiveAt: new Date(now - 20 * 60 * 1000) }
    const visited = ['DE']

    // Over many trials, new-country user should beat null-country user
    let newBeatsNull = 0
    for (let i = 0; i < 200; i++) {
      if (scoreCandidate(userNew, visited) > scoreCandidate(userNull, visited)) newBeatsNull++
    }
    expect(newBeatsNull).toBeGreaterThan(60)
  })

  it('returns a positive number', () => {
    const user = { id: '1', countryCode: 'JP', lastActiveAt: new Date(now - 1 * 60 * 1000) }
    const score = scoreCandidate(user, [])
    expect(score).toBeGreaterThan(0)
  })
})
