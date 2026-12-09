import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'
import { secondsToTime } from '../../lib/format'
import { MobilePage, TrackRowMobile, RowSkeleton } from '../../components/mobile/MobileUI'

/** Mobile Liked Songs — real library data, play, shuffle and unlike. */
export default function MobileLikedSongs() {
  const navigate = useNavigate()
  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const loading = useLibraryStore((s) => s.loading)
  const loaded = useLibraryStore((s) => s.loaded)
  const load = useLibraryStore((s) => s.load)
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const playQueue = usePlayerStore((s) => s.playQueue)
  const currentId = usePlayerStore((s) => s.current?.id)

  useEffect(() => {
    load()
  }, [load])

  const totalSeconds = likedSongs.reduce((sum, t) => sum + (t.duration || 0), 0)

  const playShuffled = () => {
    if (!likedSongs.length) return
    const copy = [...likedSongs]
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    playQueue(copy, 0)
  }

  return (
    <MobilePage className="sgm-detail">
      <header className="sgm-header">
        <button type="button" className="sgm-iconbtn" onClick={() => navigate(-1)} aria-label="Back">
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <span className="sgm-page-title">Liked Songs</span>
        <span style={{ width: 40 }} aria-hidden="true" />
      </header>

      <section className="sgm-detail__hero">
        <div
          className="sgm-detail__art"
          style={{ background: 'var(--sgm-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          aria-hidden="true"
        >
          <span
            className="material-symbols-outlined"
            style={{ fontSize: 64, color: '#fff', fontVariationSettings: "'FILL' 1" }}
          >
            favorite
          </span>
        </div>
        <h1 className="sgm-detail__title">Liked Songs</h1>
        <p className="sgm-detail__meta">
          {likedSongs.length} songs
          {totalSeconds ? ` · ${Math.floor(totalSeconds / 60)} min` : ''}
        </p>
        {likedSongs.length > 0 && (
          <div className="sgm-detail__actions">
            <button type="button" className="sgm-cta" onClick={() => playQueue(likedSongs, 0)}>
              <span className="material-symbols-outlined" style={{ fontSize: 20, fontVariationSettings: "'FILL' 1" }}>play_arrow</span>
              Play
            </button>
            <button type="button" className="sgm-cta sgm-cta--outline" onClick={playShuffled}>
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>shuffle</span>
              Shuffle
            </button>
          </div>
        )}
      </section>

      {!loaded && loading ? (
        <RowSkeleton count={5} />
      ) : likedSongs.length === 0 ? (
        <div className="sgm-empty">
          <div className="sgm-empty__icon"><span className="material-symbols-outlined">favorite_border</span></div>
          <h3 className="sgm-empty__title">Songs you like will appear here</h3>
          <p className="sgm-empty__text">Tap the heart on any track to save it here.</p>
          <button type="button" className="sgm-cta" onClick={() => navigate('/search')}>Find music</button>
        </div>
      ) : (
        <section className="sgm-section">
          <div className="sgm-section__head">
            <h2 className="sgm-section__title">All liked songs</h2>
          </div>
          <div className="sgm-list">
            {likedSongs.map((track, i) => (
              <TrackRowMobile
                key={track.id}
                index={String(i + 1).padStart(2, '0')}
                title={track.title}
                subtitle={track.artist}
                artwork={track.artwork}
                mirrors={track.mirrors}
                duration={track.duration ? secondsToTime(track.duration) : undefined}
                active={currentId === track.id}
                onPress={() => playQueue(likedSongs, i)}
                trailing={
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      toggleLike(track).catch(() => {})
                    }}
                    aria-label="Remove from Liked Songs"
                    style={{
                      width: 36,
                      height: 36,
                      border: 0,
                      background: 'transparent',
                      color: 'var(--sgm-primary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    <span
                      className="material-symbols-outlined"
                      style={{ fontSize: 20, fontVariationSettings: "'FILL' 1" }}
                    >
                      favorite
                    </span>
                  </button>
                }
              />
            ))}
          </div>
        </section>
      )}
    </MobilePage>
  )
}
