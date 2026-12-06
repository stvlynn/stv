import { describe, expect, it } from 'vitest'
import { channelPost } from '../domain/channel-post/test-post.ts'
import { approvePost, restoreStory, skipPost, withdrawStory } from './review-channel-post.ts'
import { memoryPending, memoryStories } from './test-doubles.ts'

const KEY = 'telegram-message:-1001234567890/42'

function review() {
  const stories = memoryStories()
  const pending = memoryPending()
  return { stories, pending, deps: { stories: stories.stories, pending: pending.pending } }
}

describe('reviewing posts', () => {
  it('makes an approved post a story and lets it go', async () => {
    const { stories, pending, deps } = review()
    await deps.pending.hold(channelPost())
    expect(await approvePost(KEY, deps)).toEqual({ result: 'synced', storyId: 1 })
    expect(stories.all.get(1)?.draft.caption).toBe('Hello')
    expect(pending.held.size).toBe(0)
    expect(await approvePost(KEY, deps)).toEqual({ result: 'gone' })
  })

  it('keeps a post held when making its story fails, and makes one story on retry', async () => {
    const { stories, pending, deps } = review()
    await deps.pending.hold(channelPost())
    const failing = {
      ...deps,
      stories: {
        ...deps.stories,
        create: async () => {
          throw new Error('GitHub is down')
        }
      }
    }
    await expect(approvePost(KEY, failing)).rejects.toThrow('GitHub is down')
    expect(pending.held.size).toBe(1)
    await approvePost(KEY, deps)
    expect(stories.all.size).toBe(1)
  })

  it('lets a skipped post go without a story', async () => {
    const { stories, pending, deps } = review()
    await deps.pending.hold(channelPost())
    await skipPost(KEY, deps)
    expect([stories.all.size, pending.held.size]).toEqual([0, 0])
  })

  it('withdraws a story and restores it', async () => {
    const { stories, deps } = review()
    const id = await deps.stories.create({ caption: 'c', photoFileId: null, body: null }, [KEY])
    await withdrawStory(id, deps)
    expect(stories.all.get(id)?.open).toBe(false)
    await restoreStory(id, deps)
    expect(stories.all.get(id)?.open).toBe(true)
  })
})
