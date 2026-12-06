'use client'

import { useEffect, useState } from 'react'
import type { Track } from '@/entities/playlist'
import { fetchTrack, listPlaylistEntries } from '../api/playlist'

/**
 * Loads the homepage playlist from GitHub `music` issues (sharing the request
 * with moments) and resolves each track via `/api/music/<id>`. Returns an
 * empty list until ready or when no songs are configured.
 */
export function usePlaylist(): Track[] {
  const [tracks, setTracks] = useState<Track[]>([])

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    async function load() {
      const entries = await listPlaylistEntries()
      if (!active || entries.length === 0) return

      const resolved = await Promise.all(
        entries.map((entry) => fetchTrack(entry.videoId, controller.signal))
      )
      if (!active) return
      setTracks(resolved.filter((track): track is Track => track !== null))
    }

    load().catch((error: unknown) => {
      if (active) console.error('Could not load playlist.', error)
    })

    return () => {
      active = false
      controller.abort()
    }
  }, [])

  return tracks
}
