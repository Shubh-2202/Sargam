import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { endpoints } from '../../lib/api'
import { readImageFile } from '../../lib/image'
import { useAuthStore } from '../../store/authStore'
import { useLibraryStore } from '../../store/libraryStore'
import { useAudioStore } from '../../store/audioStore'
import Spinner from '../../components/ui/Spinner'
import EqualizerControls from '../../components/audio/Equalizer'
import { MobilePage, SectionHead } from '../../components/mobile/MobileUI'

/**
 * Mobile Profile — the real authenticated user, their real library counts and
 * playback preferences. No demo identities, no fabricated emails.
 */
export default function MobileProfile() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const setUser = useAuthStore((s) => s.setUser)
  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const followedArtists = useLibraryStore((s) => s.followedArtists)
  const loadLibrary = useLibraryStore((s) => s.load)

  const eqEnabled = useAudioStore((s) => s.enabled)
  const setEqEnabled = useAudioStore((s) => s.setEnabled)

  const [playlists, setPlaylists] = useState([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [photoBusy, setPhotoBusy] = useState(false)
  const photoInputRef = useRef(null)

  useEffect(() => {
    loadLibrary()
    let alive = true
    endpoints
      .playlists()
      .then(({ data }) => {
        if (alive) setPlaylists(data.playlists || [])
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [loadLibrary])

  const settings = user?.settings || {}

  const updateSetting = async (key, value) => {
    if (!user) return
    const previous = user.settings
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
    await logout()
    navigate('/login', { replace: true })
  }

  const choosePhoto = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setPhotoBusy(true)
    setError('')
    try {
      const dataUrl = await readImageFile(file, { max: 256, quality: 0.86 })
      const { data } = await endpoints.updateProfile({ profileImage: dataUrl })
      setUser(data.user)
    } catch (err) {
      setError(err.message || 'Could not update your photo.')
    } finally {
      setPhotoBusy(false)
    }
  }

  if (!user) {
    return (
      <MobilePage>
        <header className="sgm-header">
          <h1 className="sgm-page-title">Profile</h1>
        </header>
      </MobilePage>
    )
  }

  return (
    <MobilePage>
      <header className="sgm-header">
        <h1 className="sgm-page-title">Profile</h1>
        <span className="sgm-brand__mark" aria-hidden="true" style={{ width: 30, height: 30, fontSize: 15 }}>S</span>
      </header>

      <section className="sgm-profile-card">
        <span className="sgm-profile-card__avatar" style={{ position: 'relative' }}>
          {user.profileImage ? <img src={user.profileImage} alt={user.name} /> : user.initial}
          <button
            type="button"
            onClick={() => photoInputRef.current?.click()}
            disabled={photoBusy}
            aria-label="Change profile photo"
            style={{
              position: 'absolute',
              right: -2,
              bottom: -2,
              width: 26,
              height: 26,
              borderRadius: 999,
              border: '1px solid rgba(255,255,255,0.25)',
              background: 'var(--sgm-primary)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            {photoBusy ? (
              <Spinner light size={13} />
            ) : (
              <span className="material-symbols-outlined" style={{ fontSize: 15 }}>photo_camera</span>
            )}
          </button>
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            onChange={choosePhoto}
            style={{ display: 'none' }}
          />
        </span>
        <div className="sgm-profile-card__body">
          <h2 className="sgm-profile-card__name">{user.name}</h2>
          <p className="sgm-profile-card__email">@{user.username} · {user.email}</p>
          <p className="sgm-profile-card__email">
            {user.country || 'India'} · {user.isPremium ? 'Premium' : 'Free'} plan
          </p>
        </div>
      </section>

      <div className="sgm-stats">
        <button type="button" className="sgm-stat" onClick={() => navigate('/liked')}>
          <span className="sgm-stat__value">{likedSongs.length}</span>
          <span className="sgm-stat__label">Liked</span>
        </button>
        <button type="button" className="sgm-stat" onClick={() => navigate('/library')}>
          <span className="sgm-stat__value">{playlists.length}</span>
          <span className="sgm-stat__label">Playlists</span>
        </button>
        <button type="button" className="sgm-stat" onClick={() => navigate('/library')}>
          <span className="sgm-stat__value">{followedArtists.length}</span>
          <span className="sgm-stat__label">Following</span>
        </button>
      </div>

      {error && (
        <p className="sgm-empty__text" role="alert" style={{ color: 'var(--sgm-danger)', padding: '0 var(--sgm-page-margin)' }}>
          {error}
        </p>
      )}

      <section className="sgm-section">
        <SectionHead title="Your account" />
        <div className="sgm-settings-group">
          <button type="button" className="sgm-settings-row" onClick={() => navigate('/settings')}>
            <span className="sgm-settings-row__left">
              <span className="material-symbols-outlined">manage_accounts</span>
              <span>
                <span className="sgm-settings-row__label">Account settings</span>
                <span className="sgm-settings-row__hint">Profile, audio, privacy</span>
              </span>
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
          <div className="sgm-settings-row sgm-settings-row--static">
            <span className="sgm-settings-row__left">
              <span className="material-symbols-outlined">graphic_eq</span>
              <span>
                <span className="sgm-settings-row__label">Streaming quality</span>
                <span className="sgm-settings-row__hint">
                  {({ automatic: 'Automatic', high: 'High', 'very-high': 'Very high', lossless: 'Lossless' })[settings.streamingQuality] || 'Very high'}
                </span>
              </span>
            </span>
            <button type="button" className="sgm-section__cta sgm-section__cta--accent" onClick={() => navigate('/settings')}>
              Change
            </button>
          </div>

          <div className="sgm-settings-row sgm-settings-row--static">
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

          <div className="sgm-settings-row sgm-settings-row--static">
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

          <div className="sgm-settings-row sgm-settings-row--static">
            <span className="sgm-settings-row__left">
              <span className="material-symbols-outlined">equalizer</span>
              <span>
                <span className="sgm-settings-row__label">Equalizer</span>
                <span className="sgm-settings-row__hint">{eqEnabled ? 'Active' : 'Off'}</span>
              </span>
            </span>
            <button
              type="button"
              className="sgm-switch"
              role="switch"
              aria-checked={eqEnabled}
              aria-label="Equalizer"
              onClick={() => setEqEnabled(!eqEnabled)}
            />
          </div>
        </div>
      </section>

      <section className="sgm-section">
        <SectionHead title="Equalizer" />
        <div className="sgm-settings-group" style={{ padding: 14 }}>
          <EqualizerControls compact />
        </div>
      </section>

      <section className="sgm-section" style={{ paddingBottom: 8 }}>
        <button
          type="button"
          className="sgm-cta sgm-cta--danger"
          style={{ margin: '0 var(--sgm-page-margin)' }}
          onClick={handleLogout}
        >
          <span className="material-symbols-outlined" style={{ fontSize: 20 }}>logout</span>
          Log out
        </button>
      </section>
    </MobilePage>
  )
}
