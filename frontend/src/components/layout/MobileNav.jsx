import { NavLink } from 'react-router-dom'
import '../mobile/mobile.css'

/**
 * Stitch bottom navigation: Home / Search / Library / Profile.
 * Rendered only below `lg` by AppShell, so desktop is untouched.
 */
const TABS = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/search', label: 'Search', icon: 'search' },
  { to: '/library', label: 'Library', icon: 'library_music' },
  { to: '/profile', label: 'Profile', icon: 'person' },
]

export default function MobileNav() {
  return (
    <nav aria-label="Primary navigation" className="sgm sgm-nav lg:hidden">
      {TABS.map((tab) => (
        <NavLink key={tab.to} to={tab.to} end={tab.end} className="sgm-nav__item">
          <span className="material-symbols-outlined" aria-hidden="true">
            {tab.icon}
          </span>
          <span>{tab.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
