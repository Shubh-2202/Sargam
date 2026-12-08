import { useIsMobile } from '../lib/useMediaQuery'

/**
 * Renders the mobile (Stitch) screen below 1024px and the existing desktop page
 * at 1024px and above.
 *
 * Both versions share the same route, stores and API — only the presentation
 * differs, so desktop markup never changes and mobile never re-implements
 * playback, auth or library logic.
 */
export default function ResponsivePage({ mobile: Mobile, desktop: Desktop }) {
  const isMobile = useIsMobile()
  return isMobile ? <Mobile /> : <Desktop />
}
