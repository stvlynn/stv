import { describe, expect, it } from 'vitest'
import { PhotoLinks } from './photo-links.ts'

describe('PhotoLinks', () => {
  const links = new PhotoLinks('https://bot.example', 'secret')

  it('verifies the links it signs', async () => {
    const url = new URL(await links.url('AgACAgQ-_9'))
    expect(url.origin).toBe('https://bot.example')
    expect(await links.verify(url.pathname)).toBe('AgACAgQ-_9')
  })

  it('rejects another file id, another key, and malformed paths', async () => {
    const { pathname } = new URL(await links.url('AgAC'))
    const signature = pathname.split('/').at(-1)
    expect(await links.verify(`/photos/AgAD/${signature}`)).toBeNull()
    expect(await new PhotoLinks('https://bot.example', 'other').verify(pathname)).toBeNull()
    expect(await links.verify('/photos/AgAC')).toBeNull()
    expect(await links.verify('/photos/AgAC/!!')).toBeNull()
    expect(await links.verify('/elsewhere')).toBeNull()
  })
})
