import { describe, expect, it } from 'vitest'
import { UpstreamError } from '../../domain/shared/errors.ts'
import { toMoments, toPlaylistEntry } from './github-moment-repository.ts'

const issue = (overrides: Record<string, unknown> = {}) => ({
  number: 7,
  title: 'Obsessed with Dune',
  body_html: '<p>Part two.</p>',
  html_url: 'https://github.com/stvlynn/stv/issues/7',
  created_at: '2026-12-01T10:00:00Z',
  user: { login: 'stvlynn' },
  labels: [{ name: 'note' }, { name: 'ttl:2d' }],
  ...overrides
})

describe('toMoments', () => {
  it('maps a labelled issue to a moment that expires on its lifetime label', () => {
    expect(toMoments(issue(), 0, 'stvlynn')).toEqual([
      {
        id: 7,
        kind: 'note',
        text: 'Obsessed with Dune',
        html: '<p>Part two.</p>',
        url: 'https://github.com/stvlynn/stv/issues/7',
        createdAt: '2026-12-01T10:00:00Z',
        expiresAt: '2026-12-03T10:00:00.000Z'
      }
    ])
  })

  it('makes one moment per kind label', () => {
    const labels = [{ name: 'note' }, { name: 'story' }]
    expect(toMoments(issue({ labels }), 0, 'stvlynn').map(({ kind }) => kind)).toEqual([
      'note',
      'story'
    ])
  })

  it('skips pull requests, other authors and unlabelled issues', () => {
    expect(toMoments(issue({ pull_request: {} }), 0, 'stvlynn')).toEqual([])
    expect(toMoments(issue({ user: { login: 'someone' } }), 0, 'stvlynn')).toEqual([])
    expect(toMoments(issue({ labels: [{ name: 'bug' }] }), 0, 'stvlynn')).toEqual([])
  })

  it('reads an empty body as no text', () => {
    expect(toMoments(issue({ body_html: null }), 0, 'stvlynn')[0]?.html).toBe('')
  })

  it('rejects a payload without labels', () => {
    expect(() => toMoments(issue({ labels: undefined }), 0, 'stvlynn')).toThrow(UpstreamError)
  })
})

describe('toPlaylistEntry', () => {
  it('maps a music-labelled issue with a YouTube Music link in body_html', () => {
    const musicIssue = issue({
      number: 12,
      title: 'Hitchcock',
      labels: [{ name: 'music' }],
      body_html:
        '<p><a href="https://music.youtube.com/watch?v=t7MBzMP4OzY&amp;si=xyz">link</a></p>',
      html_url: 'https://github.com/stvlynn/stv/issues/12',
      created_at: '2026-12-06T08:00:00Z'
    })
    expect(toPlaylistEntry(musicIssue, 0, 'stvlynn')).toEqual({
      issueId: 12,
      videoId: 't7MBzMP4OzY',
      issueUrl: 'https://github.com/stvlynn/stv/issues/12',
      createdAt: '2026-12-06T08:00:00Z'
    })
  })

  it('ignores issues without the music label, without a valid link, PRs, or other authors', () => {
    const musicLabels = [{ name: 'music' }]
    expect(toPlaylistEntry(issue(), 0, 'stvlynn')).toBeNull()
    expect(
      toPlaylistEntry(issue({ labels: musicLabels, body_html: '<p>No link</p>' }), 0, 'stvlynn')
    ).toBeNull()
    expect(
      toPlaylistEntry(
        issue({
          labels: musicLabels,
          pull_request: {},
          body_html: 'https://music.youtube.com/watch?v=t7MBzMP4OzY'
        }),
        0,
        'stvlynn'
      )
    ).toBeNull()
    expect(
      toPlaylistEntry(
        issue({
          labels: musicLabels,
          user: { login: 'other' },
          body_html: 'https://music.youtube.com/watch?v=t7MBzMP4OzY'
        }),
        0,
        'stvlynn'
      )
    ).toBeNull()
  })
})
