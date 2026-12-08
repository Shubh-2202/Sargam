import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { endpoints } from '../../lib/api'
import { useLibraryStore } from '../../store/libraryStore'
import { SectionHead, MediaTile, DesktopEmpty, CardSkeletonGrid } from '../../components/desktop/DesktopUI'

/** Desktop Your Library — real playlists, artists, albums and liked songs. */
export default function DesktopLibrary() {
  const navigate = useNavigate()
  const [playlists, setPlaylists] = useState([])
  const [loading, setLoading] = useState(true)

  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const followedArtists = useLibraryStore((s) => s.followedArtists)
  const savedAlbums = useLibraryStore((s) => s.savedAlbums)
  const loadLibrary = useLibraryStore((s) => s.load)

  useEffect(() => {
    loadLibrary()
    let alive = true
    endpoints
      .playlists()
      .then(({ data }) => {
        if (alive) setPlaylists(data.playlists || [])
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [loadLibrary])

  return (
    <>
      <h1 className="sgd-page-title">Your Library</h1>

      <section className="sgd-section">
        <SectionHead title="Liked Songs" />
        <div className="sgd-grid">
          <MediaTile
            title="Liked Songs"
            subtitle={`${likedSongs.length} songs`}
            artwork={likedSongs[0]?.artwork}
            mirrors={likedSongs[0]?.mirrors}
            to="/liked"
          />
        </div>
      </section>

      <section className="sgd-section">
        <SectionHead
          title="Playlists"
          action={
            <button type="button" className="sgd-section__cta" onClick={() => navigate('/library')}>
              Refresh
            </button>
          }
        />
        {loading ? (
          <CardSkeletonGrid count={5} />
        ) : playlists.length === 0 ? (
          <DesktopEmpty
            icon="queue_music"
            title="No playlists yet"
            message="Use the + button in the sidebar to create your first playlist."
          />
        ) : (
          <div className="sgd-grid">
            {playlists.map((pl) => (
              <MediaTile
                key={pl.id}
                title={pl.name}
                subtitle={`${pl.trackCount ?? 0} songs`}
                artwork={pl.artwork}
                to={`/playlist/${pl.id}`}
              />
            ))}
          </div>
        )}
      </section>

      {followedArtists.length > 0 && (
        <section className="sgd-section">
          <SectionHead title="Artists" />
          <div className="sgd-grid">
            {followedArtists.map((a) => (
              <MediaTile
                key={a.providerId}
                title={a.name}
                subtitle="Artist"
                artwork={a.artwork}
                round
                to={`/artist/${a.providerId}`}
              />
            ))}
          </div>
        </section>
      )}

      {savedAlbums.length > 0 && (
        <section className="sgd-section">
          <SectionHead title="Albums" />
          <div className="sgd-grid">
            {savedAlbums.map((a) => (
              <MediaTile
                key={a.providerId}
                title={a.title}
                subtitle={a.artist}
                artwork={a.artwork}
                to={`/album/${a.providerId}`}
              />
            ))}
          </div>
        </section>
      )}
    </>
  )
}
