import type { ChannelStoryRepository } from '../domain/channel-post/channel-story-repository.ts'
import type { PendingPosts } from '../domain/channel-post/pending-posts.ts'
import { draftStory } from '../domain/channel-post/story-draft.ts'
import { storyKeys } from './sync-channel-post.ts'

export interface ReviewDeps {
  readonly stories: ChannelStoryRepository
  readonly pending: PendingPosts
}

/** `gone`: the post is no longer held (skipped, approved elsewhere, or held too long). */
export type ApproveOutcome =
  | { readonly result: 'synced'; readonly storyId: number }
  | { readonly result: 'gone' }

/**
 * The owner approved a held post: it becomes a story, in its latest edit.
 * The post is released only once the story exists, so a failure can be
 * retried; approving twice finds the story instead of making another.
 */
export async function approvePost(messageKey: string, deps: ReviewDeps): Promise<ApproveOutcome> {
  const post = await deps.pending.find(messageKey)
  if (post === null) return { result: 'gone' }

  const keys = storyKeys(post)
  const storyId =
    (await deps.stories.findOpen(keys)) ?? (await deps.stories.create(draftStory(post), keys))
  await deps.pending.release(messageKey)
  return { result: 'synced', storyId }
}

/** The owner turned a held post down: it stays in the channel only. */
export async function skipPost(messageKey: string, deps: ReviewDeps): Promise<void> {
  await deps.pending.release(messageKey)
}

/** Undo: the owner takes a story back. */
export async function withdrawStory(storyId: number, deps: ReviewDeps): Promise<void> {
  await deps.stories.withdraw(storyId)
}

/** Undoes a withdrawal. */
export async function restoreStory(storyId: number, deps: ReviewDeps): Promise<void> {
  await deps.stories.restore(storyId)
}
