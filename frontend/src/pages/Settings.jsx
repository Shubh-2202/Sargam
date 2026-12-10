import { useRef, useState } from 'react'
import { useAuthStore } from '../store/authStore'
import { endpoints } from '../lib/api'
import { readImageFile } from '../lib/image'
import Spinner from '../components/ui/Spinner'
import Toggle from '../components/ui/Toggle'
import Button from '../components/ui/Button'
import EqualizerControls from '../components/audio/Equalizer'

const QUALITY_OPTIONS = [
  { value: 'very-high', label: 'Very High (320 kbps)' },
  { value: 'lossless', label: 'Lossless FLAC (24-bit)' },
  { value: 'high', label: 'High (160 kbps)' },
  { value: 'automatic', label: 'Automatic' },
]

function Row({ title, description, children, border = true }) {
  return (
    <div className={`flex items-center justify-between gap-gutter-lg ${border ? 'pt-gutter-sm border-t border-outline-variant' : ''}`}>
      <div className="flex flex-col gap-gutter-xs">
        <span className="font-body text-title-md text-on-surface">{title}</span>
        {description && <span className="font-body text-body-md text-on-surface-muted">{description}</span>}
      </div>
      {children}
    </div>
  )
}

export default function Settings() {
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const [saving, setSaving] = useState(false)
  const [displayName, setDisplayName] = useState(user?.displayName || user?.name || '')
  const [country, setCountry] = useState(user?.country || '')
  const [profileImage, setProfileImage] = useState(user?.profileImage || '')
  const [uploading, setUploading] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const [savedNote, setSavedNote] = useState('')
  const photoInputRef = useRef(null)

  const settings = user?.settings || {}
  const settingsQueue = useRef(Promise.resolve())

  /**
   * Persist one setting. Writes are serialised through a promise queue and the
   * UI is updated optimistically with a merge, so flipping several switches
   * quickly can never race, clobber each other, or bounce back to the previous
   * value when an older response lands last.
   */
  const updateSetting = (key, value) => {
    const current = useAuthStore.getState().user
    if (!current) return
    const previousValue = current.settings?.[key]

    setUser({ ...current, settings: { ...(current.settings || {}), [key]: value } })
    setSaving(true)

    settingsQueue.current = settingsQueue.current.then(async () => {
      try {
        const { data } = await endpoints.updateSettings({ [key]: value })
        const latest = useAuthStore.getState().user
        setUser({
          ...latest,
          ...data.user,
          settings: { ...(data.user.settings || {}), ...(latest?.settings || {}) },
        })
        flash('Saved')
      } catch {
        // Roll back only this key; leave any newer in-flight changes intact.
        const latest = useAuthStore.getState().user
        setUser({
          ...latest,
          settings: { ...(latest?.settings || {}), [key]: previousValue },
        })
      } finally {
        setSaving(false)
      }
    })
  }

  const flash = (msg) => {
    setSavedNote(msg)
    setTimeout(() => setSavedNote(''), 1800)
  }

  const saveProfile = async () => {
    setSaving(true)
    try {
      const { data } = await endpoints.updateProfile({ displayName, country, profileImage })
      setUser(data.user)
      flash('Profile saved')
    } catch {
      /* ignore */
    } finally {
      setSaving(false)
    }
  }

  const choosePhoto = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploading(true)
    setPhotoError('')
    try {
      const dataUrl = await readImageFile(file, { max: 256, quality: 0.86 })
      setProfileImage(dataUrl)
      flash('Photo ready — click Save profile')
    } catch (err) {
      setPhotoError(err.message || 'Could not read that image')
    } finally {
      setUploading(false)
    }
  }

  if (!user) return null

  return (
    <div className="sgd-settings">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface">Settings</h1>
          <p className="font-body text-body-md text-on-surface-muted">
            Manage your account, playback, privacy, and connected devices.
          </p>
        </div>
        {savedNote && <span className="font-body text-label-sm text-success">{savedNote}</span>}
      </div>

      {/* Account */}
      <section className="flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-md text-on-surface">Account & Profile</h2>
        <div className="rounded-md bg-surface-card p-gutter-lg border border-outline-variant flex flex-col gap-gutter-md">
          <div className="flex items-center gap-gutter-md pb-gutter-md border-b border-outline-variant">
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
              <label
                className="sgd-avatar-edit"
                style={{
                  position: 'relative',
                  width: 64,
                  height: 64,
                  borderRadius: '50%',
                  overflow: 'hidden',
                  background: 'var(--d-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                  fontWeight: 600,
                  fontSize: 24,
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
                title="Upload profile photo"
              >
                {profileImage ? (
                  <img src={profileImage} alt={user.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  user.initial
                )}
                <span
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'rgba(0,0,0,0.45)',
                    transition: 'opacity 140ms ease',
                  }}
                  className="sgd-avatar-overlay"
                >
                  {uploading ? (
                    <Spinner light size={20} />
                  ) : (
                    <span className="material-symbols-outlined" style={{ fontSize: 22 }}>photo_camera</span>
                  )}
                </span>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={choosePhoto}
                  style={{ display: 'none' }}
                />
              </label>
              {profileImage && (
                <button
                  type="button"
                  onClick={() => setProfileImage('')}
                  style={{ border: 0, background: 'none', color: 'var(--d-muted)', fontSize: 11, cursor: 'pointer' }}
                >
                  Remove
                </button>
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <p className="font-body text-title-lg text-on-surface">{user.name}</p>
              <p className="font-body text-body-md text-on-surface-muted">@{user.username} • {user.email}</p>
              {photoError ? (
                <p style={{ margin: '4px 0 0', fontSize: 12, color: '#ff6b6b' }}>{photoError}</p>
              ) : (
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  disabled={uploading}
                  style={{
                    marginTop: 6,
                    border: 0,
                    background: 'none',
                    color: 'var(--d-primary)',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  {uploading ? 'Processing…' : 'Change photo'}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-body text-label-lg text-on-surface">Display name</span>
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded bg-surface-elevated border border-outline px-gutter-md py-gutter-sm text-body-md text-on-surface focus:border-on-surface focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-body text-label-lg text-on-surface">Country or region</span>
              <input
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full rounded bg-surface-elevated border border-outline px-gutter-md py-gutter-sm text-body-md text-on-surface focus:border-on-surface focus:outline-none"
              />
            </label>
          </div>
          <div>
            <Button variant="secondary" size="sm" onClick={saveProfile} disabled={saving}>Save profile</Button>
          </div>
        </div>
      </section>

      {/* Playback */}
      <section className="flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-md text-on-surface">Playback & Audio Quality</h2>
        <div className="rounded-md bg-surface-card p-gutter-lg border border-outline-variant flex flex-col gap-gutter-md">
          <Row title="Streaming quality" description="Higher quality uses more bandwidth." border={false}>
            <select
              value={settings.streamingQuality || 'very-high'}
              onChange={(e) => updateSetting('streamingQuality', e.target.value)}
              className="rounded bg-surface-elevated border border-outline px-gutter-md py-gutter-xs text-body-md text-on-surface focus:border-on-surface focus:outline-none"
            >
              {QUALITY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Row>

          <Row title="Crossfade songs" description={`Smoothly blend between tracks (${settings.crossfade ?? 6} seconds).`}>
            <input
              type="range"
              min={0}
              max={12}
              value={settings.crossfade ?? 6}
              onChange={(e) => updateSetting('crossfade', Number(e.target.value))}
              className="w-40 accent-primary"
            />
          </Row>

          <Row title="Autoplay similar songs" description="Keep listening to similar tracks when your queue ends.">
            <Toggle checked={settings.autoplay ?? true} onChange={(v) => updateSetting('autoplay', v)} label="Autoplay" />
          </Row>

          <Row title="Normalize volume" description="Set the same volume level for all tracks.">
            <Toggle checked={settings.normalizeVolume ?? true} onChange={(v) => updateSetting('normalizeVolume', v)} label="Normalize volume" />
          </Row>

          <Row title="Mono audio" description="Play the same audio channel on both speakers.">
            <Toggle checked={settings.monoAudio ?? false} onChange={(v) => updateSetting('monoAudio', v)} label="Mono audio" />
          </Row>
        </div>
      </section>

      {/* Equalizer */}
      <section className="flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-md text-on-surface">Equalizer</h2>
        <div className="rounded-md bg-surface-card p-gutter-lg border border-outline-variant">
          <EqualizerControls compact />
        </div>
      </section>

      {/* Privacy */}
      <section className="flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-md text-on-surface">Privacy, Social & Notifications</h2>
        <div className="rounded-md bg-surface-card p-gutter-lg border border-outline-variant flex flex-col gap-gutter-md">
          <Row title="Private session" description="Listen anonymously without updating public activity." border={false}>
            <Toggle checked={settings.privateSession ?? false} onChange={(v) => updateSetting('privateSession', v)} label="Private session" />
          </Row>
          <Row title="Share listening activity" description="Let followers see what you're playing.">
            <Toggle checked={settings.shareActivity ?? true} onChange={(v) => updateSetting('shareActivity', v)} label="Share activity" />
          </Row>
          <Row title="New release alerts" description="Get alerts when followed artists drop new music.">
            <Toggle checked={settings.releaseAlerts ?? true} onChange={(v) => updateSetting('releaseAlerts', v)} label="Release alerts" />
          </Row>
          <Row title="Email notifications" description="Receive occasional emails about your account.">
            <Toggle checked={settings.emailNotifications ?? false} onChange={(v) => updateSetting('emailNotifications', v)} label="Email notifications" />
          </Row>
        </div>
      </section>

      {/* Plan */}
      <section className="flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-md text-on-surface">Plan</h2>
        <div className="rounded-md bg-surface-card p-gutter-lg border border-outline flex flex-wrap items-center justify-between gap-gutter-md">
          <div>
            <span className="inline-block rounded-full bg-primary text-on-primary px-gutter-sm py-0.5 font-body text-label-sm uppercase mb-gutter-xs">
              Current plan
            </span>
            <h3 className="font-headline text-headline-md text-on-surface">
              {user.isPremium ? 'SARGAM Premium' : 'SARGAM Free'}
            </h3>
            <p className="font-body text-body-md text-on-surface-muted max-w-lg">
              {user.isPremium
                ? 'You have full access — lossless audio, offline downloads, and ad-free listening.'
                : 'You are on the free plan. Enjoy unlimited streaming with your full library, playlists, and listening history.'}
            </p>
          </div>
          {user.isPremium && (
            <span className="inline-flex items-center gap-gutter-xs rounded-full bg-primary/15 text-primary px-gutter-md py-gutter-xs font-body text-label-lg">
              <span className="material-symbols-outlined text-title-md ms-fill">workspace_premium</span>
              Premium active
            </span>
          )}
        </div>
      </section>
    </div>
  )
}
