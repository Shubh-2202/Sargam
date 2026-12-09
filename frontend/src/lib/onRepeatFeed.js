import { useEffect, useRef, useState } from 'react'
import { endpoints } from './api'
import { useRotationTick } from './useRotationTick'

/**
 * Curated "On Repeat" feed.
 *
 * The backend rotates the selection every hour from a larger aesthetic/gen-Z
 * pool; this hook caches the current response for the same hour so Home doesn't
 * refetch on every navigation. A reload after the hour picks up the new set.
 */
const TTL_MS = 60 * 60 * 1000
const STORAGE_KEY = 'sargam_on_repeat_feed_v2'

let moduleCache = null

function readStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || !Array.isArray(parsed.tracks) || parsed.tracks.length === 0) return null
    return parsed
  } catch {
    return null
  }
}

function writeStorage(snapshot) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
  } catch {
    /* private mode — memory cache still works */
  }
}

function getCache() {
  if (!moduleCache) moduleCache = readStorage()
  return moduleCache
}

function isFresh(snapshot) {
  return Boolean(snapshot && Date.now() - snapshot.at < TTL_MS)
}

export function useOnRepeatFeed() {
  const initial = getCache()
  const [tracks, setTracks] = useState(initial?.tracks || [])
  const [loading, setLoading] = useState(!initial?.tracks?.length)
  const [error, setError] = useState(null)
  const mounted = useRef(true)
  const rotationTick = useRotationTick()

  useEffect(() => {
    mounted.current = true
    const current = getCache()

    if (current?.tracks?.length && isFresh(current)) {
      setTracks(current.tracks)
      setLoading(false)
      return () => {
        mounted.current = false
      }
    }

    setLoading(true)
    endpoints
      .onRepeat({ limit: 12 })
      .then(({ data }) => {
        if (!mounted.current) return
        const next = data.tracks || []
        if (next.length > 0) {
          const snapshot = { tracks: next, at: Date.now() }
          moduleCache = snapshot
          writeStorage(snapshot)
          setTracks(next)
          setError(null)
        } else if (!current?.tracks?.length) {
          setError('No tracks are available for On Repeat right now.')
        }
      })
      .catch((err) => {
        if (mounted.current) {
          setError(err.message || 'Could not load On Repeat.')
        }
      })
      .finally(() => {
        if (mounted.current) setLoading(false)
      })

    return () => {
      mounted.current = false
    }
  }, [rotationTick])

  return { tracks, loading, error }
}
