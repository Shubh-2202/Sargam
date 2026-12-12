import { useEffect, useMemo, useState } from 'react'
import { artworkCandidates } from '../../lib/artwork'
import { markArtworkBroken, isArtworkBroken } from '../../lib/artworkValidation'

/**
 * Cover artwork with automatic quality upgrade + mirror retry.
 * - YouTube thumbnails are upgraded maxres → sd → hq.
 * - Audius/other URLs fall back through their mirror list.
 * - Renders a neutral placeholder if every candidate fails, unless `onFail` is
 *   provided — then it stays hidden and reports the failure so the caller can
 *   remove the item instead of showing a placeholder.
 */
export default function Artwork({
  src,
  mirrors = [],
  alt = '',
  className = '',
  rounded = 'rounded',
  icon = 'music_note',
  loading = 'lazy',
  decoding = 'async',
  size = 544,
  priority = false,
  onFail,
  onLoad,
}) {
  const mirrorsKey = (mirrors || []).join('|')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sources = useMemo(
    // Never re-attempt a URL we already know is broken; fall straight to mirrors.
    () => artworkCandidates(src, mirrors, size).filter((url) => !isArtworkBroken(url)),
    [src, mirrorsKey, size]
  )

  const [index, setIndex] = useState(0)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setIndex(0)
    setFailed(false)
  }, [src, mirrorsKey])

  const failedAll = sources.length === 0 || failed

  useEffect(() => {
    if (failedAll && sources.length === 0) markArtworkBroken(src)
    if (failedAll && onFail) onFail()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [failedAll])

  if (failedAll) {
    if (onFail) return null
    return (
      <div
        className={`${rounded} ${className} bg-surface-elevated flex items-center justify-center text-on-surface-muted`}
        aria-label={alt}
      >
        <span className="material-symbols-outlined text-headline-md">{icon}</span>
      </div>
    )
  }

  return (
    <img
      src={sources[index]}
      alt={alt}
      loading={priority ? 'eager' : loading}
      decoding={decoding}
      className={`${rounded} ${className} object-cover`}
      onLoad={(e) => {
        // YouTube serves a 120x90 grey stub (HTTP 200) for missing thumbnails,
        // so a successful load is not proof of real artwork.
        const { naturalWidth, naturalHeight } = e.currentTarget
        if (naturalWidth > 0 && naturalWidth <= 120 && naturalHeight <= 90) {
          markArtworkBroken(sources[index])
          if (index + 1 < sources.length) setIndex(index + 1)
          else setFailed(true)
          return
        }
        onLoad?.(e)
      }}
      onError={() => {
        if (index + 1 < sources.length) {
          setIndex(index + 1)
        } else {
          markArtworkBroken(sources[index])
          setFailed(true)
        }
      }}
    />
  )
}
