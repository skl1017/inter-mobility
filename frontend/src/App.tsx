import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import StudentLayout from './components/StudentLayout'
import StudentDashboard from './pages/StudentDashboard'
import StudentSection from './pages/StudentSection'
import './App.css'

function NotFound() {
  return (
    <section className="page-section">
      <p className="eyebrow">Erreur 404</p>
      <h1>Cette page n’existe pas</h1>
      <p>Utilisez le menu pour revenir à votre espace étudiant.</p>
    </section>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/student" replace />} />
        <Route path="/student" element={<StudentLayout />}>
          <Route index element={<StudentDashboard />} />
          <Route
            path="destinations"
            element={
              <StudentSection
                title="Destinations"
                description="Le catalogue des destinations sera bientôt disponible ici."
                step="01"
              />
            }
          />
          <Route
            path="wishes"
            element={
              <StudentSection
                title="Mes vœux"
                description="Vous pourrez bientôt consulter et classer vos cinq vœux."
                step="02"
              />
            }
          />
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
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
