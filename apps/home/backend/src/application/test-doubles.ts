import type { ChannelPost } from '../domain/channel-post/channel-post.ts'
import type { ChannelStoryRepository } from '../domain/channel-post/channel-story-repository.ts'
import type { OwnerInbox } from '../domain/channel-post/owner-inbox.ts'
import type { PendingPosts } from '../domain/channel-post/pending-posts.ts'
import type { StoryDraft } from '../domain/channel-post/story-draft.ts'

/** Stories in memory, by id, with the keys each remembers and whether it is open. */
export function memoryStories() {
  const all = new Map<number, { draft: StoryDraft; keys: readonly string[]; open: boolean }>()
  const stories: ChannelStoryRepository = {
    findOpen: async (keys) =>
      [...all].find(
        ([, story]) => story.open && story.keys.some((key) => keys.includes(key))
      )?.[0] ?? null,
    create: async (draft, keys) => {
      const id = all.size + 1
      all.set(id, { draft, keys, open: true })
      return id
    },
    update: async (id, draft, keys) => {
      all.set(id, { draft, keys, open: true })
    },
    withdraw: async (id) => {
      const story = all.get(id)
      if (story) story.open = false
    },
    restore: async (id) => {
      const story = all.get(id)
      if (story) story.open = true
    }
  }
  return { all, stories }
}

/** Held posts and album claims in memory. */
export function memoryPending() {
  const held = new Map<string, ChannelPost>()
  const albums = new Map<string, string>()
  const key = (post: ChannelPost) => `telegram-message:${post.channel.id}/${post.messageId}`
  const pending: PendingPosts = {
    hold: async (post) => {
      held.set(key(post), post)
    },
    find: async (messageKey) => held.get(messageKey) ?? null,
    release: async (messageKey) => {
      held.delete(messageKey)
    },
    claimAlbum: async (album, message) => {
      const owner = albums.get(album)
      if (owner !== undefined) return owner === message
      albums.set(album, message)
      return true
    }
  }
  return { held, pending }
}

/** An inbox that records what the owner was shown. */
export function recordingInbox() {
  const asked: number[] = []
  const announced: { messageId: number; storyId: number }[] = []
  const inbox: OwnerInbox = {
    askApproval: async (post) => {
      asked.push(post.messageId)
    },
    announceSynced: async (post, storyId) => {
      announced.push({ messageId: post.messageId, storyId })
    }
  }
  return { asked, announced, inbox }
}
