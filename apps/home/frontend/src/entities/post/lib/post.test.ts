import { describe, expect, it } from 'vitest'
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
