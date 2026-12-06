import type {
  ChannelPost,
  ChannelPostContent,
  FormattedText,
  TextSpan,
  TextSpanKind
} from '../../domain/channel-post/channel-post.ts'
import type { ChannelPostEvent } from '../../application/sync-channel-post.ts'
import { isRecord } from '../../infrastructure/http.ts'

/** What an update asks of the bot; null for anything it does not handle. */
export type BotUpdate =
  | {
      readonly kind: 'channel-post'
      readonly updateId: number
      readonly event: ChannelPostEvent
      readonly post: ChannelPost
    }
  | {
      /** A press on one of the bot's buttons. */
      readonly kind: 'button'
      readonly updateId: number
      readonly callbackId: string
      readonly fromId: number
      readonly data: string
      /** The message the button is under; absent when Telegram no longer has it. */
      readonly message: { readonly chatId: number; readonly messageId: number } | null
    }
  | {
      /** `/start` in a private chat with the bot. */
      readonly kind: 'start'
      readonly updateId: number
      readonly chatId: number
      readonly fromId: number
    }

export class InvalidUpdateError extends Error {
  override readonly name = 'InvalidUpdateError'
}

/** Entity types that keep their meaning in a story; the rest show as plain text. */
const SPAN_KINDS: Record<string, TextSpanKind> = {
  bold: 'bold',
  italic: 'italic',
  underline: 'underline',
  strikethrough: 'strikethrough',
  code: 'code',
  pre: 'pre',
  blockquote: 'blockquote',
  expandable_blockquote: 'blockquote',
  text_link: 'link',
  url: 'link',
  mention: 'link'
}

/**
 * Reads a Bot API `Update`: channel posts and their edits (a post forwarded
 * from anywhere carries `forward_origin`), button presses, and `/start`.
 */
export function parseUpdate(update: unknown): BotUpdate | null {
  if (!isRecord(update)) throw new InvalidUpdateError('the update is not an object')
  const updateId = update.update_id
  if (typeof updateId !== 'number') throw new InvalidUpdateError('the update has no update_id')

  if (isRecord(update.channel_post)) {
    return {
      kind: 'channel-post',
      updateId,
      event: 'posted',
      post: parseMessage(update.channel_post)
    }
  }
  if (isRecord(update.edited_channel_post)) {
    const post = parseMessage(update.edited_channel_post)
    return { kind: 'channel-post', updateId, event: 'edited', post }
  }
  if (isRecord(update.callback_query)) return parseButton(updateId, update.callback_query)
  if (isRecord(update.message)) return parseStart(updateId, update.message)
  return null
}

function parseButton(updateId: number, query: Record<string, unknown>): BotUpdate | null {
  const { id, from, data, message } = query
  if (typeof id !== 'string' || !isRecord(from) || typeof from.id !== 'number') {
    throw new InvalidUpdateError('the button press has no id or sender')
  }
  if (typeof data !== 'string') return null
  const chat = isRecord(message) ? message.chat : undefined
  const messageId = isRecord(message) ? message.message_id : undefined
  return {
    kind: 'button',
    updateId,
    callbackId: id,
    fromId: from.id,
    data,
    message:
      isRecord(chat) && typeof chat.id === 'number' && typeof messageId === 'number'
        ? { chatId: chat.id, messageId }
        : null
  }
}

function parseStart(updateId: number, message: Record<string, unknown>): BotUpdate | null {
  const { chat, from, text } = message
  if (!isRecord(chat) || chat.type !== 'private' || typeof chat.id !== 'number') return null
  if (!isRecord(from) || typeof from.id !== 'number') return null
  if (typeof text !== 'string' || !/^\/start(?:@\w+)?(?:\s|$)/.test(text)) return null
  return { kind: 'start', updateId, chatId: chat.id, fromId: from.id }
}

function parseMessage(message: Record<string, unknown>): ChannelPost {
  const chat = message.chat
  if (!isRecord(chat) || typeof chat.id !== 'number') {
    throw new InvalidUpdateError('the post has no chat id')
  }
  if (typeof message.message_id !== 'number') {
    throw new InvalidUpdateError('the post has no message_id')
  }

  const isPhoto = Array.isArray(message.photo)
  const text = isPhoto
    ? formattedText(message.caption, message.caption_entities)
    : formattedText(message.text, message.entities)
  return {
    channel: {
      id: chat.id,
      username: typeof chat.username === 'string' ? chat.username : null,
      title: typeof chat.title === 'string' ? chat.title : ''
    },
    messageId: message.message_id,
    albumId: typeof message.media_group_id === 'string' ? message.media_group_id : null,
    text,
    content: content(message),
    isRepost: 'forward_origin' in message
  }
}

function content(message: Record<string, unknown>): ChannelPostContent {
  if (Array.isArray(message.photo)) {
    // Sizes come smallest first; the largest is the original.
    const largest: unknown = message.photo.at(-1)
    if (!isRecord(largest) || typeof largest.file_id !== 'string') {
      throw new InvalidUpdateError('the photo has no file_id')
    }
    return { kind: 'photo', fileId: largest.file_id }
  }
  return typeof message.text === 'string' ? { kind: 'text' } : { kind: 'unsupported' }
}

function formattedText(text: unknown, entities: unknown): FormattedText {
  if (typeof text !== 'string') return { text: '', spans: [] }
  const spans = Array.isArray(entities) ? entities.flatMap((entity) => span(text, entity)) : []
  return { text, spans }
}

function span(text: string, entity: unknown): TextSpan[] {
  if (!isRecord(entity) || typeof entity.type !== 'string') return []
  const kind = SPAN_KINDS[entity.type]
  const { offset, length } = entity
  if (kind === undefined || typeof offset !== 'number' || typeof length !== 'number') return []

  const base = { kind, offset, length }
  if (kind !== 'link') return [base]
  const linked = text.slice(offset, offset + length)
  const url =
    entity.type === 'text_link'
      ? entity.url
      : entity.type === 'mention'
        ? `https://t.me/${linked.replace(/^@/, '')}`
        : /^[a-z][\w+.-]*:/i.test(linked)
          ? linked
          : `https://${linked}`
  return typeof url === 'string' ? [{ ...base, url }] : []
}
