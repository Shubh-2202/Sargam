import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { endpoints } from '../../lib/api'
import { DISCOVERY_CATEGORIES, genreCover } from '../../lib/categories'
import { secondsToTime } from '../../lib/format'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'
import Artwork from '../../components/ui/Artwork'
import { MobilePage, TrackRowMobile, RowSkeleton, EmptyCard } from '../../components/mobile/MobileUI'

const EXTRA = {
  'on-repeat': { id: 'on-repeat', title: 'On Repeat' },
  recommended: { id: 'recommended', title: 'Recommended for you' },
}

function metaFor(id) {
  return DISCOVERY_CATEGORIES.find((c) => c.id === id) || EXTRA[id] || { id, title: id }
}

/** Mobile version of the full curated genre page. */
export default function MobileGenre() {
  const { id } = useParams()
  const navigate = useNavigate()
  const meta = metaFor(id)
  const cover = genreCover(id)
  const [tracks, setTracks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const playQueue = usePlayerStore((s) => s.playQueue)
  const currentId = usePlayerStore((s) => s.current?.id)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    endpoints
      .curated(id, { limit: 20 })
      .then(({ data }) => {
        if (alive) setTracks(data.tracks || [])
      })
      .catch((err) => {
        if (alive) setError(err.message || 'Could not load this collection.')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [id])

  const play = (track, list, index) => {
    if (!track) return
    playQueue(list && list.length ? list : [track], index ?? 0, { matchLanguage: true })
  }

  const shuffle = () => {
    if (!tracks.length) return
    const copy = [...tracks]
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    playQueue(copy, 0, { matchLanguage: true })
  }

  return (
    <MobilePage>
      <header className="sgm-header">
        <button type="button" className="sgm-iconbtn" onClick={() => navigate(-1)} aria-label="Back">
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <span className="sgm-page-title">{meta.title}</span>
        <span style={{ width: 40 }} aria-hidden="true" />
      </header>

      <section className="sgm-detail__hero" style={{ paddingTop: 8 }}>
        {cover && (
          <div className="sgm-detail__art" style={{ width: 'clamp(132px, 40vw, 168px)' }}>
            <Artwork src={cover} alt={meta.title} className="w-full h-full" rounded="rounded-none" />
          </div>
        )}
        <p className="sgm-detail__eyebrow">Collection</p>
        <h1 className="sgm-detail__title">{meta.title}</h1>
        <p className="sgm-detail__meta">{tracks.length} songs · rotated hourly</p>
        <div className="sgm-detail__actions">
          <button type="button" className="sgm-cta" onClick={() => playQueue(tracks, 0, { matchLanguage: true })} disabled={!tracks.length}>
            <span className="material-symbols-outlined" style={{ fontSize: 20 }}>play_arrow</span>
            Play
          </button>
          <button type="button" className="sgm-cta sgm-cta--outline" onClick={shuffle} disabled={!tracks.length}>
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>shuffle</span>
            Shuffle
          </button>
        </div>
      </section>

      {loading ? (
        <RowSkeleton count={6} />
      ) : error ? (
        <EmptyCard icon="cloud_off" title="Could not load this collection" message={error} />
      ) : tracks.length === 0 ? (
        <EmptyCard icon="music_off" title="No tracks available" />
      ) : (
        <section className="sgm-section">
          <div className="sgm-section__head">
            <h2 className="sgm-section__title">Tracks</h2>
            <span className="sgm-row__time">{tracks.length} songs</span>
          </div>
          <div className="sgm-list">
            {tracks.map((track, i) => {
              const liked = likedSongs.some((t) => t.id === track.id)
              return (
                <TrackRowMobile
                  key={`${track.id}-${i}`}
                  index={String(i + 1).padStart(2, '0')}
                  title={track.title}
                  subtitle={track.artist}
                  artwork={track.artwork}
                  mirrors={track.mirrors}
                  duration={track.duration ? secondsToTime(track.duration) : undefined}
                  active={currentId === track.id}
                  onPress={() => play(track, tracks, i)}
                  trailing={
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleLike(track).catch(() => {})
                      }}
                      aria-label={liked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
                      aria-pressed={liked}
                      style={{
                        width: 36,
                        height: 36,
                        border: 0,
                        background: 'transparent',
                        color: liked ? 'var(--sgm-primary)' : 'var(--sgm-muted)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      <span
                        className="material-symbols-outlined"
                        style={{ fontSize: 20, fontVariationSettings: liked ? "'FILL' 1" : "'FILL' 0" }}
                      >
                        favorite
                      </span>
                    </button>
                  }
                />
              )
            })}
          </div>
        </section>
      )}
    </MobilePage>
  )
}
