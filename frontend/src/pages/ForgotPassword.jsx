import { useState } from 'react'
import { Link } from 'react-router-dom'
import { endpoints } from '../lib/api'
import { AuthShell } from './Login'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await endpoints.forgot({ email })
      setSent(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="We'll help you get back in."
      footer={
        <div className="pt-gutter-md border-t border-outline-variant text-center">
          <p className="font-body text-body-md text-on-surface-muted">
            Remembered it?{' '}
            <Link to="/login" className="text-on-surface font-semibold hover:text-primary underline ml-1">Log in</Link>
          </p>
        </div>
      }
    >
      {sent ? (
        <div className="flex flex-col gap-gutter-md text-center">
          <p className="font-body text-body-md text-on-surface">
            If an account exists for <span className="text-primary">{email}</span>, a reset link has been generated.
          </p>
          <p className="font-body text-label-sm text-on-surface-muted">
            In development, check the server console for the reset link.
          </p>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-gutter-md">
          {error && <p className="rounded bg-error/10 text-error text-body-md px-gutter-md py-gutter-xs">{error}</p>}
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-body text-label-lg text-on-surface">Email address</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com"
              className="w-full rounded bg-surface-card border border-outline px-gutter-md py-gutter-sm text-body-md text-on-surface placeholder-on-surface-muted focus:border-on-surface focus:outline-none" />
          </label>
          <button type="submit" disabled={loading}
            className="w-full inline-flex items-center justify-center rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-sm font-semibold hover:bg-secondary transition-colors disabled:opacity-50">
            {loading ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      )}
    </AuthShell>
  )
}
