import { describe, expect, it } from 'vitest'
import { QUOTE_BACKGROUNDS, QUOTE_STYLES, prepareQuoteText, quoteReadability } from './quote-design'

describe('quote design', () => {
  it('keeps short quotes intact and trims long ones', () => {
    expect(prepareQuoteText('  Discipline is self-rule.  ', 'Soft Gradient')).toBe('Discipline is self-rule.')
    const long = 'word '.repeat(120).trim()
    expect(prepareQuoteText(long, 'Editorial Serif').endsWith('…')).toBe(true)
  })

  it('limits bold statement length by words', () => {
    const text = Array.from({ length: 30 }, (_, index) => `w${index}`).join(' ')
    expect(prepareQuoteText(text, 'Bold Statement').split(' ')).toHaveLength(18)
    expect(prepareQuoteText(text, 'Neon Pulse').split(' ')).toHaveLength(18)
  })

  it('scores readability by length', () => {
    expect(quoteReadability('Short punchy line here').status).toBe('strong')
    expect(quoteReadability('').status).toBe('long')
  })

  it('ships expanded style and background catalogs', () => {
    expect(QUOTE_STYLES.length).toBeGreaterThanOrEqual(12)
    expect(QUOTE_BACKGROUNDS).toContain('Aurora')
  })
})
