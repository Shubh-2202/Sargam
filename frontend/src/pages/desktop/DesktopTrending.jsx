import { useEffect, useState } from 'react'
import { endpoints } from '../../lib/api'
import { DISCOVERY_CATEGORIES, fetchCategoryRows } from '../../lib/categories'
import { useOnRepeatFeed } from '../../lib/onRepeatFeed'
import { useForYouFeed } from '../../lib/forYouFeed'
import { useRotationTick } from '../../lib/useRotationTick'
import { usePlayerStore } from '../../store/playerStore'
import { SectionHead, MediaTile, CardSkeletonGrid } from '../../components/desktop/DesktopUI'

/**
 * Desktop Explore — curated aesthetic moods instead of the raw provider
 * trending feed (which surfaces compilations and unrelated uploads).
 */
export default function DesktopTrending() {
  const { tracks: onRepeat, loading: onRepeatLoading } = useOnRepeatFeed()
  const { tracks: forYou, loading: forYouLoading } = useForYouFeed(12)
  const [rows, setRows] = useState({})
  const rotationTick = useRotationTick()
  const playQueue = usePlayerStore((s) => s.playQueue)

  const play = (track, list, index) => {
    if (!track) return
    playQueue(list && list.length ? list : [track], index ?? 0, { matchLanguage: true })
  }

  useEffect(() => {
    let alive = true
    fetchCategoryRows(
      (category) => endpoints.curated(category.id),
      (category, tracks) => {
        if (!alive || !tracks.length) return
        setRows((prev) => ({ ...prev, [category.id]: tracks }))
      }
    )
    return () => {
      alive = false
    }
  }, [rotationTick])

  const filled = DISCOVERY_CATEGORIES.filter((c) => (rows[c.id] || []).length > 0)

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
        <div>
          <h1 className="sgd-page-title" style={{ margin: 0 }}>Explore</h1>
          <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--d-muted)' }}>
            Handpicked moods and aesthetic rotations — refreshed every hour.
          </p>
        </div>
      </header>

      {(forYouLoading || forYou.length > 0) && (
        <section className="sgd-section">
          <SectionHead title="Recommended for you" />
          {forYouLoading ? (
            <CardSkeletonGrid count={6} />
          ) : (
            <div className="sgd-grid">
              {forYou.slice(0, 12).map((track, i) => (
                <MediaTile
                  key={`explore-foryou-${track.id}`}
                  title={track.title}
                  subtitle={track.artist}
                  artwork={track.artwork}
                  mirrors={track.mirrors}
                  track={track}
                  tracks={forYou}
                  index={i}
                  onPlay={play}
                />
              ))}
            </div>
          )}
        </section>
      )}

      <section className="sgd-section">
        <SectionHead title="On Repeat" />
        {onRepeatLoading ? (
          <CardSkeletonGrid count={8} />
        ) : (
          <div className="sgd-grid">
            {onRepeat.slice(0, 20).map((track, i) => (
              <MediaTile
                key={`explore-repeat-${track.id}`}
                title={track.title}
                subtitle={track.artist}
                artwork={track.artwork}
                mirrors={track.mirrors}
                track={track}
                tracks={onRepeat}
                index={i}
                onPlay={play}
              />
            ))}
          </div>
        )}
      </section>

      {filled.map((category) => {
        const list = rows[category.id] || []
        return (
          <section key={category.id} className="sgd-section">
            <SectionHead title={category.title} />
            <div className="sgd-grid">
              {list.slice(0, 10).map((track, i) => (
                <MediaTile
                  key={`explore-${category.id}-${track.id}`}
                  title={track.title}
                  subtitle={track.artist}
                  artwork={track.artwork}
                  mirrors={track.mirrors}
                  track={track}
                  tracks={list}
                  index={i}
                  onPlay={play}
                />
              ))}
            </div>
          </section>
        )
      })}
    </>
  )
}
