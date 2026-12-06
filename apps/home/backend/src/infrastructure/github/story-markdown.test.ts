import { describe, expect, it } from 'vitest'
import { formattedHtml, storyIssueBody, storyIssueKeys } from './story-markdown.ts'

describe('formattedHtml', () => {
  it('escapes HTML, leaves Markdown characters alone and keeps to one line', () => {
    expect(formattedHtml({ text: '<b>*hi*</b> & #1\nnext', spans: [] })).toBe(
      '&lt;b&gt;*hi*&lt;/b&gt; &amp; #1<br>next'
    )
  })

  it('nests spans and links', () => {
    const html = formattedHtml({
      text: 'see the docs now',
      spans: [
        { kind: 'link', offset: 4, length: 8, url: 'https://example.com/?a=1&b="2"' },
        { kind: 'bold', offset: 4, length: 3 },
        { kind: 'italic', offset: 4, length: 8 }
      ]
    })
    expect(html).toBe(
      'see <a href="https://example.com/?a=1&amp;b=&quot;2&quot;"><em><strong>the</strong> docs</em></a> now'
    )
  })

  it('keeps line breaks in code as characters', () => {
    expect(formattedHtml({ text: 'a\nb', spans: [{ kind: 'pre', offset: 0, length: 3 }] })).toBe(
      '<pre>a&#10;b</pre>'
    )
  })
})

describe('storyIssueBody', () => {
  const keys = ['telegram-message:-100/1', 'telegram-album:-100/g']

  it('writes the photo, the text and the keys, and reads the keys back', () => {
    const body = storyIssueBody(
      { caption: 'c', photoFileId: 'f', body: { text: 'more', spans: [] } },
      'https://bot.example/photos/f/sig',
      keys
    )
    expect(body).toBe(
      '![](https://bot.example/photos/f/sig)\n\n<div>more</div>\n\n<!-- stories-bot:telegram-message:-100/1 telegram-album:-100/g -->'
    )
    expect(storyIssueKeys(body)).toEqual(keys)
  })

  it('finds no keys in an issue the bot did not write', () => {
    expect(storyIssueKeys('Just a story')).toEqual([])
  })
})
