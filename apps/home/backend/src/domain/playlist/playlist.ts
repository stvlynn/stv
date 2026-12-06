import { youtubeVideoId } from '@stv/music'

/** Label on an owner's issue that puts its YouTube Music song on the homepage playlist. */
export const MUSIC_LABEL = 'music'

/**
 * One song configured via a GitHub issue labelled `music`. Closing the issue
 * removes it from the playlist; order follows issue creation time, newest first.
 */
export interface PlaylistEntry {
  /** The issue's number, unique within the repository. */
  readonly issueId: number
  /** The YouTube video id extracted from the issue body. */
  readonly videoId: string
  /** The issue's page on GitHub. */
  readonly issueUrl: string
  /** ISO 8601 creation timestamp. */
  readonly createdAt: string
}

const URL_PATTERN = /https?:\/\/[^\s"'<>]+/g
const TRAILING_PUNCTUATION = /[.,;:!?)}\]]+$/

/**
 * The first YouTube Music or YouTube video id found in `htmlOrText`, or null
 * when none is present. Unescapes `&amp;` so links inside GitHub's rendered
 * `body_html` parse identically to plain text.
 */
export function extractPlaylistVideoId(htmlOrText: string): string | null {
  if (!htmlOrText) return null
  const decoded = htmlOrText.replaceAll('&amp;', '&')
  for (const match of decoded.matchAll(URL_PATTERN)) {
    const candidate = match[0].replace(TRAILING_PUNCTUATION, '')
    const id = youtubeVideoId(candidate)
    if (id) return id
  }
  return null
}

/**
 * Keeps the newest entry when multiple open issues point to the same video id,
 * preserving newest-first order.
 */
export function orderPlaylist(entries: readonly PlaylistEntry[]): PlaylistEntry[] {
  const sorted = [...entries].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
  const seen = new Set<string>()
  return sorted.filter((entry) => {
    if (seen.has(entry.videoId)) return false
    seen.add(entry.videoId)
    return true
  })
}
