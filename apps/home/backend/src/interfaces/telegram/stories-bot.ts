import {
  approvePost,
  restoreStory,
  skipPost,
  withdrawStory
} from '../../application/review-channel-post.ts'
import { syncChannelPost } from '../../application/sync-channel-post.ts'
import { messageKeyOf, type SyncMode } from '../../domain/channel-post/channel-post.ts'
import type { ChannelStoryRepository } from '../../domain/channel-post/channel-story-repository.ts'
import type { OwnerInbox } from '../../domain/channel-post/owner-inbox.ts'
import type { PendingPosts } from '../../domain/channel-post/pending-posts.ts'
import { UpstreamError } from '../../domain/shared/errors.ts'
import type { BotToast } from '../../infrastructure/telegram/bot-copy.ts'
import { type ChatMessage, parseReviewAction } from '../../infrastructure/telegram/owner-inbox.ts'
import { type BotUpdate, InvalidUpdateError, parseUpdate } from './telegram-update.ts'

/** Where Telegram delivers updates (`setWebhook`). */
export const WEBHOOK_PATH = '/telegram'

/** The header Telegram repeats the webhook's `secret_token` in. */
const SECRET_HEADER = 'X-Telegram-Bot-Api-Secret-Token'

/** The owner's private chat with the bot, as the webhook uses it. */
export interface OwnerChat extends OwnerInbox {
  showSynced(message: ChatMessage, storyId: number): Promise<void>
  showWithdrawn(message: ChatMessage, storyId: number): Promise<void>
  clearButtons(message: ChatMessage): Promise<void>
  answer(callbackId: string, toast: BotToast): Promise<void>
  replyToStart(chatId: number, fromId: number, mode: SyncMode, channel: string): Promise<void>
}

export interface WebhookDeps {
  readonly webhookSecret: string
  /** `@username` or numeric chat id of the owner's channel. */
  readonly channel: string
  readonly mode: SyncMode
  /** The owner's Telegram user id: only the owner's button presses count. */
  readonly ownerId: number
  readonly stories: ChannelStoryRepository
  readonly pending: PendingPosts
  readonly inbox: OwnerChat
}

/**
 * Takes one update from Telegram. A 2xx answer tells Telegram the update is
 * done; anything else makes it deliver the update again later, which is
 * safe because a post becomes at most one story.
 */
export async function handleWebhook(request: Request, deps: WebhookDeps): Promise<Response> {
  if (request.method !== 'POST') return new Response(null, { status: 405 })
  if (!sameSecret(request.headers.get(SECRET_HEADER) ?? '', deps.webhookSecret)) {
    return new Response(null, { status: 401 })
  }

  let update: BotUpdate | null
  try {
    update = parseUpdate(await request.json())
  } catch (error) {
    // A malformed update would fail again on every redelivery.
    if (!(error instanceof InvalidUpdateError) && !(error instanceof SyntaxError)) throw error
    log('warn', { event: 'update.invalid', message: error.message })
    return done()
  }
  if (update === null) return done()

  switch (update.kind) {
    case 'channel-post':
      return handlePost(update, deps)
    case 'button':
      await handleButton(update, deps)
      return done()
    case 'start':
      await deps.inbox.replyToStart(update.chatId, update.fromId, deps.mode, deps.channel)
      return done()
  }
}

async function handlePost(
  { updateId, event, post }: Extract<BotUpdate, { kind: 'channel-post' }>,
  deps: WebhookDeps
): Promise<Response> {
  const context = { updateId, chatId: post.channel.id, messageId: post.messageId, change: event }
  try {
    const outcome = await syncChannelPost(post, event, deps)
    log('notifyError' in outcome ? 'warn' : 'info', { event: 'story.sync', ...context, ...outcome })
    return done()
  } catch (error) {
    log('error', { event: 'story.sync', ...context, result: 'failed', message: message(error) })
    return new Response(null, { status: 502 })
  }
}

/**
 * A press on a button in the owner's chat. Telegram shows a spinner until
 * the press is answered, so every press gets a notice, failures included,
 * and is not delivered again.
 */
async function handleButton(
  {
    updateId,
    callbackId,
    fromId,
    data,
    message: chatMessage
  }: Extract<BotUpdate, { kind: 'button' }>,
  deps: WebhookDeps
): Promise<void> {
  const { inbox } = deps
  if (fromId !== deps.ownerId) return inbox.answer(callbackId, 'forbidden')
  const action = parseReviewAction(data)
  if (action === null) return inbox.answer(callbackId, 'failed')

  const buttons = (update: (target: ChatMessage) => Promise<void>) =>
    chatMessage === null ? Promise.resolve() : update(chatMessage)
  let toast: BotToast
  try {
    switch (action.kind) {
      case 'approve': {
        const outcome = await approvePost(messageKeyOf(action.channelId, action.messageId), deps)
        if (outcome.result === 'gone') {
          await buttons((target) => inbox.clearButtons(target))
          toast = 'gone'
        } else {
          await buttons((target) => inbox.showSynced(target, outcome.storyId))
          toast = 'synced'
        }
        break
      }
      case 'skip':
        await skipPost(messageKeyOf(action.channelId, action.messageId), deps)
        await buttons((target) => inbox.clearButtons(target))
        toast = 'skipped'
        break
      case 'undo':
        await withdrawStory(action.storyId, deps)
        await buttons((target) => inbox.showWithdrawn(target, action.storyId))
        toast = 'withdrawn'
        break
      case 'restore':
        await restoreStory(action.storyId, deps)
        await buttons((target) => inbox.showSynced(target, action.storyId))
        toast = 'restored'
        break
    }
    log('info', { event: 'owner.button', updateId, action })
  } catch (error) {
    log('error', {
      event: 'owner.button',
      updateId,
      action,
      result: 'failed',
      message: message(error)
    })
    toast = 'failed'
  }
  await inbox.answer(callbackId, toast)
}

export interface PhotoDeps {
  /** The file id a signed photo path names, or null. */
  readonly verify: (pathname: string) => Promise<string | null>
  readonly download: (fileId: string) => Promise<Response>
}

/** A year: a photo behind a file id never changes. */
const PHOTO_MAX_AGE_S = 365 * 24 * 60 * 60

/** Serves a story's photo at the signed address its issue links to. */
export async function handlePhoto(request: Request, deps: PhotoDeps): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, { status: 405 })
  }
  const fileId = await deps.verify(new URL(request.url).pathname)
  if (fileId === null) return new Response(null, { status: 404 })

  let file: Response
  try {
    file = await deps.download(fileId)
  } catch (error) {
    if (!(error instanceof UpstreamError)) throw error
    log('error', { event: 'photo.download', result: 'failed', message: error.message })
    return new Response(null, { status: 502 })
  }
  return new Response(request.method === 'HEAD' ? null : file.body, {
    headers: {
      // Telegram stores channel photos as JPEG and serves them as octet-stream.
      'Content-Type': 'image/jpeg',
      'Cache-Control': `public, max-age=${PHOTO_MAX_AGE_S}, immutable`
    }
  })
}

const done = () => new Response(null, { status: 200 })

/** Compares in time that does not depend on where the strings differ. */
function sameSecret(given: string, expected: string): boolean {
  const a = new TextEncoder().encode(given)
  const b = new TextEncoder().encode(expected)
  let difference = a.length ^ b.length
  for (let index = 0; index < b.length; index += 1) difference |= (a[index] ?? 0) ^ (b[index] ?? 0)
  return difference === 0
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function log(level: 'info' | 'warn' | 'error', entry: Record<string, unknown>): void {
  console[level](JSON.stringify({ level, ...entry }))
}
