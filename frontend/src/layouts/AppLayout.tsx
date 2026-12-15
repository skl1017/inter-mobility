import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export type NavItem = {
  label: string
  to: string
  end: boolean
}

export type SpaceProps = {
  // Name of the space, e.g. « Espace étudiant ».
  label: string
  // Two letters shown in the profile badge.
  initials: string
  homePath: string
  navigation: NavItem[]
  note: { title: string; text: string }
}

// Shell shared by the student and admin spaces: sidebar, top bar with the
// logged-in account, and the page itself.
function AppLayout({ label, initials, homePath, navigation, note }: SpaceProps) {
  const { state, logout } = useAuth()
  const email = state.status === 'ready' ? state.user?.email : undefined

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" to={homePath}>
          <span className="brand-mark" aria-hidden="true">
            IM
          </span>
          <span>Inter mobilité</span>
        </Link>

        <nav aria-label="Navigation principale">
          <p className="nav-label">{label}</p>
          <ul className="nav-list">
            {navigation.map(({ label: linkLabel, to, end }) => (
              <li key={to}>
                <NavLink
                  className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
                  end={end}
                  to={to}
                >
                  {linkLabel}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="sidebar-note">
          <strong>{note.title}</strong>
          {note.text}
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="profile">
            <span className="profile-mark" aria-hidden="true">
              {initials}
            </span>
            <span>{email ?? label}</span>
          </div>
          <button className="button button-secondary" type="button" onClick={logout}>
            Se déconnecter
          </button>
        </header>
        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default AppLayout
