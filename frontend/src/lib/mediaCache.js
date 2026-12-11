/**
 * Device media cache.
 *
 * Two layers over one IndexedDB database:
 *   - `kv`    small JSON payloads (API responses, the last queue snapshot)
 *   - `blobs` cached audio bytes (Audius only)
 *
 * Everything is best-effort. If IndexedDB is unavailable, full, or throws,
 * calls degrade to a memory-only cache and ultimately to the network, so the
 * app behaves exactly as before. Nothing here touches playback directly.
 */

const DB_NAME = 'sargam-media-v1'
const DB_VERSION = 1
const KV = 'kv'
const BLOBS = 'blobs'

const MEM_MAX = 200
const KV_MAX = 500
const KV_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000
export const BLOB_CAP_BYTES = 150 * 1024 * 1024

let dbPromise = null
let initPromise = null

const mem = new Map()
const memBlobs = new Map()
let memBlobBytes = 0

function openDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(KV)) db.createObjectStore(KV, { keyPath: 'key' })
        if (!db.objectStoreNames.contains(BLOBS)) db.createObjectStore(BLOBS, { keyPath: 'key' })
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
      req.onblocked = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
  return dbPromise
}

function idbGet(store, key) {
  return openDb().then((db) => {
    if (!db) return null
    return new Promise((resolve) => {
      try {
        const req = db.transaction(store, 'readonly').objectStore(store).get(key)
        req.onsuccess = () => resolve(req.result || null)
        req.onerror = () => resolve(null)
      } catch {
        resolve(null)
      }
    })
  })
}

function idbPut(store, value) {
  return openDb().then((db) => {
    if (!db) return false
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(store, 'readwrite')
        tx.objectStore(store).put(value)
        tx.oncomplete = () => resolve(true)
        tx.onerror = () => resolve(false)
        tx.onabort = () => resolve(false)
      } catch {
        resolve(false)
      }
    })
  })
}

function idbDelete(store, key) {
  return openDb().then((db) => {
    if (!db) return false
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(store, 'readwrite')
        tx.objectStore(store).delete(key)
        tx.oncomplete = () => resolve(true)
        tx.onerror = () => resolve(false)
      } catch {
        resolve(false)
      }
    })
  })
}

function idbAll(store) {
  return openDb().then((db) => {
    if (!db) return []
    return new Promise((resolve) => {
      try {
        const req = db.transaction(store, 'readonly').objectStore(store).getAll()
        req.onsuccess = () => resolve(req.result || [])
        req.onerror = () => resolve([])
      } catch {
        resolve([])
      }
    })
  })
}

function idbClear(store) {
  return openDb().then((db) => {
    if (!db) return false
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(store, 'readwrite')
        tx.objectStore(store).clear()
        tx.oncomplete = () => resolve(true)
        tx.onerror = () => resolve(false)
      } catch {
        resolve(false)
      }
    })
  })
}

// --- memory LRU over kv -----------------------------------------------------

function memGet(key) {
  const entry = mem.get(key)
  if (!entry) return null
  // Refresh recency.
  mem.delete(key)
  mem.set(key, entry)
  return entry
}

function memSet(key, entry) {
  if (mem.has(key)) mem.delete(key)
  mem.set(key, entry)
  while (mem.size > MEM_MAX) mem.delete(mem.keys().next().value)
}

// --- kv API -----------------------------------------------------------------

export async function kvGet(key) {
  const hot = memGet(key)
  if (hot) return hot
  const record = await idbGet(KV, key)
  if (!record) return null
  memSet(key, record)
  return record
}

export async function kvSet(key, value, ttlMs = 0) {
  const record = { key, value, at: Date.now(), ttl: ttlMs || 0 }
  memSet(key, record)
  await idbPut(KV, record)
  return record
}

export async function kvDelete(key) {
  mem.delete(key)
  await idbDelete(KV, key)
}

async function pruneKv() {
  const records = await idbAll(KV)
  if (!records.length) return
  const now = Date.now()
  let keep = records
    .filter((r) => r && r.key !== 'queue:current' && now - (r.at || 0) < KV_MAX_AGE_MS)
  if (keep.length > KV_MAX) {
    keep.sort((a, b) => (b.at || 0) - (a.at || 0))
    const drop = keep.slice(KV_MAX)
    for (const r of drop) await idbDelete(KV, r.key)
    keep = keep.slice(0, KV_MAX)
  }
  const kept = new Set(keep.map((r) => r.key))
  for (const r of records) {
    if (r && r.key !== 'queue:current' && !kept.has(r.key)) {
      mem.delete(r.key)
      await idbDelete(KV, r.key)
    }
  }
}

function ensureInit() {
  if (!initPromise) initPromise = pruneKv().catch(() => {})
  return initPromise
}

// --- cached fetch -----------------------------------------------------------

function storePayload(key, value, ttlMs) {
  if (value === undefined) return
  kvSet(key, value, ttlMs).catch(() => {})
}

/**
 * Stale-while-revalidate around an axios-like loader.
 *
 * Hits resolve to `{ data, cached: true }`; misses resolve to the loader's own
 * response (which also has `.data`). Consumers only ever read `.data`, so the
 * shape is interchangeable.
 */
export async function withCache(key, loader, { ttl = 0 } = {}) {
  ensureInit()
  const record = await kvGet(key)
  const now = Date.now()
  const fresh = record && (ttl <= 0 || now - (record.at || 0) < ttl)

  if (record && fresh) {
    return { data: record.value, cached: true }
  }

  if (record) {
    // Serve the stale copy instantly; refresh in the background for next time.
    Promise.resolve()
      .then(loader)
      .then((res) => storePayload(key, res?.data, ttl))
      .catch(() => {})
    return { data: record.value, cached: true, stale: true }
  }

  const res = await loader()
  storePayload(key, res?.data, ttl)
  return res
}

// --- image warm-up ----------------------------------------------------------

/** Nudge the browser to fetch covers now, so first paint has them cached. */
export function warmImages(urls, limit = 16) {
  if (!Array.isArray(urls) || typeof Image === 'undefined') return
  const seen = new Set()
  let count = 0
  for (const raw of urls) {
    if (count >= limit) break
    if (typeof raw !== 'string') continue
    const url = raw.trim()
    if (!/^https?:\/\//i.test(url) || seen.has(url)) continue
    seen.add(url)
    try {
      const img = new Image()
      img.decoding = 'async'
      img.src = url
    } catch {
      /* ignore */
    }
    count += 1
  }
}

// --- blob cache (Audius audio) ----------------------------------------------

function addMemBlob(entry) {
  const existing = memBlobs.get(entry.key)
  if (existing) {
    memBlobBytes -= existing.bytes || 0
    memBlobs.delete(entry.key)
  }
  memBlobs.set(entry.key, entry)
  memBlobBytes += entry.bytes || 0
  evictMemBlobs()
}

function evictMemBlobs() {
  if (memBlobBytes <= BLOB_CAP_BYTES) return
  const entries = [...memBlobs.values()].sort((a, b) => (a.at || 0) - (b.at || 0))
  for (const entry of entries) {
    if (memBlobBytes <= BLOB_CAP_BYTES) break
    memBlobBytes -= entry.bytes || 0
    memBlobs.delete(entry.key)
    try {
      if (entry.url) URL.revokeObjectURL(entry.url)
    } catch {
      /* ignore */
    }
  }
}

/** Synchronous memory lookup — used by the playback path. */
export function blobPeek(key) {
  const entry = memBlobs.get(key)
  if (!entry) return null
  entry.at = Date.now()
  return entry
}

export async function blobGet(key) {
  const hot = blobPeek(key)
  if (hot) return hot
  const record = await idbGet(BLOBS, key)
  if (!record || !record.blob) return null
  let url = ''
  try {
    url = URL.createObjectURL(record.blob)
  } catch {
    return null
  }
  const entry = {
    key,
    url,
    bytes: record.bytes || record.blob.size || 0,
    at: Date.now(),
  }
  addMemBlob(entry)
  return entry
}

async function evictDiskBlobs() {
  const records = await idbAll(BLOBS)
  if (!records.length) return
  let total = records.reduce((sum, r) => sum + (r.bytes || 0), 0)
  if (total <= BLOB_CAP_BYTES) return
  const oldestFirst = records.sort((a, b) => (a.at || 0) - (b.at || 0))
  for (const record of oldestFirst) {
    if (total <= BLOB_CAP_BYTES) break
    total -= record.bytes || 0
    await idbDelete(BLOBS, record.key)
    const hot = memBlobs.get(record.key)
    if (hot) {
      memBlobBytes -= hot.bytes || 0
      memBlobs.delete(record.key)
      try {
        if (hot.url) URL.revokeObjectURL(hot.url)
      } catch {
        /* ignore */
      }
    }
  }
}

export async function blobPut(key, blob) {
  const bytes = blob?.size || 0
  if (!bytes) return null
  await idbPut(BLOBS, { key, blob, bytes, at: Date.now() })
  let url = ''
  try {
    url = URL.createObjectURL(blob)
  } catch {
    return null
  }
  addMemBlob({ key, url, bytes, at: Date.now() })
  evictDiskBlobs().catch(() => {})
  return blobPeek(key)
}

export function revokeAllBlobs() {
  for (const entry of memBlobs.values()) {
    try {
      if (entry.url) URL.revokeObjectURL(entry.url)
    } catch {
      /* ignore */
    }
  }
  memBlobs.clear()
  memBlobBytes = 0
}

/** Drop everything tied to a user session (queue + cached audio). */
export async function clearUserCaches() {
  revokeAllBlobs()
  mem.delete('queue:current')
  await idbDelete(KV, 'queue:current')
  await idbClear(BLOBS)
}
