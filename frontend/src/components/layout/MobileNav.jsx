import { NavLink } from 'react-router-dom'

const tabs = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/search', label: 'Search', icon: 'search' },
  { to: '/explore', label: 'Explore', icon: 'explore' },
  { to: '/library', label: 'Your Library', icon: 'library_music' },
]

export default function MobileNav() {
  return (
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden grid grid-cols-4 px-gutter-sm py-gutter-xs bg-surface border-t border-outline-variant"
    >
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 py-gutter-xs transition-colors ${
              isActive ? 'text-on-surface' : 'text-on-surface-muted'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <span className={`material-symbols-outlined text-title-lg ${isActive ? 'text-primary ms-fill' : ''}`}>
                {tab.icon}
              </span>
              <span className="font-body text-label-sm">{tab.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
