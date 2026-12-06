import { type ChannelPost, messageKey } from '../../domain/channel-post/channel-post.ts'
import type { PendingPosts } from '../../domain/channel-post/pending-posts.ts'

/** The part of a Workers KV namespace this adapter uses. */
export interface KeyValueStore {
  get(key: string): Promise<string | null>
  put(key: string, value: string, options: { expirationTtl: number }): Promise<void>
  delete(key: string): Promise<void>
}

const DAY_S = 24 * 60 * 60
/** How long a post waits for the owner; after that it is let go. */
const PENDING_TTL_S = 7 * DAY_S
/** Long enough for every post of an album to arrive. */
const ALBUM_TTL_S = DAY_S

/**
 * Held posts in Workers KV, as JSON under `pending:<message key>`, and album
 * claims under `album:<album key>`. Only the bot writes them.
 */
export class KvPendingPosts implements PendingPosts {
  private readonly store: KeyValueStore

  constructor(store: KeyValueStore) {
    this.store = store
  }

  async hold(post: ChannelPost): Promise<void> {
    await this.store.put(`pending:${messageKey(post)}`, JSON.stringify(post), {
      expirationTtl: PENDING_TTL_S
    })
  }

  async find(messageKey: string): Promise<ChannelPost | null> {
    const value = await this.store.get(`pending:${messageKey}`)
    // Written by `hold` from a ChannelPost; nothing else writes these keys.
    return value === null ? null : (JSON.parse(value) as ChannelPost)
  }

  async release(messageKey: string): Promise<void> {
    await this.store.delete(`pending:${messageKey}`)
  }

  async claimAlbum(albumKey: string, messageKey: string): Promise<boolean> {
    const key = `album:${albumKey}`
    const owner = await this.store.get(key)
    if (owner !== null) return owner === messageKey
    await this.store.put(key, messageKey, { expirationTtl: ALBUM_TTL_S })
    return true
  }
}
