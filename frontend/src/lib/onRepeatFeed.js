import { useEffect, useRef, useState } from 'react'
import { endpoints } from './api'
import { useRotationTick } from './useRotationTick'

/**
 * Rotating curated feeds.
 *
 * The backend picks an hourly deterministic subset from each collection's
 * aesthetic/gen-Z pool. This hook caches the current hour in localStorage so
 * navigation doesn't refetch, and refreshes after the hour or when the tab
 * becomes visible again.
 */
const TTL_MS = 60 * 60 * 1000
const caches = new Map()

function readStorage(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || !Array.isArray(parsed.tracks) || parsed.tracks.length === 0) return null
    return parsed
  } catch {
    return null
  }
}

function writeStorage(storageKey, snapshot) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(snapshot))
  } catch {
    /* private mode — memory cache still works */
  }
}

function getCache(storageKey) {
  if (!caches.has(storageKey)) caches.set(storageKey, readStorage(storageKey))
  return caches.get(storageKey)
}

function setCache(storageKey, snapshot) {
  caches.set(storageKey, snapshot)
  writeStorage(storageKey, snapshot)
}

function isFresh(snapshot) {
  return Boolean(snapshot && Date.now() - snapshot.at < TTL_MS)
}

export function useCuratedFeed({ id, limit = 12, storageKey }) {
  const initial = getCache(storageKey)
  const [tracks, setTracks] = useState(initial?.tracks || [])
  const [loading, setLoading] = useState(!initial?.tracks?.length)
  const [error, setError] = useState(null)
  const mounted = useRef(true)
  const rotationTick = useRotationTick()

  useEffect(() => {
    mounted.current = true
    const current = getCache(storageKey)

    if (current?.tracks?.length && isFresh(current)) {
      setTracks(current.tracks)
      setLoading(false)
      return () => {
        mounted.current = false
      }
    }

    setLoading(true)
    endpoints
      .curated(id, { limit })
      .then(({ data }) => {
        if (!mounted.current) return
        const next = data.tracks || []
        if (next.length > 0) {
          const snapshot = { tracks: next, at: Date.now() }
          setCache(storageKey, snapshot)
          setTracks(next)
          setError(null)
        } else if (!current?.tracks?.length) {
          setError('No tracks are available right now.')
        }
      })
      .catch((err) => {
        if (mounted.current) {
          setError(err.message || 'Could not load this collection.')
        }
      })
      .finally(() => {
        if (mounted.current) setLoading(false)
      })

    return () => {
      mounted.current = false
    }
  }, [id, limit, storageKey, rotationTick])

  return { tracks, loading, error }
}

export function useOnRepeatFeed() {
  return useCuratedFeed({
    id: 'on-repeat',
    limit: 20,
    storageKey: 'sargam_on_repeat_feed_v4',
  })
}

export function useRecommendedFeed() {
  return useCuratedFeed({
    id: 'recommended',
    limit: 20,
    storageKey: 'sargam_recommended_feed_v3',
  })
}
