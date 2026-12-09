import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'
import { secondsToTime } from '../../lib/format'
import { LIKED_COVER_URL } from '../../lib/artwork'
import { artistHref } from '../../lib/artist'
import Artwork from '../../components/ui/Artwork'
import { MobilePage, RowSkeleton } from '../../components/mobile/MobileUI'

function totalLabel(seconds) {
  if (!seconds) return '0 min'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min`
  return `${Math.floor(minutes / 60)} hr ${minutes % 60} min`
}

/** Mobile Liked Songs — premium playlist composition backed by real data. */
export default function MobileLikedSongs() {
  const navigate = useNavigate()
  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const loading = useLibraryStore((s) => s.loading)
  const loaded = useLibraryStore((s) => s.loaded)
  const load = useLibraryStore((s) => s.load)
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const playQueue = usePlayerStore((s) => s.playQueue)
  const currentId = usePlayerStore((s) => s.current?.id)

  const [menuOpen, setMenuOpen] = useState(false)
  const [selected, setSelected] = useState(null)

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

  const unlike = (track) => {
    setSelected(null)
    toggleLike(track).catch(() => {})
  }

  return (
    <MobilePage className="sgm-detail">
      <header className="sgm-header sgm-liked__header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <button type="button" className="sgm-iconbtn" onClick={() => navigate(-1)} aria-label="Back">
            <span className="material-symbols-outlined">arrow_back</span>
          </button>
          <Link to="/" className="sgm-brand" aria-label="SARGAM home">
            <span className="sgm-brand__mark" aria-hidden="true">S</span>
            <span className="sgm-brand__text">
              <span className="sgm-brand__name">SARGAM</span>
            </span>
          </Link>
        </div>
        <button
          type="button"
          className="sgm-iconbtn"
          onClick={() => setMenuOpen(true)}
          aria-label="Liked Songs options"
          aria-haspopup="dialog"
        >
          <span className="material-symbols-outlined">more_horiz</span>
        </button>
      </header>

      <section className="sgm-liked__hero">
        <div className="sgm-liked__art">
          <img src={LIKED_COVER_URL} alt="Liked Songs" />
        </div>

        <div className="sgm-liked__body">
          <p className="sgm-liked__eyebrow">Playlist</p>
          <h1 className="sgm-liked__title">Liked Songs</h1>
          <p className="sgm-liked__meta">
            {likedSongs.length} {likedSongs.length === 1 ? 'song' : 'songs'}
            {totalSeconds ? ` · ${totalLabel(totalSeconds)}` : ''}
          </p>

          {likedSongs.length > 0 && (
            <div className="sgm-liked__actions">
              <button
                type="button"
                className="sgm-liked__play"
                onClick={() => playQueue(likedSongs, 0)}
                aria-label="Play all liked songs"
              >
                <span className="material-symbols-outlined">play_arrow</span>
              </button>
              <button type="button" className="sgm-liked__shuffle" onClick={playShuffled}>
                <span className="material-symbols-outlined">shuffle</span>
                Shuffle
              </button>
              <button
                type="button"
                className="sgm-liked__more"
                onClick={() => setMenuOpen(true)}
                aria-label="More options"
              >
                <span className="material-symbols-outlined">more_horiz</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {!loaded && loading ? (
        <RowSkeleton count={5} />
      ) : likedSongs.length === 0 ? (
        <div className="sgm-empty">
          <div className="sgm-empty__icon"><span className="material-symbols-outlined">favorite_border</span></div>
          <h3 className="sgm-empty__title">Songs you like will appear here</h3>
          <p className="sgm-empty__text">
            Tap the heart on any track to save it. Your favourites stay here, ready to play.
          </p>
          <button type="button" className="sgm-cta" onClick={() => navigate('/search')}>
            <span className="material-symbols-outlined" style={{ fontSize: 20 }}>search</span>
            Discover music
          </button>
        </div>
      ) : (
        <>
          <div className="sgm-liked__listhead">
            <h2>All liked songs</h2>
            <svg className="sgm-liked__squiggle" viewBox="0 0 92 8" fill="none" aria-hidden="true">
              <path
                d="M2 5 C14 1, 24 7, 36 4 C48 1, 58 7, 70 3 C79 0, 86 4, 90 2"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <div className="sgm-liked__list">
            {likedSongs.map((track, i) => (
              <div
                key={track.id}
                className={`sgm-liked__row ${currentId === track.id ? 'is-active' : ''}`}
              >
                <button
                  type="button"
                  className="sgm-liked__main"
                  onClick={() => playQueue(likedSongs, i)}
                  aria-label={`Play ${track.title}`}
                >
                  <span className="sgm-liked__rowart">
                    <Artwork
                      src={track.artwork}
                      mirrors={track.mirrors}
                      alt=""
                      className="w-full h-full"
                      rounded="rounded-none"
                    />
                  </span>
                  <span className="sgm-liked__rowbody">
                    <span className="sgm-liked__rowtitle">{track.title}</span>
                    <span className="sgm-liked__rowsub">{track.artist}</span>
                  </span>
                </button>

                <button
                  type="button"
                  className="sgm-liked__icon sgm-liked__icon--heart"
                  onClick={() => unlike(track)}
                  aria-label={`Remove ${track.title} from Liked Songs`}
                >
                  <span
                    className="material-symbols-outlined"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    favorite
                  </span>
                </button>

                <span className="sgm-liked__time">
                  {track.duration ? secondsToTime(track.duration) : '--:--'}
                </span>

                <button
                  type="button"
                  className="sgm-liked__icon"
                  onClick={() => setSelected(track)}
                  aria-label={`More options for ${track.title}`}
                >
                  <span className="material-symbols-outlined">more_vert</span>
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {menuOpen && (
        <div
          className="sgm-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Liked Songs options"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMenuOpen(false)
          }}
        >
          <div className="sgm-sheet">
            <span className="sgm-sheet__grab" aria-hidden="true" />
            <p className="sgm-sheet__title">Liked Songs</p>
            <button
              type="button"
              className="sgm-sheet__row"
              disabled={!likedSongs.length}
              onClick={() => { setMenuOpen(false); likedSongs.length && playQueue(likedSongs, 0) }}
            >
              <span className="material-symbols-outlined">play_arrow</span>
              Play all
            </button>
            <button
              type="button"
              className="sgm-sheet__row"
              disabled={!likedSongs.length}
              onClick={() => { setMenuOpen(false); playShuffled() }}
            >
              <span className="material-symbols-outlined">shuffle</span>
              Shuffle
            </button>
            <button
              type="button"
              className="sgm-sheet__row"
              onClick={() => { setMenuOpen(false); navigate('/search') }}
            >
              <span className="material-symbols-outlined">search</span>
              Discover music
            </button>
          </div>
        </div>
      )}

      {selected && (
        <div
          className="sgm-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Options for ${selected.title}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelected(null)
          }}
        >
          <div className="sgm-sheet">
            <span className="sgm-sheet__grab" aria-hidden="true" />
            <p className="sgm-sheet__title">{selected.title}</p>
            <button
              type="button"
              className="sgm-sheet__row"
              onClick={() => { setSelected(null); playQueue(likedSongs, likedSongs.findIndex((t) => t.id === selected.id)) }}
            >
              <span className="material-symbols-outlined">play_arrow</span>
              Play now
            </button>
            {selected.artist && (
              <button
                type="button"
                className="sgm-sheet__row"
                onClick={() => { setSelected(null); navigate(artistHref(selected)) }}
              >
                <span className="material-symbols-outlined">person</span>
                Go to artist
              </button>
            )}
            <button
              type="button"
              className="sgm-sheet__row sgm-sheet__row--danger"
              onClick={() => unlike(selected)}
            >
              <span className="material-symbols-outlined">favorite</span>
              Remove from Liked Songs
            </button>
          </div>
        </div>
      )}
    </MobilePage>
  )
}
