import { afterEach, describe, expect, it, vi } from 'vitest'
import { channelPost } from '../../domain/channel-post/test-post.ts'
import { parseReviewAction, TelegramOwnerInbox } from './owner-inbox.ts'
import { TelegramBotApi } from './telegram-bot-api.ts'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('parseReviewAction', () => {
  it('reads the buttons the bot puts under a message', () => {
    expect(parseReviewAction('a:-100123/42')).toEqual({
      kind: 'approve',
      channelId: -100123,
      messageId: 42
    })
    expect(parseReviewAction('s:-100123/42')).toMatchObject({ kind: 'skip' })
    expect(parseReviewAction('u:7')).toEqual({ kind: 'undo', storyId: 7 })
    expect(parseReviewAction('r:7')).toEqual({ kind: 'restore', storyId: 7 })
  })

  it('rejects anything else', () => {
    for (const data of ['', 'x:1', 'a:7', 'u:-100/1', 'u:7;rm']) {
      expect(parseReviewAction(data)).toBeNull()
    }
  })
})

describe('TelegramOwnerInbox', () => {
  it('copies a held post to the owner with Sync and Skip', async () => {
    const fetch = vi.fn(async (_url: string | URL, _init?: RequestInit) =>
      Response.json({ ok: true, result: { message_id: 9 } })
    )
    vi.stubGlobal('fetch', fetch)
    const inbox = new TelegramOwnerInbox(new TelegramBotApi('t'), 777, (id) => `https://x/${id}`)
    await inbox.askApproval(channelPost())

    expect(String(fetch.mock.calls[0]?.[0])).toBe('https://api.telegram.org/bott/copyMessage')
    const body = JSON.parse(String(fetch.mock.calls[0]?.[1]?.body))
    expect(body).toMatchObject({ chat_id: 777, from_chat_id: -1001234567890, message_id: 42 })
    expect(
      body.reply_markup.inline_keyboard[0].map(
        (button: { callback_data: string }) => button.callback_data
      )
    ).toEqual(['a:-1001234567890/42', 's:-1001234567890/42'])
  })

  it('reports Telegram’s error without the token', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json(
        { ok: false, description: 'Forbidden: bot was blocked by the user' },
        { status: 403 }
      )
    )
    const inbox = new TelegramOwnerInbox(new TelegramBotApi('secret-token'), 777, String)
    const failure = inbox.announceSynced(channelPost(), 1)
    await expect(failure).rejects.toThrow(
      'copyMessage failed: Forbidden: bot was blocked by the user'
    )
    await expect(failure).rejects.not.toThrow('secret-token')
  })
})
