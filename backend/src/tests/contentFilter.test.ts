import { syncContentFilter } from '../services/contentFilter'

describe('syncContentFilter', () => {
  it('blocks empty string', () => {
    expect(syncContentFilter('').blocked).toBe(true)
    expect(syncContentFilter('   ').blocked).toBe(true)
  })

  it('allows normal sentence', () => {
    expect(syncContentFilter('Someone out there is watching the same moon.').blocked).toBe(false)
  })

  it('allows exactly 100 chars', () => {
    const text = 'a'.repeat(100)
    expect(syncContentFilter(text).blocked).toBe(false)
  })

  it('blocks > 100 chars', () => {
    const text = 'a'.repeat(101)
    expect(syncContentFilter(text).blocked).toBe(true)
    expect(syncContentFilter(text).reason).toBe('too_long')
  })

  it('blocks URLs (http)', () => {
    expect(syncContentFilter('Visit http://example.com now').blocked).toBe(true)
  })

  it('blocks URLs (https)', () => {
    expect(syncContentFilter('Check https://evil.com').blocked).toBe(true)
  })

  it('blocks email addresses', () => {
    expect(syncContentFilter('Contact me at foo@bar.com').blocked).toBe(true)
  })

  it('blocks long digit sequences (phone numbers)', () => {
    expect(syncContentFilter('Call me at 1234567890').blocked).toBe(true)
  })

  it('blocks explicit harm phrases', () => {
    expect(syncContentFilter('kys right now').blocked).toBe(true)
    expect(syncContentFilter('kill yourself please').blocked).toBe(true)
  })

  it('allows short single-word sentence', () => {
    expect(syncContentFilter('Hello').blocked).toBe(false)
  })

  it('is case insensitive for URLs', () => {
    expect(syncContentFilter('HTTP://example.com').blocked).toBe(true)
  })
})
