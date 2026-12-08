import { useEffect } from 'react'
import { useLibraryStore } from '../store/libraryStore'
import { usePlayerStore } from '../store/playerStore'
import { secondsToTime } from '../lib/format'
import TrackRow from '../components/ui/TrackRow'
import Button from '../components/ui/Button'
import { EmptyState, Loader } from '../components/ui/States'

export default function LikedSongs() {
  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const loading = useLibraryStore((s) => s.loading)
  const loaded = useLibraryStore((s) => s.loaded)
  const load = useLibraryStore((s) => s.load)
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const isLiked = useLibraryStore((s) => s.isLiked)
  const playQueue = usePlayerStore((s) => s.playQueue)

  useEffect(() => {
    load()
  }, [load])

  const totalSeconds = likedSongs.reduce((sum, t) => sum + (t.duration || 0), 0)
  const totalLabel = `${Math.floor(totalSeconds / 3600)}h ${Math.floor((totalSeconds % 3600) / 60)}m`

  return (
    <div className="p-gutter-lg flex flex-col gap-gutter-lg">
      <header className="flex flex-col md:flex-row md:items-end gap-gutter-lg">
        <div className="w-40 h-40 rounded-md bg-gradient-to-br from-primary to-primary-container flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-on-primary text-[64px] ms-fill">favorite</span>
        </div>
        <div className="flex flex-col gap-gutter-sm min-w-0">
          <span className="font-body text-label-sm text-on-surface-muted uppercase tracking-wider">Playlist</span>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface">Liked Songs</h1>
          <p className="font-body text-body-md text-on-surface-muted">
            {likedSongs.length} songs{likedSongs.length ? ` • ${totalLabel}` : ''}
          </p>
          {likedSongs.length > 0 && (
            <Button
              variant="primary"
              className="self-start mt-gutter-sm"
              icon="play_arrow"
              onClick={() => playQueue(likedSongs, 0)}
            >
              Play all
            </Button>
          )}
        </div>
      </header>

      {!loaded || loading ? (
        <Loader label="Loading liked songs" />
      ) : likedSongs.length === 0 ? (
        <EmptyState
          icon="favorite_border"
          title="Songs you like will appear here"
          message="Tap the heart on any track to save it to your Liked Songs."
        />
      ) : (
        <div className="flex flex-col gap-gutter-xs bg-surface-card rounded-md p-gutter-sm border border-outline-variant">
          {likedSongs.map((track, i) => (
            <TrackRow
              key={track.id}
              track={track}
              index={i}
              tracks={likedSongs}
              showAlbum
              liked={isLiked(track.id)}
              onLike={(t) => toggleLike(t).catch(() => {})}
              right={<span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">{secondsToTime(track.duration)}</span>}
            />
          ))}
        </div>
      )}
    </div>
  )
}
