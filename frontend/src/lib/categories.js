/**
 * Music discovery collections.
 *
 * One shared definition used by the desktop and mobile Home and Search screens.
 * Each collection is organized by mood rather than language, and every entry
 * maps to a real provider query — no fabricated tracks and no generated
 * category artwork: tiles reuse the official artwork of the tracks the
 * collection actually returns.
 */
export const DISCOVERY_CATEGORIES = [
  { id: 'raatnama', title: 'Raatnama', query: 'late night songs' },
  { id: 'sukoon', title: 'Sukoon', query: 'chill relaxing songs' },
  { id: 'aks', title: 'Aks', query: 'indie alternative songs' },
  { id: 'safarnama', title: 'Safarnama', query: 'night drive songs' },
  { id: 'ishq-theory', title: 'Ishq Theory', query: 'romantic love songs' },
  { id: 'mehfil', title: 'Mehfil', query: 'timeless classic songs' },
]

/**
 * Hand-drawn cover art for every discovery collection. These guarantee each
 * genre tile has a distinctive, mood-matched cover even before (or without)
 * any provider artwork, so Home and Search never show an empty tile.
 */
export const GENRE_COVERS = {
  raatnama: '/images/genres/raatnama.svg',
  sukoon: '/images/genres/sukoon.svg',
  aks: '/images/genres/aks.svg',
  safarnama: '/images/genres/safarnama.svg',
  'ishq-theory': '/images/genres/ishq-theory.svg',
  mehfil: '/images/genres/mehfil.svg',
}

/** Cover URL for a collection id, or undefined when it has no curated art. */
export function genreCover(id) {
  return GENRE_COVERS[id]
}

/**
 * Fetch each category's tracks with bounded concurrency so a single Home visit
 * never fires fifteen provider searches at once. Results are collected as they
 * arrive, so rows appear progressively instead of waiting for the slowest one.
 *
 * `onRow(category, tracks)` is called per completed category. `limit` bounds how
 * many categories are fetched at all, so one Home visit cannot fan out into
 * fifteen upstream searches — the rest stay reachable through Search.
 */
export async function fetchCategoryRows(
  load,
  onRow,
  { concurrency = 4, limit = 6 } = {}
) {
  let cursor = 0
  const queue = DISCOVERY_CATEGORIES.slice(0, limit)
  const seen = new Set()

  async function worker() {
    for (;;) {
      const i = cursor
      cursor += 1
      if (i >= queue.length) return
      const category = queue[i]
      try {
        const { data } = await load(category)
        onRow(category, data.tracks || [])
      } catch {
        onRow(category, [])
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, queue.length) }, () => worker())
  )
  return seen
}
