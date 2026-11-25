import { Link, NavLink, Outlet } from 'react-router-dom'

const navigation = [
  { label: 'Vue d’ensemble', to: '/student', end: true },
  { label: 'Destinations', to: '/student/destinations', end: false },
  { label: 'Mes vœux', to: '/student/wishes', end: false },
  { label: 'Mon résultat', to: '/student/results', end: false },
]

function StudentLayout() {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" to="/student">
          <span className="brand-mark" aria-hidden="true">
            IM
          </span>
          <span>Inter mobilité</span>
        </Link>

        <nav aria-label="Navigation principale">
          <p className="nav-label">Espace étudiant</p>
          <ul className="nav-list">
            {navigation.map(({ label, to, end }) => (
              <li key={to}>
                <NavLink
                  className={({ isActive }) =>
                    isActive ? 'nav-link active' : 'nav-link'
                  }
                  end={end}
                  to={to}
                >
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="sidebar-note">
          <strong>Votre mobilité</strong>
          Explorez les destinations et préparez vos vœux.
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="profile">
            <span className="profile-mark" aria-hidden="true">
              ET
            </span>
            <span>Espace étudiant</span>
          </div>
        </header>
        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default StudentLayout
