import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'

function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen flex flex-col justify-between bg-surface p-gutter-lg">
      <header className="flex items-center justify-between max-w-6xl w-full mx-auto">
        <Link to="/" aria-label="SARGAM Home" className="inline-flex items-center">
          <div className="w-10 h-10 aspect-square bg-primary flex items-center justify-center">
            <span className="font-headline text-headline-lg text-on-primary leading-none">S</span>
          </div>
        </Link>
        <Link to="/" className="font-body text-label-lg text-on-surface-muted hover:text-on-surface transition-colors">
          Need help?
        </Link>
      </header>

      <main className="flex items-center justify-center py-gutter-xl">
        <div className="w-full max-w-md rounded-lg bg-surface-container border border-outline p-gutter-xl flex flex-col gap-gutter-lg">
          <div className="text-center flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg md:text-display-lg text-on-surface">{title}</h1>
            <p className="font-body text-body-md text-on-surface-muted tracking-wide">{subtitle}</p>
          </div>
          {children}
          {footer}
        </div>
      </main>

      <footer className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-center gap-gutter-lg text-on-surface-muted">
        <span className="font-body text-label-sm">Terms and Conditions</span>
        <span className="font-body text-label-sm">Privacy Policy</span>
        <span className="font-body text-label-sm">© 2026 SARGAM Audio</span>
      </footer>
    </div>
  )
}

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const login = useAuthStore((s) => s.login)
  const loading = useAuthStore((s) => s.loading)
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await login(identifier, password)
      navigate(location.state?.from || '/', { replace: true })
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <AuthShell
      title="Log in to SARGAM"
      subtitle="MUSIC THAT MOVES YOU."
      footer={
        <div className="pt-gutter-md border-t border-outline-variant text-center">
          <p className="font-body text-body-md text-on-surface-muted">
            Don't have an account?{' '}
            <Link to="/signup" className="text-on-surface font-semibold hover:text-primary underline ml-1">
              Sign up for SARGAM
            </Link>
          </p>
        </div>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-gutter-md">
        {error && <p className="rounded bg-error/10 text-error text-body-md px-gutter-md py-gutter-xs">{error}</p>}
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-body text-label-lg text-on-surface">Email or username</span>
          <input
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="Enter your email"
            autoComplete="username"
            className="w-full rounded bg-surface-card border border-outline px-gutter-md py-gutter-sm text-body-md text-on-surface placeholder-on-surface-muted focus:border-on-surface focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-body text-label-lg text-on-surface">Password</span>
          <div className="relative flex items-center">
            <input
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              className="w-full rounded bg-surface-card border border-outline pl-gutter-md pr-10 py-gutter-sm text-body-md text-on-surface placeholder-on-surface-muted focus:border-on-surface focus:outline-none"
            />
            <button
              type="button"
              aria-label={showPw ? 'Hide password' : 'Show password'}
              onClick={() => setShowPw((v) => !v)}
              className="absolute right-gutter-sm text-on-surface-muted hover:text-on-surface"
            >
              <span className="material-symbols-outlined text-title-md">{showPw ? 'visibility_off' : 'visibility'}</span>
            </button>
          </div>
        </label>

        <div className="flex items-center justify-end">
          <Link to="/forgot-password" className="font-body text-label-lg text-on-surface hover:text-primary transition-colors">
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full mt-gutter-xs inline-flex items-center justify-center rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-sm font-semibold hover:bg-secondary transition-colors disabled:opacity-50"
        >
          {loading ? 'Logging in…' : 'Log in to SARGAM'}
        </button>
      </form>
    </AuthShell>
  )
}

export { AuthShell }
