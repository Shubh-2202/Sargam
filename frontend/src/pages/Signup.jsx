import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { AuthShell } from './Login'

export default function Signup() {
  const navigate = useNavigate()
  const register = useAuthStore((s) => s.register)
  const loading = useAuthStore((s) => s.loading)
  const [form, setForm] = useState({ username: '', email: '', password: '', displayName: '' })
  const [error, setError] = useState('')

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await register(form)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="MUSIC THAT MOVES YOU."
      footer={
        <div className="pt-gutter-md border-t border-outline-variant text-center">
          <p className="font-body text-body-md text-on-surface-muted">
            Already have an account?{' '}
            <Link to="/login" className="text-on-surface font-semibold hover:text-primary underline ml-1">
              Log in
            </Link>
          </p>
        </div>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-gutter-md">
        {error && <p className="rounded bg-error/10 text-error text-body-md px-gutter-md py-gutter-xs">{error}</p>}

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-body text-label-lg text-on-surface">Display name</span>
          <input value={form.displayName} onChange={update('displayName')} placeholder="Enter your name"
            className="w-full rounded bg-surface-card border border-outline px-gutter-md py-gutter-sm text-body-md text-on-surface placeholder-on-surface-muted focus:border-on-surface focus:outline-none" />
        </label>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-body text-label-lg text-on-surface">Username</span>
          <input value={form.username} onChange={update('username')} required minLength={3} placeholder="Choose a username"
            className="w-full rounded bg-surface-card border border-outline px-gutter-md py-gutter-sm text-body-md text-on-surface placeholder-on-surface-muted focus:border-on-surface focus:outline-none" />
        </label>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-body text-label-lg text-on-surface">Email</span>
          <input type="email" value={form.email} onChange={update('email')} required placeholder="Enter your email"
            className="w-full rounded bg-surface-card border border-outline px-gutter-md py-gutter-sm text-body-md text-on-surface placeholder-on-surface-muted focus:border-on-surface focus:outline-none" />
        </label>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-body text-label-lg text-on-surface">Password</span>
          <input type="password" value={form.password} onChange={update('password')} required minLength={6} placeholder="Enter your password"
            className="w-full rounded bg-surface-card border border-outline px-gutter-md py-gutter-sm text-body-md text-on-surface placeholder-on-surface-muted focus:border-on-surface focus:outline-none" />
        </label>

        <button type="submit" disabled={loading}
          className="w-full mt-gutter-xs inline-flex items-center justify-center rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-sm font-semibold hover:bg-secondary transition-colors disabled:opacity-50">
          {loading ? 'Creating account…' : 'Sign up for SARGAM'}
        </button>
      </form>
    </AuthShell>
  )
}
