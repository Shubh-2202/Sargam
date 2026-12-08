import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { endpoints } from '../../lib/api'
import { useAuthStore } from '../../store/authStore'
import { useLibraryStore } from '../../store/libraryStore'
import { MobilePage, SectionHead } from '../../components/mobile/MobileUI'

/**
 * Stitch mobile Profile — shows the real authenticated user.
 *
 * The design's fictional identity, email and Premium/Plus promos are removed.
 * Premium stays hidden from the visible UI, matching the existing product
 * decision, and every row maps to a setting that actually exists in the API.
 */
export default function MobileProfile() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const setUser = useAuthStore((s) => s.setUser)
  const likedSongs = useLibraryStore((s) => s.likedSongs)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const settings = user?.settings || {}

  const updateSetting = async (key, value) => {
    if (!user) return
    const previous = user.settings
    // Optimistic — the switch must respond instantly to the tap.
    setUser({ ...user, settings: { ...settings, [key]: value } })
    setSaving(true)
    setError('')
    try {
      const { data } = await endpoints.updateSettings({ [key]: value })
      setUser(data.user)
    } catch (err) {
      setUser({ ...user, settings: previous })
      setError(err.message || 'Could not save that setting.')
    } finally {
      setSaving(false)
    }
  }

  const handleLogout = async () => {
    // logout() runs the centralized teardown: stops all playback and clears
    // player/library state before clearing the session.
    await logout()
    navigate('/login', { replace: true })
  }

  if (!user) {
    return (
      <MobilePage>
        <header className="sgm-header">
          <h1 className="sgm-page-title">Profile</h1>
          <span className="sgm-brand__mark" aria-hidden="true" style={{ width: 28, height: 28, fontSize: 14 }}>S</span>
        </header>
      </MobilePage>
    )
  }

  return (
    <MobilePage>
      <header className="sgm-header">
        <h1 className="sgm-page-title">Profile</h1>
        <span className="sgm-brand__mark" aria-hidden="true" style={{ width: 28, height: 28, fontSize: 14 }}>S</span>
      </header>

      <section className="sgm-profile-card">
        <span className="sgm-profile-card__avatar">
          {user.profileImage ? <img src={user.profileImage} alt={user.name} /> : user.initial}
        </span>
        <div className="sgm-profile-card__body">
          <h2 className="sgm-profile-card__name">{user.name}</h2>
          <p className="sgm-profile-card__email">{user.email}</p>
          <p className="sgm-profile-card__email" style={{ marginTop: 2 }}>
            {likedSongs.length} liked songs
          </p>
        </div>
      </section>

      {error && (
        <p className="sgm-empty__text" role="alert" style={{ color: 'var(--sgm-danger)', padding: '0 var(--sgm-page-margin)' }}>
          {error}
        </p>
      )}

      <section className="sgm-section">
        <SectionHead title="Account settings" />
        <div className="sgm-settings-group">
          <button type="button" className="sgm-settings-row" onClick={() => navigate('/settings')}>
            <span className="sgm-settings-row__left">
              <span className="material-symbols-outlined">manage_accounts</span>
              <span className="sgm-settings-row__label">Edit profile &amp; settings</span>
            </span>
            <span className="material-symbols-outlined" style={{ color: 'var(--sgm-muted)' }}>chevron_right</span>
          </button>

          <button type="button" className="sgm-settings-row" onClick={() => navigate('/liked')}>
            <span className="sgm-settings-row__left">
              <span className="material-symbols-outlined">favorite</span>
              <span className="sgm-settings-row__label">Liked songs</span>
            </span>
            <span className="sgm-settings-row__value">{likedSongs.length}</span>
          </button>

          <button type="button" className="sgm-settings-row" onClick={() => navigate('/library')}>
            <span className="sgm-settings-row__left">
              <span className="material-symbols-outlined">library_music</span>
              <span className="sgm-settings-row__label">Your library</span>
            </span>
            <span className="material-symbols-outlined" style={{ color: 'var(--sgm-muted)' }}>chevron_right</span>
          </button>
        </div>
      </section>

      <section className="sgm-section">
        <SectionHead title="Playback preferences" />
        <div className="sgm-settings-group">
          <div className="sgm-settings-row" style={{ cursor: 'default' }}>
            <span className="sgm-settings-row__left">
              <span className="material-symbols-outlined">graphic_eq</span>
              <span>
                <span className="sgm-settings-row__label">Streaming quality</span>
                <span className="sgm-settings-row__hint">
                  {({ automatic: 'Automatic', high: 'High', 'very-high': 'Very high', lossless: 'Lossless' })[settings.streamingQuality] ||
                    'Very high'}
                </span>
              </span>
            </span>
            <button
              type="button"
              className="sgm-section__cta"
              onClick={() => navigate('/settings')}
              style={{ color: 'var(--sgm-active)' }}
            >
              Change
            </button>
          </div>

          <div className="sgm-settings-row" style={{ cursor: 'default' }}>
            <span className="sgm-settings-row__left">
              <span className="material-symbols-outlined">volume_up</span>
              <span>
                <span className="sgm-settings-row__label">Normalize volume</span>
                <span className="sgm-settings-row__hint">Keep loudness consistent</span>
              </span>
            </span>
            <button
              type="button"
              className="sgm-switch"
              role="switch"
              aria-checked={Boolean(settings.normalizeVolume)}
              aria-label="Normalize volume"
              disabled={saving}
              onClick={() => updateSetting('normalizeVolume', !settings.normalizeVolume)}
            />
          </div>

          <div className="sgm-settings-row" style={{ cursor: 'default' }}>
            <span className="sgm-settings-row__left">
              <span className="material-symbols-outlined">play_circle</span>
              <span>
                <span className="sgm-settings-row__label">Autoplay</span>
                <span className="sgm-settings-row__hint">Keep playing similar music</span>
              </span>
            </span>
            <button
              type="button"
              className="sgm-switch"
              role="switch"
              aria-checked={Boolean(settings.autoplay)}
              aria-label="Autoplay"
              disabled={saving}
              onClick={() => updateSetting('autoplay', !settings.autoplay)}
            />
          </div>
        </div>
      </section>

      <section className="sgm-section">
        <button type="button" className="sgm-cta sgm-cta--outline" style={{ margin: '0 var(--sgm-page-margin)', width: 'calc(100% - (2 * var(--sgm-page-margin)))' }} onClick={handleLogout}>
          <span className="material-symbols-outlined" style={{ fontSize: 20 }}>logout</span>
          Log out
        </button>
      </section>
    </MobilePage>
  )
}
