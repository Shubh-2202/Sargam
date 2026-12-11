/**
 * YouTube thumbnail quality ladder (highest first). Not every video has the
 * larger sizes, so we always end on `hqdefault` which is guaranteed to exist.
 */
const YT_QUALITY = ['maxresdefault', 'sddefault', 'hqdefault']

/** YouTube Music square cover URLs (yt3.googleusercontent.com/...=wN-hN). */
const YT_MUSIC = /^https?:\/\/yt3\.googleusercontent\.com\/[^=?#]+=w\d+-h\d+/i

/** Shared cover used by Liked Songs on Home and its playlist page. */
export const LIKED_COVER_URL = '/images/liked-cover.svg'

/**
 * Expand an artwork URL into an ordered list of candidate URLs, best quality
 * first, so components can retry downward on 404.
 *
 * - YouTube thumbnails (i.ytimg.com/vi/<id>/<size>.jpg) are upgraded to
 *   maxres → sd → hq regardless of which size was originally stored.
 * - Everything else is returned as-is (optionally followed by mirrors).
 */
export function artworkCandidates(primary, mirrors = []) {
  if (!primary) return (mirrors || []).filter(Boolean)

  const ytMatch = primary.match(
    /^(https?:\/\/i\.ytimg\.com\/vi\/[^/]+)\/(?:maxresdefault|sddefault|hqdefault|mqdefault|default)\.jpg$/
  )

  const chain = []
  if (ytMatch) {
    const base = ytMatch[1]
    for (const q of YT_QUALITY) chain.push(`${base}/${q}.jpg`)
  } else if (YT_MUSIC.test(primary)) {
    // YouTube Music square covers: normalize to the sharpest variant, then keep
    // the original as a fallback if the upgrade 404s.
    const hd = primary.replace(/=w\d+-h\d+/, '=w1200-h1200')
    chain.push(hd)
    if (hd !== primary) chain.push(primary)
  } else {
    chain.push(primary)
  }

  for (const m of mirrors || []) {
    if (m && !chain.includes(m)) chain.push(m)
  }
  return chain
}

/** The single best URL (no retry handling). */
export function bestArtwork(primary, mirrors = []) {
  return artworkCandidates(primary, mirrors)[0] || ''
}
