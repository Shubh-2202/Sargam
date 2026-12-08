/**
 * Artwork validation + broken-URL registry.
 *
 * Two jobs:
 *  1. Reject obviously unusable artwork values (null / empty / non-http).
 *  2. Remember URLs that have already failed to load, so we never retry a
 *     permanently broken image (not within a session, and not across reloads).
 */

const BAD_KEY = 'sargam_bad_artwork_v1'

let badSet = null

function registry() {
  if (badSet) return badSet
  badSet = new Set()
  try {
    const raw = sessionStorage.getItem(BAD_KEY)
    if (raw) {
      const list = JSON.parse(raw)
      if (Array.isArray(list)) list.forEach((u) => typeof u === 'string' && badSet.add(u))
    }
  } catch {
    /* private mode / storage disabled */
  }
  return badSet
}

function persist() {
  try {
    sessionStorage.setItem(BAD_KEY, JSON.stringify([...registry()].slice(-300)))
  } catch {
    /* ignore */
  }
}

/** Record a URL that failed to load so it is never requested again. */
export function markArtworkBroken(url) {
  if (!url || typeof url !== 'string') return
  const set = registry()
  if (set.has(url)) return
  set.add(url)
  persist()
}

export function isArtworkBroken(url) {
  if (!url) return false
  return registry().has(url)
}

/** A value that could plausibly resolve to a real image. */
export function isPlausibleArtwork(url) {
  if (!url || typeof url !== 'string') return false
  const trimmed = url.trim()
  if (!trimmed) return false
  if (!/^https?:\/\//i.test(trimmed)) return false
  if (isArtworkBroken(trimmed)) return false
  return true
}

/**
 * Resolve true only when the image actually decodes to a real picture.
 * YouTube serves a small 120x90 grey placeholder (with a 404) for missing
 * `maxresdefault` thumbnails, so a plain onload check is not enough.
 */
export function loadArtwork(url, timeoutMs = 8000) {
  if (!isPlausibleArtwork(url)) return Promise.resolve(false)
  return new Promise((resolve) => {
    const img = new Image()
    let settled = false
    const finish = (ok) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      img.onload = null
      img.onerror = null
      if (!ok) markArtworkBroken(url)
      resolve(ok)
    }
    const timer = setTimeout(() => finish(false), timeoutMs)
    img.onload = () => {
      const w = img.naturalWidth || 0
      const h = img.naturalHeight || 0
      // Reject the YouTube "missing thumbnail" placeholder.
      const isPlaceholder = w > 0 && w <= 120 && h <= 90
      finish(w > 0 && !isPlaceholder)
    }
    img.onerror = () => finish(false)
    img.src = url
  })
}

/**
 * Return the first working URL from this track's own artwork chain, or null.
 * The chain is always derived from the track itself, so a kept image always
 * belongs to that exact song — never borrowed from another track.
 */
export async function resolveTrackArtwork(track, candidates) {
  for (const url of candidates) {
    if (!isPlausibleArtwork(url)) continue
    // eslint-disable-next-line no-await-in-loop
    if (await loadArtwork(url)) return url
  }
  return null
}
