'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { type LiveMoments, selectLive } from '@/entities/moment'
import { listMoments } from '../api/moments'
import { isStale } from '../lib/freshness'

/**
 * The live note and stories, once GitHub has answered; null until then.
 * `refreshIfStale` reads them again when the last answer is old enough for
 * its image links to have expired. If a request fails, what was shown stays
 * and the error is reported in the console.
 */
export function useLiveMoments() {
  const [moments, setMoments] = useState<LiveMoments | null>(null)
  const loadedAt = useRef(0)
  const mounted = useRef(true)

  const load = useCallback((force = false) => {
    listMoments(force).then(
      (list) => {
        if (!mounted.current) return
        loadedAt.current = Date.now()
        setMoments(selectLive(list, new Date()))
      },
      (error: unknown) => console.error('Could not load moments.', error)
    )
  }, [])

  useEffect(() => {
    mounted.current = true
    load()
    return () => {
      mounted.current = false
    }
  }, [load])

  const refreshIfStale = useCallback(() => {
    if (isStale(loadedAt.current, Date.now())) load(true)
  }, [load])

  return { moments, refreshIfStale }
}
