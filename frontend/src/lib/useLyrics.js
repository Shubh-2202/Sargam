import { useEffect, useRef, useState } from 'react'
import { endpoints } from './api'

/**
 * Fetch lyrics for the current track.
 *
 * Lyrics are resolved by title/artist because no streaming provider exposes
 * them per id, so the lookup is keyed on the track's cleaned identity rather
 * than its id. Results are cached in a module-level map so switching back to a
 * track does not re-hit the API. A miss is a normal state, not an error.
 */

const cache = new Map()
const inflight = new Map()

function keyFor(track) {
  return `${track?.title || ''}::${track?.artist || ''}`
}

/**
 * Some providers occasionally hand back unsorted lines or millisecond times.
 * Normalize once so every lyrics surface highlights reliably.
 */
function normalizeLyrics(lyrics, duration = 0) {
  if (!lyrics) return lyrics
  const raw = Array.isArray(lyrics.syncedLyrics) ? lyrics.syncedLyrics : []
  let lines = raw
    .map((line) => ({
      ...line,
      time: Number(line?.time),
    }))
    .filter((line) => Number.isFinite(line.time) && line.time >= 0)
    .sort((a, b) => a.time - b.time)

  if (lines.length > 0) {
    const max = lines[lines.length - 1].time
    if (max > 1000 && duration > 0 && max > duration * 5) {
      lines = lines.map((line) => ({ ...line, time: line.time / 1000 }))
    }
  }

  return { ...lyrics, syncedLyrics: lines }
}

export function useLyrics(track) {
  const [state, setState] = useState({ status: 'idle', lyrics: null, error: null })
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    if (!track?.title) {
      setState({ status: 'idle', lyrics: null, error: null })
      return
    }

    const key = keyFor(track)
    if (cache.has(key)) {
      const hit = cache.get(key)
      setState({ status: hit ? 'ready' : 'empty', lyrics: hit, error: null })
      return
    }

    setState({ status: 'loading', lyrics: null, error: null })

    let request = inflight.get(key)
    if (!request) {
      request = endpoints
        .lyrics(track.title, track.artist, Math.round(track.duration || 0))
        .then(({ data }) => normalizeLyrics(data.lyrics || null, track.duration || 0))
        .finally(() => inflight.delete(key))
      inflight.set(key, request)
    }

    request
      .then((lyrics) => {
        cache.set(key, lyrics)
        if (mounted.current) {
          setState({ status: lyrics ? 'ready' : 'empty', lyrics, error: null })
        }
      })
      .catch((err) => {
        if (mounted.current) {
          setState({ status: 'error', lyrics: null, error: err.message })
        }
      })

    return () => {
      mounted.current = false
    }
  }, [track?.title, track?.artist, track?.duration])

  return state
}

/**
 * Index of the line that should be highlighted for `currentTime`.
 *
 * Synced lyrics are ordered timestamps, so this walks from the end only when
 * the playhead moved forward and falls back to a scan when the user seeks back.
 */
export function activeLineIndex(lines, currentTime, previousIndex = -1) {
  if (!lines || lines.length === 0) return -1
  const t = Number(currentTime) || 0

  if (previousIndex >= 0 && previousIndex < lines.length) {
    const current = lines[previousIndex]
    const next = lines[previousIndex + 1]
    if (t >= current.time && (!next || t < next.time)) return previousIndex
  }

  let lo = 0
  let hi = lines.length - 1
  let found = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (lines[mid].time <= t) {
      found = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
  return found
}
