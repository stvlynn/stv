import {
  albumKey,
  type ChannelPost,
  isFromChannel,
  messageKey,
  type SyncMode
} from '../domain/channel-post/channel-post.ts'
import type { ChannelStoryRepository } from '../domain/channel-post/channel-story-repository.ts'
import type { OwnerInbox } from '../domain/channel-post/owner-inbox.ts'
import type { PendingPosts } from '../domain/channel-post/pending-posts.ts'
import { draftStory } from '../domain/channel-post/story-draft.ts'

/** Whether the channel just published the post or edited it. */
export type ChannelPostEvent = 'posted' | 'edited'

export type SyncOutcome =
  | {
      readonly result: 'created'
      readonly storyId: number
      /** Why telling the owner failed; the story stands either way. */
      readonly notifyError?: string
    }
  | { readonly result: 'updated'; readonly storyId: number }
  /** Held for the owner's approval, or a held post replaced by its edit. */
  | { readonly result: 'held' }
  | { readonly result: 'skipped'; readonly reason: SkipReason }

export type SkipReason =
  /** Posted in a channel other than the owner's. */
  | 'other-channel'
  /** Forwarded from somewhere else. */
  | 'repost'
  /** Neither text nor a photo (a video, a poll, a service message…). */
  | 'unsupported'
  /** Already a story: Telegram delivered the post again, or it is a later post of an album. */
  | 'already-synced'
  /** A later post of an album the owner is already asked about. */
  | 'already-pending'
  /** An edit to a post that has no open story and is not held: it expired, was skipped, or never became one. */
  | 'no-open-story'

export interface SyncChannelPostDeps {
  /** `@username` or numeric chat id of the owner's channel. */
  readonly channel: string
  readonly mode: SyncMode
  readonly stories: ChannelStoryRepository
  readonly pending: PendingPosts
  readonly inbox: OwnerInbox
}

/**
 * Handles a new or edited original post in the owner's channel. In
 * `optimistic` mode it becomes a story at once and the owner is told; in
 * `approve` mode it is held and the owner is asked. Each post becomes at
 * most one story, so a redelivered update changes nothing.
 */
export async function syncChannelPost(
  post: ChannelPost,
  event: ChannelPostEvent,
  deps: SyncChannelPostDeps
): Promise<SyncOutcome> {
  const { channel, mode, stories, pending, inbox } = deps
  if (!isFromChannel(post, channel)) return skipped('other-channel')
  if (post.isRepost) return skipped('repost')
  if (post.content.kind === 'unsupported') return skipped('unsupported')

  const message = messageKey(post)
  const album = albumKey(post)
  const keys = storyKeys(post)

  if (event === 'edited') {
    const storyId = await stories.findOpen([message])
    if (storyId !== null) {
      await stories.update(storyId, draftStory(post), keys)
      return { result: 'updated', storyId }
    }
    if ((await pending.find(message)) === null) return skipped('no-open-story')
    await pending.hold(post)
    return { result: 'held' }
  }

  if ((await stories.findOpen(keys)) !== null) return skipped('already-synced')

  if (mode === 'approve') {
    if (album !== null && !(await pending.claimAlbum(album, message))) {
      return skipped('already-pending')
    }
    await pending.hold(post)
    await inbox.askApproval(post)
    return { result: 'held' }
  }

  const storyId = await stories.create(draftStory(post), keys)
  try {
    await inbox.announceSynced(post, storyId)
    return { result: 'created', storyId }
  } catch (error) {
    // Failing here must not fail the update: Telegram would deliver it again,
    // find the story, and the owner would never hear of it either way.
    return { result: 'created', storyId, notifyError: errorMessage(error) }
  }
}

/** The keys a story made from `post` remembers. */
export function storyKeys(post: ChannelPost): string[] {
  const album = albumKey(post)
  return album === null ? [messageKey(post)] : [messageKey(post), album]
}

function skipped(reason: SkipReason): SyncOutcome {
  return { result: 'skipped', reason }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
