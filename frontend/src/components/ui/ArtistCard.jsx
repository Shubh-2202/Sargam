import { Link } from 'react-router-dom'
import Artwork from './Artwork'
import { formatCount } from '../../lib/format'

export default function ArtistCard({ artist }) {
  const inner = (
    <div className="group h-full rounded-md bg-surface-card p-gutter-md flex flex-col items-center text-center gap-gutter-sm hover:bg-surface-elevated transition-colors duration-state-change">
      <Artwork
        src={artist.artwork}
        mirrors={artist.mirrors}
        alt={artist.name}
        className="w-28 h-28"
        rounded="rounded-full"
        icon="person"
      />
      <div className="flex items-center gap-gutter-xs">
        <span className="font-body text-title-md text-on-surface truncate max-w-[8rem]">
          {artist.name}
        </span>
        {artist.verified && (
          <span className="material-symbols-outlined text-primary text-label-lg ms-fill">verified</span>
        )}
      </div>
      <span className="font-body text-label-sm text-on-surface-muted">
        {formatCount(artist.followers)} monthly listeners
      </span>
    </div>
  )

  if (artist.id) {
    return (
      <Link to={`/artist/${artist.id}`} className="block h-full">
        {inner}
      </Link>
    )
  }
  return inner
}
