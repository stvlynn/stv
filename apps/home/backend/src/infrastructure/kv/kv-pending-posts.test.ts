import { describe, expect, it } from 'vitest'
import { channelPost } from '../../domain/channel-post/test-post.ts'
import { type KeyValueStore, KvPendingPosts } from './kv-pending-posts.ts'

function memoryKv() {
  const values = new Map<string, string>()
  const store: KeyValueStore = {
    get: async (key) => values.get(key) ?? null,
    put: async (key, value) => {
      values.set(key, value)
    },
    delete: async (key) => {
      values.delete(key)
    }
  }
  return { values, store }
}

describe('KvPendingPosts', () => {
  it('holds, finds and releases a post by its message key', async () => {
    const { values, store } = memoryKv()
    const pending = new KvPendingPosts(store)
    await pending.hold(channelPost())
    const key = 'telegram-message:-1001234567890/42'
    expect(await pending.find(key)).toEqual(channelPost())
    await pending.release(key)
    expect(await pending.find(key)).toBeNull()
    expect(values.size).toBe(0)
  })

  it('gives an album to the first post that claims it, again and again', async () => {
    const pending = new KvPendingPosts(memoryKv().store)
    expect(await pending.claimAlbum('album:g', 'm1')).toBe(true)
    expect(await pending.claimAlbum('album:g', 'm2')).toBe(false)
    expect(await pending.claimAlbum('album:g', 'm1')).toBe(true)
  })
})
