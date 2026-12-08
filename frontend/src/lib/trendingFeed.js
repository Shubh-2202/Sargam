import { useEffect, useRef, useState } from 'react'
import { endpoints } from './api'
import { artworkCandidates } from './artwork'
import { resolveTrackArtwork } from './artworkValidation'

/**
 * Shared, time-bucketed trending feed.
 *
 * - One module-level cache means Home and Explore share results instead of
 *   firing duplicate provider calls.
 * - The cache is mirrored to localStorage so a page reload (or a return visit)
 *   inside the TTL shows the same songs instead of re-fetching and reshuffling.
 * - Stale data is kept on screen while the next fetch runs, so the UI never
 *   collapses to skeletons during a refresh.
 * - Every song is gated on its own artwork actually loading. Tracks with
 *   missing/invalid artwork are dropped, and extra results are fetched to
 *   backfill the list.
 */

export const TRENDING_TTL_MS = 45 * 60 * 1000
const STORAGE_KEY = 'sargam_trending_feed_v1'
const LIMIT = 24
const MIN_VALID = 12
const MAX_PROVIDER_LIMIT = 50
const VALIDATE_CONCURRENCY = 6

let cache = null // { tracks, fetchedAt, limit }
let inflight = null

function readStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || !Array.isArray(parsed.tracks) || !parsed.tracks.length) return null
    return parsed
  } catch {
    return null
  }
}

function writeStorage(snapshot) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
  } catch {
    /* quota / private mode — cache stays in memory only */
  }
}

function getCache() {
  if (!cache) cache = readStorage()
  return cache
}

export function isFresh(snapshot) {
  return Boolean(snapshot && Date.now() - snapshot.fetchedAt < TRENDING_TTL_MS)
}

/** De-duplicate by track id, keeping provider order. */
export function dedupeTracks(list) {
  const seen = new Set()
  const out = []
  for (const track of list || []) {
    if (track && track.id && !seen.has(track.id)) {
      seen.add(track.id)
      out.push(track)
    }
  }
  return out
}

/** Validate artwork with bounded concurrency, keeping only songs that pass. */
async function validateArtwork(tracks) {
  const results = new Array(tracks.length).fill(null)
  let cursor = 0

  async function worker() {
    for (;;) {
      const i = cursor
      cursor += 1
      if (i >= tracks.length) return
      const track = tracks[i]
      const candidates = artworkCandidates(track.artwork, track.mirrors)
      if (!candidates.length) continue
      // eslint-disable-next-line no-await-in-loop
      const url = await resolveTrackArtwork(track, candidates)
      // Keep the exact image that loaded, so the card never shows a broken one.
      if (url) results[i] = { ...track, artwork: url }
    }
  }

  const workers = Array.from(
    { length: Math.min(VALIDATE_CONCURRENCY, tracks.length) },
    () => worker()
  )
  await Promise.all(workers)
  return results.filter(Boolean)
}

async function fetchValidatedFeed({ force = false } = {}) {
  const seen = new Set()
  let valid = []

  // Pass 1: the normal page. Pass 2: a larger pull to backfill any songs
  // dropped for bad artwork, so the list still looks full.
  const passes = [
    { limit: LIMIT, force: force ? 1 : undefined },
    { limit: MAX_PROVIDER_LIMIT, force: 1 },
  ]

  for (const pass of passes) {
    // eslint-disable-next-line no-await-in-loop
    const { data } = await endpoints.trending({ limit: pass.limit, force: pass.force })
    const fresh = dedupeTracks(data.tracks || []).filter((t) => !seen.has(t.id))
    fresh.forEach((t) => seen.add(t.id))
    if (fresh.length === 0) continue

    // eslint-disable-next-line no-await-in-loop
    const kept = await validateArtwork(fresh)
    valid = dedupeTracks([...valid, ...kept])

    if (valid.length >= LIMIT) break
    if (valid.length >= MIN_VALID && pass.limit === MAX_PROVIDER_LIMIT) break
  }

  return valid
}

function fetchFeed({ force = false } = {}) {
  if (inflight) return inflight

  inflight = fetchValidatedFeed({ force })
    .then((tracks) => {
      if (!tracks.length) return getCache()
      const snapshot = { tracks, fetchedAt: Date.now(), limit: LIMIT }
      cache = snapshot
      writeStorage(snapshot)
      return snapshot
    })
    .finally(() => {
      inflight = null
    })

  return inflight
}

/**
 * `tracks` is whatever we can show right now, `refreshing` is true while a
 * background update is running, and `refresh()` forces a new provider fetch.
 * `dropTrack(id)` removes a song whose artwork failed after it was rendered.
 */
export function useTrendingFeed() {
  const initial = getCache()
  const [tracks, setTracks] = useState(initial?.tracks || [])
  const [fetchedAt, setFetchedAt] = useState(initial?.fetchedAt || 0)
  const [loading, setLoading] = useState(!initial?.tracks?.length)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState(null)
  const mounted = useRef(true)

  const load = async ({ force = false } = {}) => {
    const current = getCache()
    if (!force && isFresh(current) && current?.tracks?.length) {
      if (mounted.current) {
        setTracks(current.tracks)
        setFetchedAt(current.fetchedAt)
        setLoading(false)
      }
      return
    }

    if (current?.tracks?.length) {
      if (mounted.current) {
        setTracks(current.tracks)
        setFetchedAt(current.fetchedAt)
        setRefreshing(true)
      }
    } else if (mounted.current) {
      setLoading(true)
    }

    try {
      const snapshot = await fetchFeed({ force })
      if (!mounted.current) return
      if (snapshot?.tracks?.length) {
        setTracks(snapshot.tracks)
        setFetchedAt(snapshot.fetchedAt)
        setError(null)
      } else if (!current?.tracks?.length) {
        setError('No trending tracks with artwork are available right now.')
      }
    } catch (err) {
      if (mounted.current) {
        setError(err.message || 'Could not load trending tracks.')
        // Keep whatever is already on screen.
      }
    } finally {
      if (mounted.current) {
        setLoading(false)
        setRefreshing(false)
      }
    }
  }

  /** Remove a song whose artwork failed to load after render. */
  const dropTrack = (trackOrId) => {
    const id = typeof trackOrId === 'string' ? trackOrId : trackOrId?.id
    if (!id) return
    setTracks((prev) => {
      const next = prev.filter((t) => t.id !== id)
      const snapshot = { tracks: next, fetchedAt, limit: LIMIT }
      cache = snapshot
      writeStorage(snapshot)
      return next
    })
  }

  useEffect(() => {
    mounted.current = true
    load()

    // Refresh while the page stays open.
    const timer = setInterval(() => load(), TRENDING_TTL_MS)

    // Refresh when the user returns after a long interval (tab switch or a
    // revisit from another page).
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !isFresh(getCache())) load()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)

    return () => {
      mounted.current = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return {
    tracks,
    fetchedAt,
    loading,
    refreshing,
    error,
    dropTrack,
    refresh: () => load({ force: true }),
    retry: () => load({ force: true }),
  }
}
