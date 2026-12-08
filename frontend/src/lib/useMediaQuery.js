import { useEffect, useState } from 'react'

/**
 * Matches a media query, SSR-safe.
 *
 * The mobile Stitch designs take over below `lg` (1024px) — the same breakpoint
 * the existing shell already uses to hide the sidebar and show the bottom nav,
 * so the two systems switch together and never interleave.
 */
export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia(query).matches
  })

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mql = window.matchMedia(query)
    const onChange = (e) => setMatches(e.matches)
    setMatches(mql.matches)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [query])

  return matches
}

/** True below 1024px — where the Stitch mobile experience is shown. */
export function useIsMobile() {
  return useMediaQuery('(max-width: 1023px)')
}
