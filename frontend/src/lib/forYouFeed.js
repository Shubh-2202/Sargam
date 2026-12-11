import { useEffect, useState } from 'react'
import { endpoints } from './api'
import { useAuthStore } from '../store/authStore'

const TTL_MS = 5 * 60 * 1000
// Keyed by user id so a logout/login cannot serve the previous account's
// personalized feed from this module-level cache.
let cache = { at: 0, tracks: [], personalized: false, limit: 0, userId: null }

/**
 * Personalized recommendations from the user's likes/recent plays (server
 * builds the graph from related videos and their top artists). Kept in a small
 * module cache so switching tabs doesn't refetch it.
 */
export function useForYouFeed(limit = 12) {
  const userId = useAuthStore((s) => s.user?.id || null)
  const fresh =
    cache.userId === userId && cache.limit === limit && Date.now() - cache.at < TTL_MS
  const [tracks, setTracks] = useState(fresh ? cache.tracks : [])
  const [loading, setLoading] = useState(!fresh)
  const [personalized, setPersonalized] = useState(fresh ? cache.personalized : false)

  useEffect(() => {
    if (cache.userId === userId && cache.limit === limit && Date.now() - cache.at < TTL_MS) {
      setTracks(cache.tracks)
      setPersonalized(cache.personalized)
      setLoading(false)
      return
    }
    let alive = true
    setLoading(true)
    endpoints
      .forYou({ limit })
      .then(({ data }) => {
        if (!alive) return
        const next = data.tracks || []
        cache = {
          at: Date.now(),
          tracks: next,
          personalized: Boolean(data.personalized),
          limit,
          userId,
        }
        setTracks(next)
        setPersonalized(Boolean(data.personalized))
      })
      .catch(() => {
        if (alive) setTracks([])
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [limit, userId])

  return { tracks, loading, personalized }
}
