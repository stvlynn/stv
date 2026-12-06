import type { StoryDraft } from './story-draft.ts'

/** Port: the stories the bot made from channel posts, found by the keys they remember. */
export interface ChannelStoryRepository {
  /** The open story that remembers any of `keys`, by its moment id; null when none does. */
  findOpen(keys: readonly string[]): Promise<number | null>
  create(draft: StoryDraft, keys: readonly string[]): Promise<number>
  update(id: number, draft: StoryDraft, keys: readonly string[]): Promise<void>
  /** Takes a story off the site before its time is up. */
  withdraw(id: number): Promise<void>
  /** Puts a withdrawn story back; it still expires on its original schedule. */
  restore(id: number): Promise<void>
}
