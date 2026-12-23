import { useState, type FormEvent } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { getDestinationCountries, listDestinations, type DestinationFilters } from '../api/client'
import { Pagination } from '../components/Pagination'
import { useApi, type ApiState } from '../hooks/useApi'

const PAGE_SIZE = 20
const FIELDS = ['q', 'country', 'englishScore', 'gpa', 'minSeats'] as const

type Field = (typeof FIELDS)[number]
// What the student typed, field by field.
type Draft = Record<Field, string>
type Errors = Partial<Record<Field, string>>

// The filters live in the address: reloading the page, sharing the link or
// coming back from a destination keeps them.
function draftFrom(params: URLSearchParams): Draft {
  return Object.fromEntries(FIELDS.map((field) => [field, params.get(field) ?? ''])) as Draft
}

// Whole number in [min, max], or null. Empty text gives undefined.
function readInteger(text: string, min: number, max: number): number | undefined | null {
  if (text.trim() === '') return undefined
  const value = Number(text.trim())
  return Number.isInteger(value) && value >= min && value <= max ? value : null
}

// Number in [0, 4], with a point or a decimal comma, or null.
function readGpa(text: string): number | undefined | null {
  if (text.trim() === '') return undefined
  const value = Number(text.trim().replace(',', '.'))
  return Number.isFinite(value) && value >= 0 && value <= 4 ? value : null
}

// Filters to send, or the error of each wrong field. Same rules as the API,
// which stays the reference.
function checkDraft(draft: Draft): { filters: DestinationFilters | null; errors: Errors } {
  const englishScore = readInteger(draft.englishScore, 0, 990)
  const gpa = readGpa(draft.gpa)
  const minSeats = readInteger(draft.minSeats, 1, Number.MAX_SAFE_INTEGER)
  const errors: Errors = {}
  if (englishScore === null)
    errors.englishScore = 'Indiquez un score entier entre 0 et 990, par exemple 800.'
  if (gpa === null) errors.gpa = 'Indiquez un GPA entre 0 et 4, par exemple 3,2.'
  if (minSeats === null) errors.minSeats = 'Indiquez un nombre entier de places, à partir de 1.'
  if (Object.keys(errors).length > 0) return { filters: null, errors }

  const filters: DestinationFilters = {}
  if (draft.q.trim()) filters.q = draft.q.trim()
  if (draft.country) filters.country = draft.country
  if (englishScore != null) filters.englishScore = englishScore
  if (gpa != null) filters.gpa = gpa
  if (minSeats != null) filters.minSeats = minSeats
  return { filters, errors }
}

// Address parameters for the filters: only the fields that are filled.
function paramsFrom(filters: DestinationFilters, page: number): URLSearchParams {
  const params = new URLSearchParams()
  for (const field of FIELDS) {
    const value = filters[field]
    if (value !== undefined) params.set(field, String(value))
  }
  if (page > 1) params.set('page', String(page))
  return params
}

// Page « Destinations »: the filters, then the results of the search.
function StudentDestinationsPage() {
  const [params, setParams] = useSearchParams()
  const { filters } = checkDraft(draftFrom(params))
  const page = Math.max(1, Number(params.get('page')) || 1)
  const countries = useApi(getDestinationCountries).state

  return (
    <section className="page-section">
      <p className="eyebrow">Étape 01</p>
      <h1>Destinations</h1>
      <p className="page-intro">
        Parcourez les universités partenaires et filtrez-les selon votre profil.
      </p>
      <FiltersForm
        key={`filters-${params.toString()}`}
        initial={draftFrom(params)}
        countries={countries}
        onApply={(next) => setParams(paramsFrom(next, 1))}
      />
      {filters && (
        <Results
          key={`results-${params.toString()}`}
          filters={filters}
          page={page}
          onPage={(next) => setParams(paramsFrom(filters, next))}
        />
      )}
    </section>
  )
}

type FiltersFormProps = {
  initial: Draft
  countries: ApiState<string[]>
  onApply: (filters: DestinationFilters) => void
}

// Filters of the catalogue. Applied on submit, so the results do not change
// while the student types; « Effacer » removes them all.
function FiltersForm({ initial, countries, onApply }: FiltersFormProps) {
  const [draft, setDraft] = useState(initial)
  const [errors, setErrors] = useState<Errors>(() => checkDraft(initial).errors)

  const change = (field: Field) => (value: string) => setDraft({ ...draft, [field]: value })

  function apply(event: FormEvent) {
    event.preventDefault()
    const result = checkDraft(draft)
    setErrors(result.errors)
    if (result.filters) onApply(result.filters)
  }

  return (
    <form className="filters" aria-label="Filtrer les destinations" onSubmit={apply} noValidate>
      <TextField id="q" label="Université ou ville" value={draft.q} onChange={change('q')} />
      <div className="form-field">
        <label htmlFor="filter-country">Pays</label>
        <select
          id="filter-country"
          value={draft.country}
          onChange={(event) => change('country')(event.target.value)}
        >
          <option value="">Tous les pays</option>
          {countries.status === 'success' &&
            countries.data.map((country) => (
              <option key={country} value={country}>
                {country}
              </option>
            ))}
        </select>
        {countries.status === 'error' && (
          <p className="field-help">La liste des pays n’a pas pu être chargée.</p>
        )}
      </div>
      <TextField
        id="englishScore"
        label="Mon score d’anglais (sur 990)"
        help="Garde les destinations accessibles avec ce score."
        inputMode="numeric"
        value={draft.englishScore}
        error={errors.englishScore}
        onChange={change('englishScore')}
      />
      <TextField
        id="gpa"
        label="Mon GPA (sur 4)"
        help="Garde les destinations accessibles avec ce GPA."
        inputMode="decimal"
        value={draft.gpa}
        error={errors.gpa}
        onChange={change('gpa')}
      />
      <TextField
        id="minSeats"
        label="Places minimum"
        inputMode="numeric"
        value={draft.minSeats}
        error={errors.minSeats}
        onChange={change('minSeats')}
      />
      <div className="form-actions filters-actions">
        <button className="button" type="submit">
          Filtrer
        </button>
        <button className="button button-secondary" type="button" onClick={() => onApply({})}>
          Effacer les filtres
        </button>
      </div>
    </form>
  )
}

type TextFieldProps = {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  help?: string
  error?: string
  inputMode?: 'numeric' | 'decimal'
}

// Labelled text input; its help and error are read with it.
function TextField({ id, label, value, onChange, help, error, inputMode }: TextFieldProps) {
  const fieldId = `filter-${id}`
  const describedBy = [help && `${fieldId}-help`, error && `${fieldId}-error`]
    .filter(Boolean)
    .join(' ')
  return (
    <div className="form-field">
      <label htmlFor={fieldId}>{label}</label>
      <input
        id={fieldId}
        type="text"
        inputMode={inputMode}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {help && (
        <p className="field-help" id={`${fieldId}-help`}>
          {help}
        </p>
      )}
      {error && (
        <p className="field-error" id={`${fieldId}-error`}>
          {error}
        </p>
      )}
    </div>
  )
}

type ResultsProps = {
  filters: DestinationFilters
  page: number
  onPage: (page: number) => void
}

// One page of results, loaded again when the filters or the page change
// (the component is mounted per address).
function Results({ filters, page, onPage }: ResultsProps) {
  const { state, reload } = useApi(() => listDestinations(filters, page, PAGE_SIZE))
  const location = useLocation()

  if (state.status === 'loading') return <p role="status">Chargement des destinations…</p>
  if (state.status === 'error') {
    return (
      <div className="alert" role="alert">
        <p>{state.message}</p>
        <button className="button button-secondary" type="button" onClick={reload}>
          Réessayer
        </button>
      </div>
    )
  }

  const { items, total } = state.data
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))
  return (
    <>
      <p role="status" className="results-count">
        {total === 0
          ? 'Aucune destination ne correspond à ces filtres. Élargissez votre recherche.'
          : `${total} ${total > 1 ? 'destinations trouvées' : 'destination trouvée'}.`}
      </p>
      {total > 0 && (
        <div className="table-wrapper" tabIndex={0}>
          <table className="data-table">
            <caption>Destinations, par ordre alphabétique</caption>
            <thead>
              <tr>
                <th scope="col">Université</th>
                <th scope="col">Ville</th>
                <th scope="col">Pays</th>
                <th scope="col">Places</th>
                <th scope="col">GPA minimum</th>
                <th scope="col">Score d’anglais minimum</th>
              </tr>
            </thead>
            <tbody>
              {items.map((destination) => (
                <tr key={destination.id}>
                  <th scope="row">
                    <Link to={String(destination.id)} state={{ from: location.search }}>
                      {destination.name}
                    </Link>
                  </th>
                  <td>{destination.city}</td>
                  <td>{destination.country}</td>
                  <td>{destination.seats}</td>
                  <td>{destination.minGpa.toLocaleString('fr-FR')}</td>
                  <td>{destination.minEnglishScore}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pageCount > 1 && <Pagination page={page} pageCount={pageCount} onChange={onPage} />}
    </>
  )
}

export default StudentDestinationsPage
