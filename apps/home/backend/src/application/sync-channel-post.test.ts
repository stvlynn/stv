import { describe, expect, it } from 'vitest'
import type { SyncMode } from '../domain/channel-post/channel-post.ts'
import { channelPost } from '../domain/channel-post/test-post.ts'
import { syncChannelPost } from './sync-channel-post.ts'
import { memoryPending, memoryStories, recordingInbox } from './test-doubles.ts'

function bot(mode: SyncMode) {
  const stories = memoryStories()
  const pending = memoryPending()
  const inbox = recordingInbox()
  return {
    stories,
    pending,
    inbox,
    deps: {
      channel: '@stv_channel',
      mode,
      stories: stories.stories,
      pending: pending.pending,
      inbox: inbox.inbox
    }
  }
}

const skip = (reason: string) => ({ result: 'skipped', reason })

describe('syncChannelPost', () => {
  it('leaves reposts, other channels and posts without text or a photo alone', async () => {
    for (const mode of ['approve', 'optimistic'] as const) {
      const { stories, pending, inbox, deps } = bot(mode)
      const repost = channelPost({ isRepost: true })
      expect(await syncChannelPost(repost, 'posted', deps)).toEqual(skip('repost'))
      const elsewhere = channelPost({ channel: { id: -1, username: 'other', title: 'Other' } })
      expect(await syncChannelPost(elsewhere, 'posted', deps)).toEqual(skip('other-channel'))
      const video = channelPost({ content: { kind: 'unsupported' } })
      expect(await syncChannelPost(video, 'posted', deps)).toEqual(skip('unsupported'))
      expect([stories.all.size, pending.held.size, inbox.asked.length]).toEqual([0, 0, 0])
    }
  })

  describe('optimistic', () => {
    it('makes a story at once and tells the owner', async () => {
      const { stories, inbox, deps } = bot('optimistic')
      expect(await syncChannelPost(channelPost(), 'posted', deps)).toEqual({
        result: 'created',
        storyId: 1
      })
      expect(stories.all.get(1)?.draft.caption).toBe('Hello')
      expect(inbox.announced).toEqual([{ messageId: 42, storyId: 1 }])
    })

    it('keeps the story when telling the owner fails', async () => {
      const { stories, deps } = bot('optimistic')
      const inbox = {
        askApproval: async () => {},
        announceSynced: async () => {
          throw new Error('bot blocked')
        }
      }
      expect(await syncChannelPost(channelPost(), 'posted', { ...deps, inbox })).toEqual({
        result: 'created',
        storyId: 1,
        notifyError: 'bot blocked'
      })
      expect(stories.all.size).toBe(1)
    })

    it('makes one story of a post delivered twice, and of an album', async () => {
      const { stories, deps } = bot('optimistic')
      await syncChannelPost(channelPost(), 'posted', deps)
      expect(await syncChannelPost(channelPost(), 'posted', deps)).toEqual(skip('already-synced'))

      const photo = (messageId: number) =>
        channelPost({
          messageId,
          albumId: 'g1',
          content: { kind: 'photo', fileId: `f${messageId}` }
        })
      await syncChannelPost(photo(50), 'posted', deps)
      expect(await syncChannelPost(photo(51), 'posted', deps)).toEqual(skip('already-synced'))
      expect(stories.all.size).toBe(2)
    })

    it('follows an edit while the story is open, and ignores one after it is withdrawn', async () => {
      const { stories, deps } = bot('optimistic')
      await syncChannelPost(channelPost(), 'posted', deps)
      const edited = channelPost({ text: { text: 'Hello again', spans: [] } })
      expect(await syncChannelPost(edited, 'edited', deps)).toEqual({
        result: 'updated',
        storyId: 1
      })
      expect(stories.all.get(1)?.draft.caption).toBe('Hello again')

      await deps.stories.withdraw(1)
      expect(await syncChannelPost(edited, 'edited', deps)).toEqual(skip('no-open-story'))
    })
  })

  describe('approve', () => {
    it('holds the post and asks the owner, without making a story', async () => {
      const { stories, pending, inbox, deps } = bot('approve')
      expect(await syncChannelPost(channelPost(), 'posted', deps)).toEqual({ result: 'held' })
      expect(pending.held.has('telegram-message:-1001234567890/42')).toBe(true)
      expect(inbox.asked).toEqual([42])
      expect(stories.all.size).toBe(0)
    })

    it('asks once per album, and again when its first post is delivered twice', async () => {
      const { inbox, deps } = bot('approve')
      const photo = (messageId: number) =>
        channelPost({
          messageId,
          albumId: 'g1',
          content: { kind: 'photo', fileId: `f${messageId}` }
        })
      await syncChannelPost(photo(50), 'posted', deps)
      expect(await syncChannelPost(photo(51), 'posted', deps)).toEqual(skip('already-pending'))
      expect(await syncChannelPost(photo(50), 'posted', deps)).toEqual({ result: 'held' })
      expect(inbox.asked).toEqual([50, 50])
    })

    it('keeps the latest edit of a held post', async () => {
      const { pending, deps } = bot('approve')
      await syncChannelPost(channelPost(), 'posted', deps)
      const edited = channelPost({ text: { text: 'Hello again', spans: [] } })
      expect(await syncChannelPost(edited, 'edited', deps)).toEqual({ result: 'held' })
      expect(pending.held.get('telegram-message:-1001234567890/42')?.text.text).toBe('Hello again')
      expect(await syncChannelPost(channelPost({ messageId: 7 }), 'edited', deps)).toEqual(
        skip('no-open-story')
      )
    })
  })
})
