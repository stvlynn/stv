import { describe, expect, it } from 'vitest'
import { albumKey, isFromChannel, messageKey, sliceText, trimText } from './channel-post.ts'
import { CAPTION_MAX_LENGTH, draftStory } from './story-draft.ts'
import { channelPost } from './test-post.ts'

describe('draftStory', () => {
  it('captions a one-line post with the line and adds no body', () => {
    expect(draftStory(channelPost({ text: { text: '  Coffee time  ', spans: [] } }))).toEqual({
      caption: 'Coffee time',
      photoFileId: null,
      body: null
    })
  })

  it('puts the lines after the first in the body, with their formatting', () => {
    const text = {
      text: 'Title\n\nSome *bold* words',
      spans: [{ kind: 'bold' as const, offset: 12, length: 6 }]
    }
    expect(draftStory(channelPost({ text }))).toEqual({
      caption: 'Title',
      photoFileId: null,
      body: { text: 'Some *bold* words', spans: [{ kind: 'bold', offset: 5, length: 6 }] }
    })
  })

  it('captions a photo without a caption with the channel’s name', () => {
    const post = channelPost({
      text: { text: '', spans: [] },
      content: { kind: 'photo', fileId: 'AgAD' }
    })
    expect(draftStory(post)).toEqual({
      caption: 'Steven’s channel',
      photoFileId: 'AgAD',
      body: null
    })
  })

  it('cuts a first line too long for a caption and keeps the whole text in the body', () => {
    const line = '😀'.repeat(CAPTION_MAX_LENGTH + 10)
    const draft = draftStory(channelPost({ text: { text: line, spans: [] } }))
    expect(Array.from(draft.caption)).toHaveLength(CAPTION_MAX_LENGTH)
    expect(draft.caption.endsWith('😀…')).toBe(true)
    expect(draft.body?.text).toBe(line)
  })
})

describe('formatted text', () => {
  const text = { text: '  ab cd  ', spans: [{ kind: 'italic' as const, offset: 2, length: 5 }] }

  it('trims whitespace and keeps spans on the same characters', () => {
    expect(trimText(text)).toEqual({
      text: 'ab cd',
      spans: [{ kind: 'italic', offset: 0, length: 5 }]
    })
  })

  it('clips spans to a slice and drops the ones outside it', () => {
    expect(sliceText(text, 5, 9)).toEqual({
      text: 'cd  ',
      spans: [{ kind: 'italic', offset: 0, length: 2 }]
    })
    expect(sliceText(text, 7, 9).spans).toEqual([])
  })
})

describe('channel posts', () => {
  it('matches the owner’s channel by username, ignoring case, or by chat id', () => {
    expect(isFromChannel(channelPost(), '@STV_channel')).toBe(true)
    expect(isFromChannel(channelPost(), '-1001234567890')).toBe(true)
    expect(isFromChannel(channelPost(), '@someone_else')).toBe(false)
    const unnamed = channelPost({ channel: { id: -100, username: null, title: '' } })
    expect(isFromChannel(unnamed, '@stv_channel')).toBe(false)
  })

  it('keys a post by its message and by its album', () => {
    expect(messageKey(channelPost())).toBe('telegram-message:-1001234567890/42')
    expect(albumKey(channelPost())).toBeNull()
    expect(albumKey(channelPost({ albumId: '1357' }))).toBe('telegram-album:-1001234567890/1357')
  })
})
