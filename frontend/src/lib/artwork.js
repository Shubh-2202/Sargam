/**
 * YouTube thumbnail quality ladder (highest first). Not every video has the
 * larger sizes, so we always end on `hqdefault` which is guaranteed to exist.
 */
const YT_QUALITY = ['maxresdefault', 'sddefault', 'hqdefault']

/** YouTube Music square cover URLs (yt3.googleusercontent.com/...=wN-hN). */
const YT_MUSIC = /^https?:\/\/yt3\.googleusercontent\.com\/[^=?#]+=w\d+-h\d+/i

/** Shared cover used by Liked Songs on Home and its playlist page. */
export const LIKED_COVER_URL = '/images/liked-cover.svg'

// Cards are small; requesting 1000–1200px art made covers load very late. This
// is the default; the full-screen player asks for a larger size explicitly.
const DEFAULT_SIZE = 544

/**
 * Downscale known square-cover CDNs to `size`. Unknown hosts are unchanged.
 * Google/Apple/Deezer/Saavn all serve any size by rewriting the URL.
 */
function sizedCover(url, size) {
  const s = Math.max(96, Math.min(1600, Number(size) || DEFAULT_SIZE))
  let out = String(url || '')
  out = out.replace(/(yt3\.googleusercontent\.com\/[^=?#]+)=w\d+-h\d+/i, `$1=w${s}-h${s}`)
  out = out.replace(/(mzstatic\.com\/[^?#]*\/)\d+x\d+bb\.(jpg|jpeg|png)/i, `$1${s}x${s}bb.$2`)
  out = out.replace(/(dzcdn\.net\/[^?#]*\/)\d+x\d+(-)/i, `$1${s}x${s}$2`)
  out = out.replace(
    /(saavncdn\.com\/[^?#]*)-(\d+)x(\d+)\.(jpg|jpeg|png)/i,
    (_m, p, _a, _b, e) => `${p}-${Math.min(s, 500)}x${Math.min(s, 500)}.${e}`
  )
  return out
}

/**
 * Expand an artwork URL into an ordered list of candidate URLs, best quality
 * first, so components can retry downward on 404.
 *
 * - YouTube thumbnails (i.ytimg.com/vi/<id>/<size>.jpg) are upgraded to
 *   maxres → sd → hq regardless of which size was originally stored.
 * - Square cover CDNs are rewritten to the requested `size` for fast loading.
 * - Other URLs are returned as-is (optionally followed by mirrors).
 */
export function artworkCandidates(primary, mirrors = [], size = DEFAULT_SIZE) {
  if (!primary) return (mirrors || []).filter(Boolean)

  const ytMatch = primary.match(
    /^(https?:\/\/i\.ytimg\.com\/vi\/[^/]+)\/(?:maxresdefault|sddefault|hqdefault|mqdefault|default)\.jpg$/i
  )

  const chain = []
  if (ytMatch) {
    const base = ytMatch[1]
    // 16:9 video thumbnails have fixed sizes. Small cards should use the lighter
    // hq/mq variants instead of the heavy maxres (maxres is ~10× the bytes).
    const ladder =
      Number(size) >= 700
        ? ['maxresdefault', 'sddefault', 'hqdefault']
        : ['hqdefault', 'mqdefault', 'default']
    for (const q of ladder) chain.push(`${base}/${q}.jpg`)
  } else {
    const sized = sizedCover(primary, size)
    chain.push(sized)
    if (sized !== primary) chain.push(primary)
  }

  for (const m of mirrors || []) {
    if (m && !chain.includes(m)) chain.push(m)
  }
  return chain
}

/** The single best URL (no retry handling). */
export function bestArtwork(primary, mirrors = [], size = DEFAULT_SIZE) {
  return artworkCandidates(primary, mirrors, size)[0] || ''
}
