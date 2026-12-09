import './coverThemesModal.css'

export const COVER_THEMES = [
  { id: 'midnight', name: 'Midnight', url: '/covers/midnight.svg' },
  { id: 'sunset', name: 'Sunset', url: '/covers/sunset.svg' },
  { id: 'vinyl', name: 'Vinyl', url: '/covers/vinyl.svg' },
  { id: 'monsoon', name: 'Monsoon', url: '/covers/monsoon.svg' },
  { id: 'aurora', name: 'Aurora', url: '/covers/aurora.svg' },
  { id: 'neon', name: 'Neon', url: '/covers/neon.svg' },
  { id: 'crimson', name: 'Crimson', url: '/covers/crimson.svg' },
  { id: 'velvet', name: 'Velvet', url: '/covers/velvet.svg' },
  { id: 'ember', name: 'Ember', url: '/covers/ember.svg' },
  { id: 'ocean', name: 'Ocean', url: '/covers/ocean.svg' },
  { id: 'noir', name: 'Noir', url: '/covers/noir.svg' },
  { id: 'bloom', name: 'Bloom', url: '/covers/bloom.svg' },
]

export default function CoverThemesModal({ open, current, busy, onClose, onSelect }) {
  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Playlist cover themes"
      className="sg-cover-themes__backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.()
      }}
    >
      <div className="sg-cover-themes">
        <header className="sg-cover-themes__head">
          <div>
            <h2 className="sg-cover-themes__title">Cover themes</h2>
            <p className="sg-cover-themes__sub">Pick a ready-made look for this playlist.</p>
          </div>
          <button type="button" className="sg-cover-themes__close" onClick={onClose} aria-label="Close">
            <span className="material-symbols-outlined">close</span>
          </button>
        </header>

        <div className="sg-cover-themes__grid">
          {COVER_THEMES.map((theme) => {
            const active = current === theme.url
            return (
              <button
                key={theme.id}
                type="button"
                className={`sg-cover-themes__item ${active ? 'is-active' : ''}`}
                onClick={() => onSelect?.(theme.url)}
                disabled={busy}
              >
                <img src={theme.url} alt="" />
                <span>{theme.name}</span>
                {active && (
                  <span className="sg-cover-themes__check material-symbols-outlined" aria-hidden="true">
                    check_circle
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
