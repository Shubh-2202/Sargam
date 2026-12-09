/**
 * Music discovery categories.
 *
 * One shared definition used by the desktop and mobile Home and Search screens.
 * Every entry maps to a real provider query — no fabricated tracks and no
 * generated category artwork: tiles reuse the official artwork of the tracks the
 * category actually returns.
 */
export const DISCOVERY_CATEGORIES = [
  { id: 'desi-after-dark', title: 'Desi After Dark', query: 'hindi late night songs' },
  { id: 'dil-se', title: 'Dil Se, Always', query: 'hindi romantic songs' },
  { id: 'bass-bhangra', title: 'Bass & Bhangra', query: 'punjabi bhangra songs' },
  { id: 'bollywood-edit', title: 'The Bollywood Edit', query: 'bollywood new songs 2024' },
  { id: 'on-repeat', title: "What's On Repeat", query: 'hindi hit songs' },
  { id: 'after-hours', title: 'After Hours', query: 'hindi chill songs' },
  { id: 'pop-culture', title: 'Pop Culture', query: 'hindi pop songs' },
  { id: 'indie-playground', title: 'Indie Playground', query: 'indie hindi songs' },
  { id: 'rnb-therapy', title: 'R&B Therapy', query: 'hindi r and b songs' },
  { id: 'main-character', title: 'Main Character Energy', query: 'hindi upbeat songs' },
  { id: 'time-machine', title: 'Time Machine', query: 'hindi retro songs 90s' },
  { id: 'global-top-hits', title: 'Global Top Hits', query: 'global top hits songs' },
  { id: 'electronic-pulse', title: 'Electronic Pulse', query: 'hindi edm songs' },
  { id: 'alternative-universe', title: 'Alternative Universe', query: 'alternative hindi songs' },
  { id: 'english-throwbacks', title: 'English Throwbacks', query: 'english throwback songs 2000s' },
]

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
        const { data } = await load(category.query)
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
