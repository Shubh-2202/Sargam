import { useEffect } from 'react'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'
import Artwork from '../../components/ui/Artwork'
import { SectionHead, TrackListRow, TrackListHead, DesktopEmpty } from '../../components/desktop/DesktopUI'

/** Desktop Liked Songs — real user data with play + shuffle. */
export default function DesktopLikedSongs() {
  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const loading = useLibraryStore((s) => s.loading)
  const loaded = useLibraryStore((s) => s.loaded)
  const load = useLibraryStore((s) => s.load)
  const toggleLike = useLibraryStore((s) => s.toggleLike)

  const playQueue = usePlayerStore((s) => s.playQueue)
  const shuffle = usePlayerStore((s) => s.shuffle)
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle)
  const currentId = usePlayerStore((s) => s.current?.id)

  useEffect(() => {
    load()
  }, [load])

  const totalSeconds = likedSongs.reduce((sum, t) => sum + (t.duration || 0), 0)
  const totalLabel = `${Math.floor(totalSeconds / 3600)}h ${Math.floor((totalSeconds % 3600) / 60)}m`

  const playShuffled = () => {
    if (!likedSongs.length) return
    if (!shuffle) toggleShuffle()
    const copy = [...likedSongs]
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    playQueue(copy, 0)
  }

  return (
    <>
      <header
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          gap: 24,
          paddingBottom: 8,
        }}
      >
        <div
          style={{
            width: 192,
            height: 192,
            borderRadius: 8,
            flexShrink: 0,
            overflow: 'hidden',
            background: 'var(--d-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span
            className="material-symbols-outlined"
            style={{ fontSize: 72, color: '#fff', fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            favorite
          </span>
        </div>
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <p className="sgd-hero__label">Playlist</p>
          <h1 className="sgd-page-title" style={{ margin: 0 }}>Liked Songs</h1>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--d-muted)' }}>
            {likedSongs.length} songs{likedSongs.length ? ` · ${totalLabel}` : ''}
          </p>
          {likedSongs.length > 0 && (
            <div style={{ display: 'flex', gap: 12, paddingTop: 8 }}>
              <button type="button" className="sgd-btn sgd-btn--primary" onClick={() => playQueue(likedSongs, 0)}>
                <span className="material-symbols-outlined" aria-hidden="true">play_arrow</span>
                Play
              </button>
              <button type="button" className="sgd-btn sgd-btn--secondary" onClick={playShuffled}>
                <span className="material-symbols-outlined" aria-hidden="true">shuffle</span>
                Shuffle
              </button>
            </div>
          )}
        </div>
      </header>

      {!loaded || loading ? (
        <DesktopEmpty icon="hourglass_top" title="Loading liked songs" />
      ) : likedSongs.length === 0 ? (
        <DesktopEmpty
          icon="favorite_border"
          title="Songs you like will appear here"
          message="Tap the heart on any track to save it to your Liked Songs."
        />
      ) : (
        <section className="sgd-section">
          <SectionHead title="All liked songs" />
          <div className="sgd-tracks">
            <TrackListHead showAlbum />
            {likedSongs.map((track, i) => (
              <TrackListRow
                key={track.id}
                track={track}
                index={i}
                tracks={likedSongs}
                currentId={currentId}
                liked
                onPlay={playQueue}
                onLike={toggleLike}
                showAlbum
              />
            ))}
          </div>
        </section>
      )}
    </>
  )
}
