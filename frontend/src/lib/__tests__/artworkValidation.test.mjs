/**
 * Artwork validation tests.
 * Run: node --test client/src/lib/__tests__/artworkValidation.test.mjs
 *
 * Covers the three required cases: valid artwork, missing artwork, and
 * broken/unreachable artwork URLs.
 */

import test from 'node:test'
import assert from 'node:assert/strict'

// --- Minimal browser globals so the module can run under Node -------------
const storage = new Map()
globalThis.sessionStorage = {
  getItem: (k) => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: (k) => storage.delete(k),
}

// Fake Image: decides load/error from the URL, mimicking the real CDN.
const TRUTH = {
  valid: { w: 1280, h: 720, ok: true },
  placeholder: { w: 120, h: 90, ok: true }, // YouTube missing-maxres stub
  broken: { w: 0, h: 0, ok: false },
  notfound: { w: 0, h: 0, ok: false },
}

function classify(url) {
  if (url.includes('missing')) return TRUTH.notfound
  if (url.includes('placeholder')) return TRUTH.placeholder
  if (url.includes('broken')) return TRUTH.broken
  return TRUTH.valid
}

globalThis.Image = class {
  constructor() {
    this.naturalWidth = 0
    this.naturalHeight = 0
    this.onload = null
    this.onerror = null
  }
  set src(value) {
    this._src = value
    const t = classify(value)
    setTimeout(() => {
      if (t.ok) {
        this.naturalWidth = t.w
        this.naturalHeight = t.h
        this.onload?.()
      } else {
        this.onerror?.()
      }
    }, 0)
  }
  get src() {
    return this._src
  }
}

const {
  isPlausibleArtwork,
  isArtworkBroken,
  markArtworkBroken,
  loadArtwork,
  resolveTrackArtwork,
} = await import('../artworkValidation.js')

const { artworkCandidates } = await import('../artwork.js')

test('rejects null, empty and non-http artwork values', () => {
  assert.equal(isPlausibleArtwork(null), false)
  assert.equal(isPlausibleArtwork(''), false)
  assert.equal(isPlausibleArtwork('   '), false)
  assert.equal(isPlausibleArtwork('not-a-url'), false)
  assert.equal(isPlausibleArtwork('/images/local.jpg'), false)
  assert.equal(isPlausibleArtwork('https://i.ytimg.com/vi/abc/maxresdefault.jpg'), true)
})

test('valid artwork URL loads successfully', async () => {
  const url = 'https://i.ytimg.com/vi/goodVid/maxresdefault.jpg'
  assert.equal(await loadArtwork(url), true)
  assert.equal(isArtworkBroken(url), false)
})

test('broken artwork URL fails and is remembered', async () => {
  const url = 'https://i.ytimg.com/vi/brokenVid/maxresdefault.jpg'
  assert.equal(await loadArtwork(url), false)
  assert.equal(isArtworkBroken(url), true)
  // A permanently broken URL must never be retried.
  assert.equal(isPlausibleArtwork(url), false)
})

test('unreachable (404) artwork URL fails', async () => {
  const url = 'https://i.ytimg.com/vi/missingVid/maxresdefault.jpg'
  assert.equal(await loadArtwork(url), false)
  assert.equal(isArtworkBroken(url), true)
})

test('YouTube 120x90 placeholder is treated as missing artwork', async () => {
  const url = 'https://i.ytimg.com/vi/placeholderVid/maxresdefault.jpg'
  assert.equal(await loadArtwork(url), false)
})

test('track with no artwork resolves to null', async () => {
  const track = { id: 'a', artwork: '', mirrors: [] }
  const candidates = artworkCandidates(track.artwork, track.mirrors)
  assert.equal(candidates.length, 0)
  assert.equal(await resolveTrackArtwork(track, candidates), null)
})

test('track falls back to its own working thumbnail quality', async () => {
  // YouTube chain: maxres (marked broken) -> sd -> hq.
  markArtworkBroken('https://i.ytimg.com/vi/fallbackVid/maxresdefault.jpg')
  const track = {
    id: 'b',
    artwork: 'https://i.ytimg.com/vi/fallbackVid/maxresdefault.jpg',
    mirrors: [],
  }
  const candidates = artworkCandidates(track.artwork, track.mirrors)
  const resolved = await resolveTrackArtwork(track, candidates)
  // maxres was marked broken, so the next working quality (sd) is used.
  assert.equal(resolved, 'https://i.ytimg.com/vi/fallbackVid/sddefault.jpg')
})

test('resolved artwork always belongs to the same track id', async () => {
  const track = { id: 'ownVid', artwork: 'https://i.ytimg.com/vi/ownVid/maxresdefault.jpg', mirrors: [] }
  const resolved = await resolveTrackArtwork(track, artworkCandidates(track.artwork, track.mirrors))
  assert.ok(resolved.includes(track.id), 'artwork URL must contain the track id')
})
