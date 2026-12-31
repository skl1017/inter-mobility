import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth/AuthContext'
import AuthProvider from './auth/AuthProvider'
import { homePath } from './auth/homePath'
import RequireRole from './auth/RequireRole'
import AppLayout, { type SpaceProps } from './layouts/AppLayout'
import AdminCriteriaPage from './pages/AdminCriteriaPage'
import AdminDashboard from './pages/AdminDashboard'
import AdminExecutionPage from './pages/AdminExecutionPage'
import AdminExecutionsPage from './pages/AdminExecutionsPage'
import AdminGenerationPage from './pages/AdminGenerationPage'
import AdminSimulationPage from './pages/AdminSimulationPage'
import AdminStudentsPage from './pages/AdminStudentsPage'
import LoginPage from './pages/LoginPage'
import StudentDashboard from './pages/StudentDashboard'
import StudentDestinationPage from './pages/StudentDestinationPage'
import StudentDestinationsPage from './pages/StudentDestinationsPage'
import StudentSection from './pages/StudentSection'
import StudentWishesPage from './pages/StudentWishesPage'
import './App.css'

const studentSpace: SpaceProps = {
  label: 'Espace étudiant',
  initials: 'ET',
  homePath: '/student',
  navigation: [
    { label: 'Vue d’ensemble', to: '/student', end: true },
    { label: 'Destinations', to: '/student/destinations', end: false },
    { label: 'Mes vœux', to: '/student/wishes', end: false },
    { label: 'Mon résultat', to: '/student/results', end: false },
  ],
  note: {
    title: 'Votre mobilité',
    text: 'Explorez les destinations et préparez vos vœux.',
  },
}

const adminSpace: SpaceProps = {
  label: 'Espace administration',
  initials: 'AD',
  homePath: '/admin',
  navigation: [
    { label: 'Vue d’ensemble', to: '/admin', end: true },
    { label: 'Étudiants', to: '/admin/students', end: false },
    { label: 'Critères', to: '/admin/criteria', end: false },
    { label: 'Simulation', to: '/admin/simulation', end: false },
    { label: 'Données', to: '/admin/generation', end: false },
  ],
  note: {
    title: 'Affectations',
    text: 'Consultez les vœux et lancez les simulations.',
  },
}

// Sends each visitor to the right place: login page or their own space.
function HomeRedirect() {
  const { state } = useAuth()
  if (state.status === 'loading') {
    return <p role="status">Chargement de votre session…</p>
  }
  return <Navigate to={state.user ? homePath[state.user.role] : '/login'} replace />
}

function NotFound() {
  return (
    <main className="centered-page">
      <section className="page-section">
        <p className="eyebrow">Erreur 404</p>
        <h1>Cette page n’existe pas</h1>
        <p className="page-intro">Vérifiez l’adresse ou revenez à l’accueil.</p>
        <Link to="/">Revenir à l’accueil</Link>
      </section>
    </main>
  )
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />
          <Route path="/login" element={<LoginPage />} />
          <Route element={<RequireRole role="student" />}>
            <Route path="/student" element={<AppLayout {...studentSpace} />}>
              <Route index element={<StudentDashboard />} />
              <Route path="destinations" element={<StudentDestinationsPage />} />
              <Route path="destinations/:destinationId" element={<StudentDestinationPage />} />
              <Route path="wishes" element={<StudentWishesPage />} />
              <Route
                path="results"
                element={
                  <StudentSection
                    title="Mon résultat"
                    description="Le résultat de votre affectation apparaîtra ici."
                    step="03"
                  />
                }
              />
            </Route>
          </Route>
          <Route element={<RequireRole role="admin" />}>
            <Route path="/admin" element={<AppLayout {...adminSpace} />}>
              <Route index element={<AdminDashboard />} />
              <Route path="students" element={<AdminStudentsPage />} />
              <Route path="criteria" element={<AdminCriteriaPage />} />
              <Route path="simulation" element={<AdminSimulationPage />} />
              <Route path="simulation/history" element={<AdminExecutionsPage />} />
              <Route path="simulation/history/:executionId" element={<AdminExecutionPage />} />
              <Route path="generation" element={<AdminGenerationPage />} />
            </Route>
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
