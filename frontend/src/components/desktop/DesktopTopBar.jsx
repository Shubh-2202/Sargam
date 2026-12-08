import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import SearchBox from '../ui/SearchBox'
import './desktop.css'

/** Centre-column top navigation: back / forward, search, profile menu. */
export default function DesktopTopBar() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const handleLogout = async () => {
    setOpen(false)
    // Centralized teardown stops playback, clears player + library state.
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="sgd-topbar">
      <div className="sgd-topbar__left">
        <div className="sgd-topbar__nav">
          <button
            type="button"
            className="sgd-topbar__navbtn"
            onClick={() => navigate(-1)}
            aria-label="Go back"
          >
            <span className="material-symbols-outlined">chevron_left</span>
          </button>
          <button
            type="button"
            className="sgd-topbar__navbtn"
            onClick={() => navigate(1)}
            aria-label="Go forward"
          >
            <span className="material-symbols-outlined">chevron_right</span>
          </button>
        </div>

        <div style={{ flex: 1, minWidth: 0, maxWidth: 320 }}>
          <SearchBox placeholder="What do you want to play?" />
        </div>
      </div>

      <div className="sgd-profile" ref={ref}>
        <button
          type="button"
          className="sgd-profile__btn"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label="User profile menu"
        >
          <span className="sgd-profile__avatar">
            {user?.profileImage ? <img src={user.profileImage} alt="" /> : user?.initial || 'S'}
          </span>
          <span className="sgd-profile__name">{user?.name || 'Account'}</span>
          <span className="material-symbols-outlined" style={{ fontSize: 18, color: 'var(--d-muted)' }}>
            expand_more
          </span>
        </button>

        {open && (
          <div className="sgd-profile__menu" role="menu">
            <Link to="/settings" className="sgd-profile__item" role="menuitem" onClick={() => setOpen(false)}>
              <span className="material-symbols-outlined">manage_accounts</span>
              Account &amp; settings
            </Link>
            <Link to="/library" className="sgd-profile__item" role="menuitem" onClick={() => setOpen(false)}>
              <span className="material-symbols-outlined">library_music</span>
              Your library
            </Link>
            <Link to="/liked" className="sgd-profile__item" role="menuitem" onClick={() => setOpen(false)}>
              <span className="material-symbols-outlined">favorite</span>
              Liked songs
            </Link>
            <button type="button" className="sgd-profile__item" role="menuitem" onClick={handleLogout}>
              <span className="material-symbols-outlined">logout</span>
              Log out
            </button>
          </div>
        )}
      </div>
    </header>
  )
}
