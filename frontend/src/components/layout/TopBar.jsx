import { useEffect, useRef, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import SearchBox from '../ui/SearchBox'

function ProfileMenu({ user }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const navigate = useNavigate()
  const logout = useAuthStore((s) => s.logout)

  useEffect(() => {
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  if (!user) {
    return (
      <div className="flex items-center gap-gutter-sm">
        <Link
          to="/login"
          className="rounded-full px-gutter-md py-gutter-xs text-label-lg text-on-surface-muted hover:text-on-surface transition-colors"
        >
          Log in
        </Link>
        <Link
          to="/signup"
          className="rounded-full bg-primary text-on-primary px-gutter-md py-gutter-xs text-label-lg hover:bg-secondary transition-colors"
        >
          Sign up
        </Link>
      </div>
    )
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-label="User profile menu"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-gutter-xs rounded-full bg-surface-card p-1 pr-gutter-sm hover:bg-surface-elevated transition-colors"
      >
        <span className="w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center text-label-sm font-semibold overflow-hidden">
          {user.profileImage ? (
            <img src={user.profileImage} alt={user.name} className="w-full h-full object-cover" />
          ) : (
            user.initial
          )}
        </span>
        <span className="font-body text-label-lg text-on-surface max-w-[6rem] truncate">{user.name}</span>
        <span className="material-symbols-outlined text-on-surface-muted text-title-md">arrow_drop_down</span>
      </button>

      {open && (
        <div className="absolute right-0 mt-gutter-xs w-52 rounded-md bg-surface-elevated border border-outline shadow-xl overflow-hidden z-50">
          <Link
            to="/settings"
            onClick={() => setOpen(false)}
            className="flex items-center gap-gutter-sm px-gutter-md py-gutter-sm text-body-md text-on-surface hover:bg-surface-card"
          >
            <span className="material-symbols-outlined text-title-md">manage_accounts</span>
            Account
          </Link>
          <Link
            to="/settings"
            onClick={() => setOpen(false)}
            className="flex items-center gap-gutter-sm px-gutter-md py-gutter-sm text-body-md text-on-surface hover:bg-surface-card"
          >
            <span className="material-symbols-outlined text-title-md">tune</span>
            Settings
          </Link>
          <button
            type="button"
            onClick={async () => {
              setOpen(false)
              // logout() runs the centralized teardown: stops all playback,
              // clears player + library state, then redirects below.
              await logout()
              navigate('/login', { replace: true })
            }}
            className="w-full flex items-center gap-gutter-sm px-gutter-md py-gutter-sm text-body-md text-on-surface hover:bg-surface-card text-left"
          >
            <span className="material-symbols-outlined text-title-md">logout</span>
            Log out
          </button>
        </div>
      )}
    </div>
  )
}

export default function TopBar() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)

  return (
    <header className="sticky top-0 z-20 bg-surface-container/95 backdrop-blur border-b border-outline-variant px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md">
      <div className="flex items-center gap-gutter-md flex-1 min-w-0">
        <div className="hidden sm:flex items-center gap-gutter-xs shrink-0">
          <button
            type="button"
            aria-label="Go back"
            onClick={() => navigate(-1)}
            className="w-8 h-8 rounded-full bg-surface flex items-center justify-center text-on-surface-muted hover:text-on-surface transition-colors"
          >
            <span className="material-symbols-outlined text-title-md">chevron_left</span>
          </button>
          <button
            type="button"
            aria-label="Go forward"
            onClick={() => navigate(1)}
            className="w-8 h-8 rounded-full bg-surface flex items-center justify-center text-on-surface-muted hover:text-on-surface transition-colors"
          >
            <span className="material-symbols-outlined text-title-md">chevron_right</span>
          </button>
        </div>

        <div className="w-full max-w-md">
          <SearchBox />
        </div>
      </div>

      <div className="flex items-center gap-gutter-sm shrink-0">
        <ProfileMenu user={user} />
      </div>
    </header>
  )
}
