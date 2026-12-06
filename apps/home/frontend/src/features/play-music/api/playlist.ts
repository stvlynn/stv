import type { PlaylistEntry, Track } from '@/entities/playlist'
import { loadOwnerIssues } from '@/shared/api'

interface TrackEnvelope {
  success?: boolean
  data?: { track?: Track }
}

/**
 * The owner's open `music` issues, newest first, sharing the single GitHub
 * request with moments (`view-stories`).
 */
export async function listPlaylistEntries(): Promise<PlaylistEntry[]> {
  const { playlist } = await loadOwnerIssues()
  return playlist
}

/**
 * Resolves a YouTube video id into a `Track` (title, artist, duration, cover,
 * synced lyrics) via the site's Worker endpoint `/api/music/<id>`.
 */
export async function fetchTrack(videoId: string, signal?: AbortSignal): Promise<Track | null> {
  try {
    const response = await fetch(`/api/music/${encodeURIComponent(videoId)}`, {
      headers: { Accept: 'application/json' },
      signal
    })
    if (!response.ok) return null
    const envelope = (await response.json()) as TrackEnvelope
    return envelope.success && envelope.data?.track ? envelope.data.track : null
  } catch {
    return null
  }
}
