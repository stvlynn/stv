import type { ChannelPost, SyncMode } from '../../domain/channel-post/channel-post.ts'
import type { OwnerInbox } from '../../domain/channel-post/owner-inbox.ts'
import { botCopy, type BotToast } from './bot-copy.ts'
import type { TelegramBotApi } from './telegram-bot-api.ts'

/** What a button press asks for: a held post by channel and message, or a story. */
export type ReviewAction =
  | { readonly kind: 'approve' | 'skip'; readonly channelId: number; readonly messageId: number }
  | { readonly kind: 'undo' | 'restore'; readonly storyId: number }

/** A message in the owner's chat. */
export interface ChatMessage {
  readonly chatId: number
  readonly messageId: number
}

type Keyboard = { inline_keyboard: Record<string, string>[][] }

/**
 * The owner's private chat. Each post the owner hears about arrives as a
 * copy of the post, with buttons under it: approve or skip a held post,
 * open or undo a story, restore a withdrawn one. Button data stays within
 * Telegram's 64 bytes: `a:<channel>/<message>`, `s:…`, `u:<story>`, `r:<story>`.
 */
export class TelegramOwnerInbox implements OwnerInbox {
  private readonly api: TelegramBotApi
  private readonly ownerId: number
  private readonly storyUrl: (storyId: number) => string

  constructor(api: TelegramBotApi, ownerId: number, storyUrl: (storyId: number) => string) {
    this.api = api
    this.ownerId = ownerId
    this.storyUrl = storyUrl
  }

  async askApproval(post: ChannelPost): Promise<void> {
    const ref = `${post.channel.id}/${post.messageId}`
    await this.copy(post, {
      inline_keyboard: [
        [
          { text: botCopy.buttons.approve, callback_data: `a:${ref}` },
          { text: botCopy.buttons.skip, callback_data: `s:${ref}` }
        ]
      ]
    })
  }

  async announceSynced(post: ChannelPost, storyId: number): Promise<void> {
    await this.copy(post, this.syncedKeyboard(storyId))
  }

  /** The buttons under a message once its post is a story, or after it was withdrawn or skipped. */
  async showSynced(message: ChatMessage, storyId: number): Promise<void> {
    await this.setKeyboard(message, this.syncedKeyboard(storyId))
  }

  async showWithdrawn(message: ChatMessage, storyId: number): Promise<void> {
    await this.setKeyboard(message, {
      inline_keyboard: [[{ text: botCopy.buttons.restore, callback_data: `r:${storyId}` }]]
    })
  }

  async clearButtons(message: ChatMessage): Promise<void> {
    await this.setKeyboard(message, { inline_keyboard: [] })
  }

  /** Answers a button press with a short notice. */
  async answer(callbackId: string, toast: BotToast): Promise<void> {
    await this.api.call('answerCallbackQuery', {
      callback_query_id: callbackId,
      text: botCopy.toasts[toast]
    })
  }

  async replyToStart(chatId: number, fromId: number, mode: SyncMode, channel: string) {
    const text =
      fromId === this.ownerId
        ? botCopy.replies.owner(mode, channel)
        : botCopy.replies.stranger(fromId)
    await this.api.call('sendMessage', { chat_id: chatId, text })
  }

  private syncedKeyboard(storyId: number): Keyboard {
    return {
      inline_keyboard: [
        [
          { text: botCopy.buttons.view(storyId), url: this.storyUrl(storyId) },
          { text: botCopy.buttons.undo, callback_data: `u:${storyId}` }
        ]
      ]
    }
  }

  private async copy(post: ChannelPost, keyboard: Keyboard): Promise<void> {
    await this.api.call('copyMessage', {
      chat_id: this.ownerId,
      from_chat_id: post.channel.id,
      message_id: post.messageId,
      reply_markup: keyboard
    })
  }

  private async setKeyboard(message: ChatMessage, keyboard: Keyboard): Promise<void> {
    await this.api.call('editMessageReplyMarkup', {
      chat_id: message.chatId,
      message_id: message.messageId,
      reply_markup: keyboard
    })
  }
}

const ACTION = /^([asur]):(?:(-?\d+)\/(\d+)|(\d+))$/

/** Reads a button's data; null for anything the bot did not put there. */
export function parseReviewAction(data: string): ReviewAction | null {
  const match = ACTION.exec(data)
  if (!match) return null
  const [, kind, channelId, messageId, storyId] = match
  if ((kind === 'a' || kind === 's') && channelId && messageId) {
    return {
      kind: kind === 'a' ? 'approve' : 'skip',
      channelId: Number(channelId),
      messageId: Number(messageId)
    }
  }
  if ((kind === 'u' || kind === 'r') && storyId) {
    return { kind: kind === 'u' ? 'undo' : 'restore', storyId: Number(storyId) }
  }
  return null
}
