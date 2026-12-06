import type { ChannelPost } from './channel-post.ts'

/** Port: the owner's private chat with the bot. */
export interface OwnerInbox {
  /** Shows the owner a held post and asks whether it becomes a story. */
  askApproval(post: ChannelPost): Promise<void>
  /** Tells the owner a post became a story, with a way to take it back. */
  announceSynced(post: ChannelPost, storyId: number): Promise<void>
}
