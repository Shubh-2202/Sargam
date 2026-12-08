import { useState } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import { endpoints } from '../lib/api'
import { useAuthStore } from '../store/authStore'
import { AuthShell } from './Login'

export default function ResetPassword() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const setUser = useAuthStore((s) => s.setUser)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const token = params.get('token') || ''

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (password !== confirm) {
      setError('Passwords do not match')
      return
    }
    setLoading(true)
    try {
      const { data } = await endpoints.reset({ token, password })
      setUser(data.user)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title="Set a new password"
      subtitle="Choose something secure."
      footer={
        <div className="pt-gutter-md border-t border-outline-variant text-center">
          <Link to="/login" className="font-body text-body-md text-on-surface-muted hover:text-on-surface">Back to log in</Link>
        </div>
      }
    >
      {!token ? (
        <p className="font-body text-body-md text-error text-center">
          This reset link is missing its token. Request a new one.
        </p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-gutter-md">
          {error && <p className="rounded bg-error/10 text-error text-body-md px-gutter-md py-gutter-xs">{error}</p>}
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-body text-label-lg text-on-surface">New password</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6}
              className="w-full rounded bg-surface-card border border-outline px-gutter-md py-gutter-sm text-body-md text-on-surface focus:border-on-surface focus:outline-none" />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-body text-label-lg text-on-surface">Confirm password</span>
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={6}
              className="w-full rounded bg-surface-card border border-outline px-gutter-md py-gutter-sm text-body-md text-on-surface focus:border-on-surface focus:outline-none" />
          </label>
          <button type="submit" disabled={loading}
            className="w-full inline-flex items-center justify-center rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-sm font-semibold hover:bg-secondary transition-colors disabled:opacity-50">
            {loading ? 'Saving…' : 'Reset password'}
          </button>
        </form>
      )}
    </AuthShell>
  )
}
