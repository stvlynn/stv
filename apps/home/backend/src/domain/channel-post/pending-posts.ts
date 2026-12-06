import type { ChannelPost } from './channel-post.ts'

/** Port: posts held for the owner's approval, by message key. */
export interface PendingPosts {
  /** Holds the post, replacing an earlier version of it. */
  hold(post: ChannelPost): Promise<void>
  find(messageKey: string): Promise<ChannelPost | null>
  release(messageKey: string): Promise<void>
  /**
   * Claims an album for one of its posts, so the album is asked about once.
   * True for the first post to claim it, and again for that same post.
   */
  claimAlbum(albumKey: string, messageKey: string): Promise<boolean>
}
