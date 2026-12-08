import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { endpoints } from '../../lib/api'
import './desktop.css'

/**
 * Desktop create-playlist dialog, bound to the real API.
 * Used by the left sidebar "+" button.
 */
export default function DesktopCreatePlaylist({ open, onClose, onCreated }) {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  if (!open) return null

  const close = () => {
    setName('')
    setError('')
    setSaving(false)
    onClose?.()
  }

  const submit = async (e) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || saving) return
    setSaving(true)
    setError('')
    try {
      const { data } = await endpoints.createPlaylist({ name: trimmed })
      close()
      onCreated?.()
      if (data?.playlist?.id) navigate(`/playlist/${data.playlist.id}`)
    } catch (err) {
      setError(err.message || 'Could not create that playlist.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create playlist"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        background: 'rgba(0,0,0,0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}
    >
      <form
        onSubmit={submit}
        style={{
          width: '100%',
          maxWidth: 420,
          background: 'var(--d-panel)',
          border: '1px solid var(--d-line)',
          borderRadius: 12,
          padding: 24,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <h2 style={{ margin: 0, fontFamily: 'var(--d-display)', fontSize: 24, fontWeight: 700 }}>
          Create playlist
        </h2>

        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Playlist name"
          aria-label="Playlist name"
          style={{
            width: '100%',
            background: 'var(--d-card)',
            border: '1px solid var(--d-line)',
            borderRadius: 8,
            padding: '10px 12px',
            color: 'var(--d-text)',
            fontFamily: 'var(--d-body)',
            fontSize: 14,
            outline: 'none',
          }}
        />

        {error && (
          <p role="alert" style={{ margin: 0, fontSize: 13, color: '#ff5449' }}>{error}</p>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="sgd-btn sgd-btn--secondary" onClick={close}>
            Cancel
          </button>
          <button type="submit" className="sgd-btn sgd-btn--primary" disabled={saving || !name.trim()}>
            {saving ? 'Creating…' : 'Create'}
          </button>
        </div>
      </form>
    </div>
  )
}
