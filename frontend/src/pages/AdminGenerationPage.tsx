import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ApiError,
  getGeneration,
  regenerate,
  type Generation,
  type GenerationField,
  type RegenerateRequest,
} from '../api/client'
import { useApi } from '../hooks/useApi'

const MAX_SEED = 2147483647
const SEED_HINT = `Saisissez un entier entre 0 et ${MAX_SEED}.`
const GENERAL_ERROR = 'Impossible de régénérer les données. Réessayez.'

// Errors are keyed by field: 'seed' for the global seed, 'seeds.<key>' for a
// field, 'general' for the rest.
type Errors = Record<string, string>

// Empty is only allowed for an own seed: it means "use the global seed".
function seedProblem(text: string, optional: boolean): string | null {
  const value = text.trim()
  if (value === '') return optional ? null : SEED_HINT
  if (!/^\d+$/.test(value) || Number(value) > MAX_SEED) return SEED_HINT
  return null
}

function randomSeed(): string {
  return String(Math.floor(Math.random() * (MAX_SEED + 1)))
}

function fieldInputs(generation: Generation): Record<string, string> {
  return Object.fromEntries(
    generation.fields.map((field) => [field.key, field.seed === null ? '' : String(field.seed)]),
  )
}

function describeParameters(field: GenerationField): string {
  const generation = field.generation
  if (!generation) return '—'
  if ('min' in generation && 'max' in generation) return `de ${generation.min} à ${generation.max}`
  if ('probability' in generation) return `probabilité ${String(generation.probability).replace('.', ',')}`
  return '—'
}

function serverErrors(error: ApiError): Errors {
  const errors: Errors = {}
  for (const { field, message } of error.errors) {
    const known = field === 'seed' || field.startsWith('seeds.')
    errors[known ? field : 'general'] = message
  }
  if (Object.keys(errors).length === 0) errors.general = error.message
  return errors
}

// The form is mounted once the data is loaded: its state starts from it.
function GenerationForm({ initial }: { initial: Generation }) {
  const [generation, setGeneration] = useState(initial)
  const [globalInput, setGlobalInput] = useState(String(initial.seed))
  const [inputs, setInputs] = useState(() => fieldInputs(initial))
  const [errors, setErrors] = useState<Errors>({})
  const [status, setStatus] = useState<{ text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const names = new Map(generation.fields.map((field) => [field.key, field.name]))

  // One regeneration at a time: the buttons are disabled while it runs.
  async function run(request: RegenerateRequest) {
    setBusy(true)
    setErrors({})
    setStatus(null)
    try {
      const result = await regenerate(request)
      setGeneration(result.generation)
      setGlobalInput(String(result.generation.seed))
      setInputs(fieldInputs(result.generation))
      const labels = result.regenerated.map((key) => names.get(key) ?? key)
      setStatus({
        text: `Données régénérées : ${labels.join(', ')} (${result.studentCount} étudiants).`,
      })
    } catch (error) {
      setErrors(error instanceof ApiError ? serverErrors(error) : { general: GENERAL_ERROR })
    } finally {
      setBusy(false)
    }
  }

  function regenerateAll(event: FormEvent) {
    event.preventDefault()
    const problem = seedProblem(globalInput, false)
    if (problem) {
      setErrors({ seed: problem })
      return
    }
    void run({ seed: Number(globalInput.trim()), targets: 'all' })
  }

  function regenerateField(key: string) {
    const text = inputs[key] ?? ''
    const problem = seedProblem(text, true)
    if (problem) {
      setErrors({ [`seeds.${key}`]: problem })
      return
    }
    const seed = text.trim() === '' ? null : Number(text.trim())
    void run({ seeds: { [key]: seed }, targets: [key] })
  }

  return (
    <>
      <form aria-label="Régénérer toutes les données" onSubmit={regenerateAll} noValidate>
        <div className="form-field">
          <label htmlFor="global-seed">Seed globale</label>
          <input
            id="global-seed"
            type="text"
            inputMode="numeric"
            value={globalInput}
            onChange={(event) => setGlobalInput(event.target.value)}
            aria-invalid={errors.seed ? true : undefined}
            aria-describedby={errors.seed ? 'global-seed-error' : 'global-seed-help'}
          />
          <p className="field-help" id="global-seed-help">
            Utilisée pour tous les champs qui n’ont pas de seed propre.
          </p>
          {errors.seed && (
            <p className="field-error" id="global-seed-error">
              {errors.seed}
            </p>
          )}
        </div>
        <div className="form-actions">
          <button
            className="button button-secondary"
            type="button"
            disabled={busy}
            onClick={() => setGlobalInput(randomSeed())}
          >
            Tirer au hasard
          </button>
          <button className="button" type="submit" disabled={busy}>
            Régénérer toutes les données
          </button>
        </div>
      </form>

      {errors.general && (
        <div className="alert" role="alert">
          <p>{errors.general}</p>
        </div>
      )}

      <table className="data-table">
        <caption>Seed de chaque champ</caption>
        <thead>
          <tr>
            <th scope="col">Champ</th>
            <th scope="col">Paramètres</th>
            <th scope="col">Seed utilisée</th>
            <th scope="col">Seed propre</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {generation.fields.map((field) => {
            const errorId = `seed-${field.key}-error`
            const helpId = `seed-${field.key}-help`
            const error = errors[`seeds.${field.key}`]
            return (
              <tr key={field.key}>
                <th scope="row">{field.name}</th>
                <td>{describeParameters(field)}</td>
                <td>{field.effectiveSeed}</td>
                <td>
                  <input
                    className="seed-input"
                    type="text"
                    inputMode="numeric"
                    aria-label={`Seed propre de ${field.name}`}
                    value={inputs[field.key] ?? ''}
                    onChange={(event) =>
                      setInputs((current) => ({
                        ...current,
                        [field.key]: event.target.value,
                      }))
                    }
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `${helpId} ${errorId}` : helpId}
                  />
                  <p className="field-help" id={helpId}>
                    Vide : seed globale.
                  </p>
                  {error && (
                    <p className="field-error" id={errorId}>
                      {error}
                    </p>
                  )}
                </td>
                <td>
                  <div className="form-actions">
                    <button
                      className="button button-secondary"
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        setInputs((current) => ({
                          ...current,
                          [field.key]: randomSeed(),
                        }))
                      }
                    >
                      Tirer au hasard
                    </button>
                    <button
                      className="button"
                      type="button"
                      disabled={busy}
                      onClick={() => regenerateField(field.key)}
                    >
                      Régénérer
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      {status && (
        <p className="status" role="status">
          {status.text} <Link to="/admin/students">Voir les étudiants</Link>
          {' · '}
          <Link to="/admin/simulation">Lancer une simulation</Link>
        </p>
      )}
    </>
  )
}

function AdminGenerationPage() {
  const { state, reload } = useApi(getGeneration)

  return (
    <section className="page-section">
      <p className="eyebrow">Administration</p>
      <h1>Données générées</h1>
      <p className="page-intro">
        Régénérer remplace les valeurs des étudiants existants. Leurs comptes et leurs sessions ne changent
        pas.
      </p>

      {state.status === 'loading' && <p role="status">Chargement des seeds…</p>}

      {state.status === 'error' && (
        <div className="alert" role="alert">
          <p>{state.message}</p>
          <button className="button" type="button" onClick={reload}>
            Réessayer
          </button>
        </div>
      )}

      {state.status === 'success' && <GenerationForm initial={state.data} />}
    </section>
  )
}

export default AdminGenerationPage
