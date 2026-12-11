import { describe, expect, it } from 'vitest'
import { formatDay } from './format-day'

describe('formatDay', () => {
  const iso = '2026-09-09T00:00:00.000Z'

  it('keeps the calendar day in every language', () => {
    expect(formatDay(iso, 'en')).toBe('Sep 9, 2026')
    expect(formatDay(iso, 'ja')).toBe('2026年9月9日')
    expect(formatDay(iso, 'zh')).toBe('2026年9月9日')
  })
})
