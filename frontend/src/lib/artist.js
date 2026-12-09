/**
 * YouTube tracks only have a channel id (UC…), which the Audius artist page
 * cannot resolve. Send those to a search for the artist instead of a broken
 * route; real Audius artist ids keep their profile page.
 */
export function artistHref(track) {
  if (!track) return '/'
  const id = String(track.artistId || '')
  const isYouTubeChannel = track.provider === 'youtube' || id.startsWith('UC')
  if (!id || isYouTubeChannel) {
    const q = track.artist || track.title || ''
    return q ? `/search?q=${encodeURIComponent(q)}` : '/'
  }
  return `/artist/${id}`
}

export function artistName(track) {
  return track?.artist || 'Unknown artist'
}
