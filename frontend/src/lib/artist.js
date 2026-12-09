/**
 * YouTube tracks only have a channel id (UC…), which the Audius artist page
 * cannot resolve. Send those to the artist page with the display name so the
 * page can build a YouTube profile; real Audius artist ids keep their profile.
 */
export function artistHref(track) {
  if (!track) return '/'
  const id = String(track.artistId || '')
  const isYouTubeChannel = track.provider === 'youtube' || id.startsWith('UC')
  if (!id || isYouTubeChannel) {
    const name = track.artist || track.title || ''
    const artistId = id || 'youtube'
    return `/artist/${encodeURIComponent(artistId)}?provider=youtube&name=${encodeURIComponent(name)}`
  }
  return `/artist/${id}`
}

export function artistName(track) {
  return track?.artist || 'Unknown artist'
}
