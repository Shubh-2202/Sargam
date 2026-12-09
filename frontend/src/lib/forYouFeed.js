import { useEffect, useState } from 'react'
import { endpoints } from './api'

const TTL_MS = 5 * 60 * 1000
let cache = { at: 0, tracks: [], personalized: false, limit: 0 }

/**
 * Personalized recommendations from the user's likes/recent plays (server
 * builds the graph from related videos and their top artists). Kept in a small
 * module cache so switching tabs doesn't refetch it.
 */
export function useForYouFeed(limit = 12) {
  const cached = cache.limit === limit && Date.now() - cache.at < TTL_MS
  const [tracks, setTracks] = useState(cached ? cache.tracks : [])
  const [loading, setLoading] = useState(!cached)
  const [personalized, setPersonalized] = useState(cached ? cache.personalized : false)

  useEffect(() => {
    if (cache.limit === limit && Date.now() - cache.at < TTL_MS) {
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
  }, [limit])

  return { tracks, loading, personalized }
}
