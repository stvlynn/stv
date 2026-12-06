import { describe, expect, it } from 'vitest'
import { extractPlaylistVideoId, orderPlaylist, type PlaylistEntry } from './playlist.ts'

describe('extractPlaylistVideoId', () => {
  it('reads a YouTube Music link from GitHub rendered HTML', () => {
    const html =
      '<p><a href="https://music.youtube.com/watch?v=t7MBzMP4OzY&amp;si=abc" rel="nofollow">https://music.youtube.com/watch?v=t7MBzMP4OzY&amp;si=abc</a></p>'
    expect(extractPlaylistVideoId(html)).toBe('t7MBzMP4OzY')
  })

  it('reads plain YouTube and short links and ignores trailing punctuation', () => {
    expect(extractPlaylistVideoId('Listen: https://youtu.be/lYBUbBu4W08.')).toBe('lYBUbBu4W08')
    expect(extractPlaylistVideoId('https://www.youtube.com/watch?v=lYBUbBu4W08)')).toBe(
      'lYBUbBu4W08'
    )
  })

  it('skips non-YouTube links and returns the first valid video id', () => {
    const html =
      '<p>See <a href="https://example.com">example</a> and <a href="https://music.youtube.com/watch?v=t7MBzMP4OzY">song</a>.</p>'
    expect(extractPlaylistVideoId(html)).toBe('t7MBzMP4OzY')
  })

  it('returns null when no valid YouTube video link is present', () => {
    expect(extractPlaylistVideoId('')).toBeNull()
    expect(extractPlaylistVideoId('<p>Just a note</p>')).toBeNull()
    expect(extractPlaylistVideoId('https://music.youtube.com/playlist?list=PL123')).toBeNull()
  })
})

describe('orderPlaylist', () => {
  const entry = (issueId: number, videoId: string, createdAt: string): PlaylistEntry => ({
    issueId,
    videoId,
    issueUrl: `https://github.com/stvlynn/stv/issues/${issueId}`,
    createdAt
  })

  it('sorts newest first and drops duplicate video ids keeping the newest', () => {
    const ordered = orderPlaylist([
      entry(1, 'aaaaaaaaaaa', '2026-12-01T10:00:00Z'),
      entry(3, 'bbbbbbbbbbb', '2026-12-03T10:00:00Z'),
      entry(2, 'aaaaaaaaaaa', '2026-12-02T10:00:00Z')
    ])
    expect(ordered.map((item) => [item.issueId, item.videoId])).toEqual([
      [3, 'bbbbbbbbbbb'],
      [2, 'aaaaaaaaaaa']
    ])
  })
})
