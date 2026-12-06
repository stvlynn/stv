import type { ChannelPost } from './channel-post.ts'

/** A channel post for tests: an original text post in @stv_channel unless overridden. */
export function channelPost(overrides: Partial<ChannelPost> = {}): ChannelPost {
  return {
    channel: { id: -1001234567890, username: 'stv_channel', title: 'Steven’s channel' },
    messageId: 42,
    albumId: null,
    text: { text: 'Hello', spans: [] },
    content: { kind: 'text' },
    isRepost: false,
    ...overrides
  }
}
