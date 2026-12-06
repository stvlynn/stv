import { describe, expect, it } from 'vitest'
import { formatPostDate } from './format-date'
import { blogHomeUrl, postTitle, postUrl } from './post-link'

const post = { slug: 'hello', title: { en: 'Hello', ja: 'こんにちは', zh: '你好' } }

describe('post links', () => {
  it('links Chinese readers to the default Chinese edition', () => {
    expect(postUrl(post, 'zh')).toBe('/blog/posts/hello/')
    expect(postTitle(post, 'zh')).toBe('你好')
    expect(blogHomeUrl('zh')).toBe('/blog/')
  })

  it('links English readers to the English edition', () => {
    expect(postUrl(post, 'en')).toBe('/blog/en/posts/hello/')
    expect(postTitle(post, 'en')).toBe('Hello')
    expect(blogHomeUrl('en')).toBe('/blog/en/')
  })

  it('links Japanese readers to the Japanese edition', () => {
    expect(postUrl(post, 'ja')).toBe('/blog/ja/posts/hello/')
    expect(postTitle(post, 'ja')).toBe('こんにちは')
    expect(blogHomeUrl('ja')).toBe('/blog/ja/')
  })
})

describe('formatPostDate', () => {
  const iso = '2026-09-09T00:00:00.000Z'

  it('keeps the calendar day in every language', () => {
    expect(formatPostDate(iso, 'en')).toBe('Sep 9, 2026')
    expect(formatPostDate(iso, 'ja')).toBe('2026年9月9日')
    expect(formatPostDate(iso, 'zh')).toBe('2026年9月9日')
  })
})
