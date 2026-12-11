import { useNavigate } from 'react-router-dom'
import { usePlayerStore } from '../../store/playerStore'
import { useUiStore } from '../../store/uiStore'
import { secondsToTime } from '../../lib/format'
import Artwork from '../ui/Artwork'

export default function QueuePanel() {
  const navigate = useNavigate()
  const open = useUiStore((s) => s.queueOpen)
  const close = useUiStore((s) => s.closeQueue)
  const closeNowPlaying = useUiStore((s) => s.closeNowPlaying)
  const queue = usePlayerStore((s) => s.queue)
  const index = usePlayerStore((s) => s.index)
  const playQueue = usePlayerStore((s) => s.playQueue)

  if (!open) return null

  const upNext = queue.slice(index + 1)

  return (
    <div className="fixed inset-0 z-40 flex justify-end" style={{ zIndex: 80 }}>
      <div className="absolute inset-0 bg-black/60" onClick={close} aria-hidden="true" />
      <aside className="relative w-full max-w-sm h-full bg-surface-container border-l border-outline flex flex-col animate-[slideIn_220ms_cubic-bezier(0.2,0,0,1)]">
        <header className="flex items-center justify-between px-gutter-lg py-gutter-md border-b border-outline-variant">
          <h2 className="font-headline text-headline-md text-on-surface">Queue</h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Add more music"
              title="Add more music"
              onClick={() => {
                close()
                closeNowPlaying()
                navigate('/search')
              }}
              className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated"
            >
              <span className="material-symbols-outlined text-title-md">add</span>
            </button>
            <button
              type="button"
              aria-label="Close queue"
              onClick={close}
              className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated"
            >
              <span className="material-symbols-outlined text-title-md">close</span>
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto py-gutter-sm">
          {queue.length === 0 && (
            <p className="px-gutter-lg py-gutter-lg text-body-md text-on-surface-muted">
              Your queue is empty. Play something to get started.
            </p>
          )}

          {queue[index] && (
            <div className="px-gutter-md pb-gutter-md">
              <p className="font-body text-label-sm text-on-surface-muted px-gutter-sm mb-gutter-xs uppercase tracking-wider">
                Now playing
              </p>
              <QueueItem track={queue[index]} active />
            </div>
          )}

          {upNext.length > 0 && (
            <div className="px-gutter-md">
              <p className="font-body text-label-sm text-on-surface-muted px-gutter-sm mb-gutter-xs uppercase tracking-wider">
                Next up
              </p>
              {upNext.map((track, i) => (
                <button
                  key={`${track.id}-${i}`}
                  type="button"
                  onClick={() => playQueue(queue, index + 1 + i)}
                  className="w-full text-left"
                >
                  <QueueItem track={track} />
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  )
}

function QueueItem({ track, active }) {
  return (
    <div
      className={`flex items-center gap-gutter-sm px-gutter-sm py-gutter-xs rounded transition-colors ${
        active ? 'bg-surface-card' : 'hover:bg-surface-card'
      }`}
    >
      <Artwork src={track.artwork} mirrors={track.mirrors} alt={track.title} className="w-10 h-10" rounded="rounded-sm" />
      <div className="min-w-0 flex-1">
        <p className={`font-body text-body-md truncate ${active ? 'text-primary' : 'text-on-surface'}`}>
          {track.title}
        </p>
        <p className="font-body text-label-sm text-on-surface-muted truncate">{track.artist}</p>
      </div>
      <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
        {secondsToTime(track.duration)}
      </span>
    </div>
  )
}
