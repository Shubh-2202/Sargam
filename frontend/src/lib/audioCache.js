/**
 * Audius audio cache.
 *
 * YouTube audio lives inside YouTube's iframe and cannot be read or cached, so
 * this only handles the `audius` provider (a real <audio> element fed by our
 * /music/stream/:id redirect). Prefetches the next queue track into a Blob so
 * transitions are gapless, and persists blobs in IndexedDB for repeated plays.
 *
 * Entirely best-effort: if the CDN blocks the fetch (CORS/opaque response) or
 * IndexedDB is full, nothing is cached and normal streaming is unaffected.
 */

import { endpoints } from './api'
import { blobPeek, blobGet, blobPut, revokeAllBlobs } from './mediaCache'

const MIN_BYTES = 1000
const FETCH_OPTS = { mode: 'cors', redirect: 'follow', credentials: 'omit' }

const inflight = new Map()

function cacheable(track) {
  return Boolean(track && track.id && track.provider !== 'youtube')
}

function keyOf(track) {
  return `audio:audius:${track.id}`
}

/** Synchronous cache hit (playback path); returns a blob: URL or null. */
export function getUrl(track) {
  if (!cacheable(track)) return null
  const entry = blobPeek(keyOf(track))
  return entry ? entry.url : null
}

export function prefetch(track) {
  if (!cacheable(track)) return Promise.resolve(null)
  const key = keyOf(track)

  const hot = blobPeek(key)
  if (hot) return Promise.resolve(hot)
  if (inflight.has(key)) return inflight.get(key)

  const task = (async () => {
    try {
      const res = await fetch(endpoints.streamUrl(track.id), FETCH_OPTS)
      if (!res.ok || res.type === 'opaque') return null
      const blob = await res.blob()
      if (!blob || blob.size < MIN_BYTES) return null
      return await blobPut(key, blob)
    } catch {
      return null
    } finally {
      inflight.delete(key)
    }
  })()

  inflight.set(key, task)
  return task
}

/**
 * Load cached blobs for the current/next Audius tracks into memory so the first
 * tap after a reload plays from cache instead of streaming.
 */
export async function hydrate(tracks) {
  for (const track of tracks || []) {
    if (!cacheable(track)) continue
    try {
      // eslint-disable-next-line no-await-in-loop
      await blobGet(keyOf(track))
    } catch {
      /* ignore */
    }
  }
}

/** Prefetch the upcoming track so the next transition is instant. */
export function prefetchNext(queue, index, repeat) {
  if (!Array.isArray(queue) || queue.length === 0 || index < 0) return
  let next = null
  if (index + 1 < queue.length) next = queue[index + 1]
  else if (repeat === 'all') next = queue[0]
  if (next) prefetch(next)
}

export function revokeAll() {
  revokeAllBlobs()
}

export const audioCache = {
  getUrl,
  prefetch,
  hydrate,
  prefetchNext,
  revokeAll,
}
