import { describe, expect, it, vi } from 'vitest'
import { memoryPending, memoryStories } from '../../application/test-doubles.ts'
import { channelPost } from '../../domain/channel-post/test-post.ts'
import { UpstreamError } from '../../domain/shared/errors.ts'
import { handlePhoto, handleWebhook, type OwnerChat } from './stories-bot.ts'

const OWNER = 777
const post = {
  update_id: 1,
  channel_post: {
    message_id: 42,
    chat: { id: -1001234567890, type: 'channel', username: 'stv_channel', title: 'Channel' },
    text: 'Hello'
  }
}

function press(data: string, from = OWNER) {
  return {
    update_id: 2,
    callback_query: {
      id: 'cb',
      from: { id: from },
      data,
      message: { message_id: 9, chat: { id: OWNER, type: 'private' } }
    }
  }
}

function webhook(body: unknown, secret = 'webhook-secret') {
  return new Request('https://bot.example/telegram', {
    method: 'POST',
    headers: { 'X-Telegram-Bot-Api-Secret-Token': secret },
    body: typeof body === 'string' ? body : JSON.stringify(body)
  })
}

function bot(mode: 'approve' | 'optimistic' = 'approve') {
  const stories = memoryStories()
  const pending = memoryPending()
  const inbox = {
    askApproval: vi.fn(async () => {}),
    announceSynced: vi.fn(async () => {}),
    showSynced: vi.fn(async () => {}),
    showWithdrawn: vi.fn(async () => {}),
    clearButtons: vi.fn(async () => {}),
    answer: vi.fn(async () => {}),
    replyToStart: vi.fn(async () => {})
  } satisfies OwnerChat
  const deps = {
    webhookSecret: 'webhook-secret',
    channel: '@stv_channel',
    mode,
    ownerId: OWNER,
    stories: stories.stories,
    pending: pending.pending,
    inbox
  }
  return { stories, pending, inbox, deps }
}

describe('handleWebhook', () => {
  vi.spyOn(console, 'info').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})

  it('rejects requests without the webhook’s secret', async () => {
    const { stories, deps } = bot('optimistic')
    expect((await handleWebhook(webhook(post, 'guess'), deps)).status).toBe(401)
    expect(stories.all.size).toBe(0)
  })

  it('asks the owner about a post in approve mode', async () => {
    const { inbox, deps } = bot('approve')
    expect((await handleWebhook(webhook(post), deps)).status).toBe(200)
    expect(inbox.askApproval).toHaveBeenCalledOnce()
  })

  it('makes a story and tells the owner in optimistic mode', async () => {
    const { stories, inbox, deps } = bot('optimistic')
    expect((await handleWebhook(webhook(post), deps)).status).toBe(200)
    expect(stories.all.size).toBe(1)
    expect(inbox.announceSynced).toHaveBeenCalledWith(expect.anything(), 1)
  })

  it('accepts a malformed update, which would fail again on every delivery', async () => {
    expect((await handleWebhook(webhook('{'), bot().deps)).status).toBe(200)
    expect((await handleWebhook(webhook({ channel_post: {} }), bot().deps)).status).toBe(200)
  })

  it('answers 502 when GitHub fails, so Telegram delivers the post again', async () => {
    const { deps } = bot('optimistic')
    const failing = {
      ...deps,
      stories: {
        ...deps.stories,
        create: async () => {
          throw new UpstreamError('github', 'down')
        }
      }
    }
    expect((await handleWebhook(webhook(post), failing)).status).toBe(502)
  })

  it('syncs an approved post and swaps its buttons for the story’s', async () => {
    const { stories, inbox, deps } = bot('approve')
    await deps.pending.hold(channelPost())
    expect((await handleWebhook(webhook(press('a:-1001234567890/42')), deps)).status).toBe(200)
    expect(stories.all.size).toBe(1)
    expect(inbox.showSynced).toHaveBeenCalledWith({ chatId: OWNER, messageId: 9 }, 1)
    expect(inbox.answer).toHaveBeenCalledWith('cb', 'synced')
  })

  it('skips a post, and says when a post is no longer waiting', async () => {
    const { stories, inbox, deps } = bot('approve')
    await deps.pending.hold(channelPost())
    await handleWebhook(webhook(press('s:-1001234567890/42')), deps)
    expect(inbox.answer).toHaveBeenLastCalledWith('cb', 'skipped')
    await handleWebhook(webhook(press('a:-1001234567890/42')), deps)
    expect(inbox.answer).toHaveBeenLastCalledWith('cb', 'gone')
    expect(stories.all.size).toBe(0)
  })

  it('undoes a story and restores it', async () => {
    const { stories, inbox, deps } = bot('optimistic')
    await handleWebhook(webhook(post), deps)
    await handleWebhook(webhook(press('u:1')), deps)
    expect(stories.all.get(1)?.open).toBe(false)
    expect(inbox.showWithdrawn).toHaveBeenCalledWith({ chatId: OWNER, messageId: 9 }, 1)
    await handleWebhook(webhook(press('r:1')), deps)
    expect(stories.all.get(1)?.open).toBe(true)
    expect(inbox.answer).toHaveBeenLastCalledWith('cb', 'restored')
  })

  it('ignores presses by anyone but the owner', async () => {
    const { stories, inbox, deps } = bot('optimistic')
    await handleWebhook(webhook(post), deps)
    await handleWebhook(webhook(press('u:1', 123)), deps)
    expect(stories.all.get(1)?.open).toBe(true)
    expect(inbox.answer).toHaveBeenCalledWith('cb', 'forbidden')
  })

  it('answers a press whose action fails, and does not ask Telegram to retry', async () => {
    const { inbox, deps } = bot('optimistic')
    const failing = {
      ...deps,
      stories: {
        ...deps.stories,
        withdraw: async () => {
          throw new UpstreamError('github', 'down')
        }
      }
    }
    expect((await handleWebhook(webhook(press('u:1')), failing)).status).toBe(200)
    expect(inbox.answer).toHaveBeenCalledWith('cb', 'failed')
  })

  it('answers /start with the mode for the owner', async () => {
    const { inbox, deps } = bot('approve')
    const start = {
      update_id: 3,
      message: {
        message_id: 1,
        chat: { id: OWNER, type: 'private' },
        from: { id: OWNER },
        text: '/start'
      }
    }
    await handleWebhook(webhook(start), deps)
    expect(inbox.replyToStart).toHaveBeenCalledWith(OWNER, OWNER, 'approve', '@stv_channel')
  })
})

describe('handlePhoto', () => {
  const photo = {
    verify: async (pathname: string) => (pathname === '/photos/f/ok' ? 'f' : null),
    download: async () => new Response('jpeg bytes')
  }

  it('serves a signed photo as a JPEG for a year', async () => {
    const response = await handlePhoto(new Request('https://bot.example/photos/f/ok'), photo)
    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toBe('image/jpeg')
    expect(response.headers.get('Cache-Control')).toContain('immutable')
    expect(await response.text()).toBe('jpeg bytes')
  })

  it('answers 404 for anything unsigned', async () => {
    const response = await handlePhoto(new Request('https://bot.example/photos/f/bad'), photo)
    expect(response.status).toBe(404)
  })
})
