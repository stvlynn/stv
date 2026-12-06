/**
 * A post in the owner's Telegram channel, which the stories bot turns into a
 * story (a `story` moment, see ../moment/moment.ts). Only the owner's own
 * words and photos become stories: a post forwarded from somewhere else is a
 * repost and stays in the channel.
 */

/** Text with its formatting, as offsets into `text` in UTF-16 code units. */
export interface FormattedText {
  readonly text: string
  readonly spans: readonly TextSpan[]
}

export type TextSpanKind =
  | 'bold'
  | 'italic'
  | 'underline'
  | 'strikethrough'
  | 'code'
  | 'pre'
  | 'blockquote'
  | 'link'

/** A formatted run. Two spans that share characters nest; they never cross. */
export interface TextSpan {
  readonly kind: TextSpanKind
  readonly offset: number
  readonly length: number
  /** Where a `link` goes. */
  readonly url?: string
}

/** What a post shows: words alone, a photo with an optional caption, or something a story cannot. */
export type ChannelPostContent =
  | { readonly kind: 'text' }
  | { readonly kind: 'photo'; readonly fileId: string }
  | { readonly kind: 'unsupported' }

export interface ChannelPost {
  readonly channel: {
    /** Telegram's numeric chat id (`-100…`). */
    readonly id: number
    /** The public `@username`, without the `@`; none for a private channel. */
    readonly username: string | null
    readonly title: string
  }
  readonly messageId: number
  /** Posts sent together as an album share it. */
  readonly albumId: string | null
  /** The message's text, or the photo's caption; empty without one. */
  readonly text: FormattedText
  readonly content: ChannelPostContent
  /** Forwarded from another chat or person. */
  readonly isRepost: boolean
}

/**
 * The channel whose posts become stories, as `@username` or as a numeric
 * chat id. Anyone can add the bot to their own channel, so every other
 * channel is ignored.
 */
export function isFromChannel(post: ChannelPost, channel: string): boolean {
  if (channel.startsWith('@')) {
    return post.channel.username?.toLowerCase() === channel.slice(1).toLowerCase()
  }
  return String(post.channel.id) === channel
}

/**
 * The keys a story remembers its post by: the message, and the album it was
 * sent in. One album makes one story, from its first post.
 */
export function messageKey(post: ChannelPost): string {
  return messageKeyOf(post.channel.id, post.messageId)
}

export function messageKeyOf(channelId: number, messageId: number): string {
  return `telegram-message:${channelId}/${messageId}`
}

export function albumKey(post: ChannelPost): string | null {
  return post.albumId === null ? null : `telegram-album:${post.channel.id}/${post.albumId}`
}

/** `text[start, end)` with the spans that fall in it, moved to the new origin. */
export function sliceText(source: FormattedText, start: number, end: number): FormattedText {
  const spans = source.spans.flatMap((span) => {
    const from = Math.max(span.offset, start)
    const to = Math.min(span.offset + span.length, end)
    return to > from ? [{ ...span, offset: from - start, length: to - from }] : []
  })
  return { text: source.text.slice(start, end), spans }
}

/** The text without surrounding whitespace, spans kept in place. */
export function trimText(source: FormattedText): FormattedText {
  const start = source.text.length - source.text.trimStart().length
  const end = source.text.trimEnd().length
  return end > start ? sliceText(source, start, end) : { text: '', spans: [] }
}

/**
 * How a post reaches the stories. `approve`: the bot holds it and asks the
 * owner in a private chat first. `optimistic`: it becomes a story at once,
 * and the owner is told, with a way to take it back.
 */
export type SyncMode = 'approve' | 'optimistic'

export const SYNC_MODES: readonly SyncMode[] = ['approve', 'optimistic']
