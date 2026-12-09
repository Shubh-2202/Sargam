import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { endpoints } from '../../lib/api'
import { useAuthStore } from '../../store/authStore'
import { useUiStore } from '../../store/uiStore'
import EqualizerControls from '../../components/audio/Equalizer'
import { MobilePage, SectionHead } from '../../components/mobile/MobileUI'

const QUALITY_OPTIONS = [
  { value: 'very-high', label: 'Very high (320 kbps)' },
  { value: 'lossless', label: 'Lossless FLAC' },
  { value: 'high', label: 'High (160 kbps)' },
  { value: 'automatic', label: 'Automatic' },
]

function Switch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      aria-label={label}
      className="sgm-switch"
      onClick={() => onChange(!checked)}
    />
  )
}

/** Mobile settings — every control reflects and persists the real state. */
export default function MobileSettings() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const logout = useAuthStore((s) => s.logout)
  const doodlesEnabled = useUiStore((s) => s.doodlesEnabled)
  const toggleDoodles = useUiStore((s) => s.toggleDoodles)

  const [displayName, setDisplayName] = useState(user?.displayName || user?.name || '')
  const [country, setCountry] = useState(user?.country || '')
  const [saving, setSaving] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  const settings = user?.settings || {}

  const flash = (msg) => {
    setNote(msg)
    window.setTimeout(() => setNote(''), 1800)
  }

  const updateSetting = async (key, value) => {
    if (!user) return
    const previous = user.settings
    setUser({ ...user, settings: { ...settings, [key]: value } })
    setSaving(true)
    setError('')
    try {
      const { data } = await endpoints.updateSettings({ [key]: value })
      setUser(data.user)
      flash('Saved')
    } catch (err) {
      setUser({ ...user, settings: previous })
      setError(err.message || 'Could not save that setting.')
    } finally {
      setSaving(false)
    }
  }

  const saveProfile = async (e) => {
    e.preventDefault()
    if (!user) return
    setSaving(true)
    setError('')
    try {
      const { data } = await endpoints.updateProfile({ displayName, country })
      setUser(data.user)
      flash('Profile saved')
    } catch (err) {
      setError(err.message || 'Could not save your profile.')
    } finally {
      setSaving(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  if (!user) {
    return (
      <MobilePage>
        <header className="sgm-header">
          <h1 className="sgm-page-title">Settings</h1>
        </header>
      </MobilePage>
    )
  }

  const crossfade = settings.crossfade ?? 6

  return (
    <MobilePage>
      <header className="sgm-header">
        <button type="button" className="sgm-iconbtn" onClick={() => navigate(-1)} aria-label="Back">
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <h1 className="sgm-page-title">Settings</h1>
        <span style={{ width: 40 }} aria-hidden="true" />
      </header>

      {(note || error) && (
        <p
          role="status"
          className="sgm-empty__text"
          style={{ padding: '0 var(--sgm-page-margin)', color: error ? 'var(--sgm-danger)' : 'var(--sgm-muted)' }}
        >
          {error || note}
        </p>
      )}

      <section className="sgm-section">
        <SectionHead title="Account" />
        <form className="sgm-form" onSubmit={saveProfile}>
          <label className="sgm-field">
            <span className="sgm-field__label">Display name</span>
            <input
              className="sgm-input"
              value={displayName}
              maxLength={50}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </label>
          <label className="sgm-field">
            <span className="sgm-field__label">Country or region</span>
            <input
              className="sgm-input"
              value={country}
              maxLength={60}
              onChange={(e) => setCountry(e.target.value)}
            />
          </label>
          <div className="sgm-settings-row sgm-settings-row--static" style={{ padding: '4px 0', borderBottom: 0 }}>
            <span className="sgm-settings-row__hint">
              @{user.username} · {user.email}
            </span>
            <button type="submit" className="sgm-cta" disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </section>

      <section className="sgm-section">
        <SectionHead title="Audio quality" />
        <div className="sgm-settings-group">
          <div className="sgm-settings-row sgm-settings-row--static">
            <span className="sgm-settings-row__left">
              <span className="material-symbols-outlined">graphic_eq</span>
              <span>
                <span className="sgm-settings-row__label">Streaming quality</span>
                <span className="sgm-settings-row__hint">Higher quality uses more data</span>
              </span>
            </span>
            <select
              className="sgm-select"
              style={{
                width: 'auto',
                minWidth: 0,
                maxWidth: 158,
                minHeight: 36,
                fontSize: 12,
                padding: '6px 28px 6px 10px',
                textAlign: 'right',
                backgroundPosition: 'calc(100% - 13px) calc(50% + 1px), calc(100% - 8px) calc(50% + 1px)',
              }}
              value={settings.streamingQuality || 'very-high'}
              onChange={(e) => updateSetting('streamingQuality', e.target.value)}
              aria-label="Streaming quality"
            >
              {QUALITY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div className="sgm-settings-row sgm-settings-row--static">
            <span className="sgm-settings-row__left" style={{ flex: 1 }}>
              <span className="material-symbols-outlined">swipe</span>
              <span style={{ flex: 1 }}>
                <span className="sgm-settings-row__label">Crossfade · {crossfade}s</span>
                <input
                  type="range"
                  className="sgm-range"
                  min="0"
                  max="12"
                  value={crossfade}
                  style={{ '--range-fill': `${(crossfade / 12) * 100}%` }}
                  onChange={(e) => updateSetting('crossfade', Number(e.target.value))}
                  aria-label="Crossfade duration"
                />
              </span>
            </span>
          </div>
        </div>
      </section>

      <section className="sgm-section">
        <SectionHead title="Playback" />
        <div className="sgm-settings-group">
          <div className="sgm-settings-row sgm-settings-row--static">
            <span className="sgm-settings-row__left">
              <span className="material-symbols-outlined">volume_up</span>
              <span>
                <span className="sgm-settings-row__label">Normalize volume</span>
                <span className="sgm-settings-row__hint">Keep loudness consistent</span>
              </span>
            </span>
            <Switch
              checked={settings.normalizeVolume ?? true}
              onChange={(v) => updateSetting('normalizeVolume', v)}
              label="Normalize volume"
            />
          </div>
          <div className="sgm-settings-row sgm-settings-row--static">
            <span className="sgm-settings-row__left">
              <span className="material-symbols-outlined">play_circle</span>
              <span>
                <span className="sgm-settings-row__label">Autoplay</span>
                <span className="sgm-settings-row__hint">Keep similar music playing</span>
              </span>
            </span>
            <Switch
              checked={settings.autoplay ?? true}
              onChange={(v) => updateSetting('autoplay', v)}
              label="Autoplay"
            />
          </div>
          <div className="sgm-settings-row sgm-settings-row--static">
            <span className="sgm-settings-row__left">
              <span className="material-symbols-outlined">hearing</span>
              <span>
                <span className="sgm-settings-row__label">Mono audio</span>
                <span className="sgm-settings-row__hint">One channel on both speakers</span>
              </span>
            </span>
            <Switch
              checked={settings.monoAudio ?? false}
              onChange={(v) => updateSetting('monoAudio', v)}
              label="Mono audio"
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

      <section className="sgm-section">
        <SectionHead title="Privacy" />
        <div className="sgm-settings-group">
          <div className="sgm-settings-row sgm-settings-row--static">
            <span className="sgm-settings-row__left">
              <span className="material-symbols-outlined">visibility_off</span>
              <span>
                <span className="sgm-settings-row__label">Private session</span>
                <span className="sgm-settings-row__hint">Hide your listening activity</span>
              </span>
            </span>
            <Switch
              checked={settings.privateSession ?? false}
              onChange={(v) => updateSetting('privateSession', v)}
              label="Private session"
            />
          </div>
          <div className="sgm-settings-row sgm-settings-row--static">
            <span className="sgm-settings-row__left">
              <span className="material-symbols-outlined">groups</span>
              <span>
                <span className="sgm-settings-row__label">Share activity</span>
                <span className="sgm-settings-row__hint">Let followers see what you play</span>
              </span>
            </span>
            <Switch
              checked={settings.shareActivity ?? true}
              onChange={(v) => updateSetting('shareActivity', v)}
              label="Share listening activity"
            />
          </div>
          <div className="sgm-settings-row sgm-settings-row--static">
            <span className="sgm-settings-row__left">
              <span className="material-symbols-outlined">notifications</span>
              <span>
                <span className="sgm-settings-row__label">New release alerts</span>
                <span className="sgm-settings-row__hint">Alerts from artists you follow</span>
              </span>
            </span>
            <Switch
              checked={settings.releaseAlerts ?? true}
              onChange={(v) => updateSetting('releaseAlerts', v)}
              label="Release alerts"
            />
          </div>
          <div className="sgm-settings-row sgm-settings-row--static">
            <span className="sgm-settings-row__left">
              <span className="material-symbols-outlined">mail</span>
              <span>
                <span className="sgm-settings-row__label">Email notifications</span>
                <span className="sgm-settings-row__hint">Occasional account emails</span>
              </span>
            </span>
            <Switch
              checked={settings.emailNotifications ?? false}
              onChange={(v) => updateSetting('emailNotifications', v)}
              label="Email notifications"
            />
          </div>
        </div>
      </section>

      <section className="sgm-section">
        <SectionHead title="Appearance" />
        <div className="sgm-settings-group">
          <div className="sgm-settings-row sgm-settings-row--static">
            <span className="sgm-settings-row__left">
              <span className="material-symbols-outlined">draw</span>
              <span>
                <span className="sgm-settings-row__label">Hand-drawn doodles</span>
                <span className="sgm-settings-row__hint">Decorative music sketches</span>
              </span>
            </span>
            <Switch checked={doodlesEnabled} onChange={toggleDoodles} label="Hand-drawn doodles" />
          </div>
        </div>
      </section>

      <section className="sgm-section" style={{ paddingBottom: 8 }}>
        <button type="button" className="sgm-cta sgm-cta--danger" style={{ margin: '0 var(--sgm-page-margin)' }} onClick={handleLogout}>
          <span className="material-symbols-outlined" style={{ fontSize: 20 }}>logout</span>
          Log out
        </button>
      </section>
    </MobilePage>
  )
}
