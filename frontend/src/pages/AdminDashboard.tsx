import { Link } from 'react-router-dom'

function AdminDashboard() {
  return (
    <section className="page-section">
      <p className="eyebrow">Administration</p>
      <h1>Espace administration</h1>
      <p className="page-intro">
        Consultez les étudiants et leurs vœux, puis lancez l’affectation des places.
      </p>
      <p>
        <Link to="/admin/students">Voir les étudiants et leurs vœux</Link>
        {' · '}
        <Link to="/admin/criteria">Modifier les critères</Link>
        {' · '}
        <Link to="/admin/simulation">Lancer une affectation</Link>
        {' · '}
        <Link to="/admin/generation">Changer les seeds des données</Link>
      </p>
    </section>
  )
}

export default AdminDashboard
