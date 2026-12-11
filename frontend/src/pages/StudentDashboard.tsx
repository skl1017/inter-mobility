import { useEffect, useState } from 'react'
import { getApiHealth } from '../api/client'

type HealthState =
  | { status: 'loading' }
  | { status: 'success' }
  | { status: 'error'; message: string }

function StudentDashboard() {
  const [health, setHealth] = useState<HealthState>({ status: 'loading' })

  useEffect(() => {
    let active = true

    getApiHealth().then(
      () => {
        if (active) {
          setHealth({ status: 'success' })
        }
      },
      (error: unknown) => {
        if (active) {
          setHealth({
            status: 'error',
            message:
              error instanceof Error
                ? error.message
                : 'Une erreur inconnue est survenue.',
          })
        }
      },
    )

    return () => {
      active = false
    }
  }, [])

  const healthMessage =
    health.status === 'loading'
      ? 'Vérification de la connexion au backend…'
      : health.status === 'success'
        ? 'Le backend est disponible.'
        : health.message

  return (
    <section className="page-section">
      <p className="eyebrow">Votre parcours</p>
      <h1>Bienvenue dans votre espace étudiant</h1>
      <p className="page-intro">
        Retrouvez ici les étapes de votre projet de mobilité internationale.
      </p>

      <section className="welcome-card" aria-labelledby="welcome-heading">
        <div>
          <p className="eyebrow">Projet de mobilité</p>
          <h2 id="welcome-heading">Une expérience à construire</h2>
          <p>
            Découvrez les destinations et préparez vos choix pour votre prochain
            séjour.
          </p>
        </div>
        <span className="welcome-number" aria-hidden="true">
          2026
        </span>
      </section>

      <h2 className="section-heading">État du service</h2>
      <div
        className="status-card"
        role={health.status === 'error' ? 'alert' : 'status'}
      >
        <span
          className={`status-indicator ${health.status}`}
          aria-hidden="true"
        />
        <div>
          <h3>Connexion au backend</h3>
          <p>{healthMessage}</p>
        </div>
      </div>
    </section>
  )
}

export default StudentDashboard
