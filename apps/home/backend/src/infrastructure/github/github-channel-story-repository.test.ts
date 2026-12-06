import { afterEach, describe, expect, it, vi } from 'vitest'
import { GitHubChannelStoryRepository } from './github-channel-story-repository.ts'

const repository = new GitHubChannelStoryRepository({
  repository: 'stvlynn/stv',
  author: 'stvlynn',
  token: 'token',
  photoUrl: async (fileId) => `https://bot.example/photos/${fileId}/sig`
})

function stubFetch(answer: unknown) {
  const fetch = vi.fn(async (_url: string | URL, _init?: RequestInit) => Response.json(answer))
  vi.stubGlobal('fetch', fetch)
  return fetch
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('GitHubChannelStoryRepository', () => {
  it('finds the owner’s open story that remembers a key', async () => {
    const fetch = stubFetch([
      { number: 3, body: 'A story typed by hand' },
      { number: 5, body: 'x\n\n<!-- stories-bot:telegram-message:-100/1 -->' }
    ])
    expect(await repository.findOpen(['telegram-message:-100/1'])).toBe(5)
    expect(await repository.findOpen(['telegram-message:-100/2'])).toBeNull()

    const url = new URL(String(fetch.mock.calls[0]?.[0]))
    expect(url.pathname).toBe('/repos/stvlynn/stv/issues')
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      state: 'open',
      creator: 'stvlynn',
      labels: 'story'
    })
  })

  it('opens a story issue with the photo link and the keys', async () => {
    const fetch = stubFetch({ number: 8 })
    const draft = { caption: 'Sunset', photoFileId: 'f', body: null }
    expect(await repository.create(draft, ['telegram-message:-100/1'])).toBe(8)

    const init = fetch.mock.calls[0]?.[1]
    expect(init?.method).toBe('POST')
    expect(JSON.parse(String(init?.body))).toEqual({
      title: 'Sunset',
      body: '![](https://bot.example/photos/f/sig)\n\n<!-- stories-bot:telegram-message:-100/1 -->',
      labels: ['story']
    })
  })
})
