import { useMemo, useState } from 'react'
import {
  type Destination,
  getDestinations,
  getStudents,
  type StudentAttributes,
  type StudentSummary,
} from '../api/client'
import { Pagination } from '../components/Pagination'
import { useApi } from '../hooks/useApi'
import { destinationLabel } from '../lib/destinationLabel'

const PAGE_SIZE = 50
const WISHES_PER_STUDENT = 5

type Loaded = {
  students: StudentSummary[]
  destinations: Destination[]
}

function loadAll(): Promise<Loaded> {
  return Promise.all([getStudents(), getDestinations()]).then(([students, destinations]) => ({
    students,
    destinations,
  }))
}

// Every attribute key used by at least one student, sorted.
function attributeKeys(students: StudentSummary[]): string[] {
  const keys = new Set<string>()
  for (const student of students) {
    for (const key of Object.keys(student.attributes)) keys.add(key)
  }
  return [...keys].sort()
}

function formatAttribute(attributes: StudentAttributes, key: string): string {
  const value = attributes[key]
  if (value === undefined) return '—'
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non'
  return String(value)
}

// Matches the email (part of it) or the exact student number.
function matches(student: StudentSummary, query: string): boolean {
  const search = query.trim().toLowerCase()
  if (search === '') return true
  return student.email.toLowerCase().includes(search) || String(student.id) === search
}

function AdminStudentsPage() {
  const { state, reload } = useApi(loadAll)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)

  const loaded = state.status === 'success' ? state.data : null

  const destinations = useMemo(
    () => new Map((loaded?.destinations ?? []).map((destination) => [destination.id, destination])),
    [loaded],
  )
  const keys = useMemo(() => attributeKeys(loaded?.students ?? []), [loaded])
  const filtered = useMemo(
    () => (loaded?.students ?? []).filter((student) => matches(student, query)),
    [loaded, query],
  )

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  function handleSearch(value: string) {
    setQuery(value)
    setPage(1)
  }

  return (
    <section className="page-section">
      <p className="eyebrow">Administration</p>
      <h1>Étudiants</h1>
      <p className="page-intro">
        Les étudiants, leurs attributs et leurs cinq vœux, dans l’ordre de préférence.
      </p>

      {state.status === 'loading' && <p role="status">Chargement des étudiants…</p>}

      {state.status === 'error' && (
        <div className="alert" role="alert">
          <p>{state.message}</p>
          <button className="button" type="button" onClick={reload}>
            Réessayer
          </button>
        </div>
      )}

      {loaded && (
        <>
          <div className="form-field search-field">
            <label htmlFor="student-search">Rechercher un étudiant (email ou n°)</label>
            <input
              id="student-search"
              type="search"
              value={query}
              onChange={(event) => handleSearch(event.target.value)}
            />
          </div>

          {filtered.length === 0 ? (
            <p role="status">Aucun étudiant ne correspond à cette recherche.</p>
          ) : (
            <>
              <div className="table-wrapper" tabIndex={0}>
                <table className="data-table">
                  <caption>Étudiants et leurs vœux</caption>
                  <thead>
                    <tr>
                      <th scope="col">N°</th>
                      <th scope="col">Email</th>
                      {keys.map((key) => (
                        <th scope="col" key={key}>
                          {key}
                        </th>
                      ))}
                      {Array.from({ length: WISHES_PER_STUDENT }, (_, index) => (
                        <th scope="col" key={index}>
                          Vœu {index + 1}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((student) => (
                      <tr key={student.id}>
                        <td>{student.id}</td>
                        <td>{student.email}</td>
                        {keys.map((key) => (
                          <td key={key}>{formatAttribute(student.attributes, key)}</td>
                        ))}
                        {Array.from({ length: WISHES_PER_STUDENT }, (_, index) => {
                          const destinationId = student.wishes[index]
                          return (
                            <td key={index}>
                              {destinationId === undefined
                                ? '—'
                                : destinationLabel(destinations, destinationId)}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={currentPage} pageCount={pageCount} onChange={setPage} />
            </>
          )}
        </>
      )}
    </section>
  )
}

export default AdminStudentsPage
