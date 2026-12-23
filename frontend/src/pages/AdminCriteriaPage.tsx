import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ApiError,
  getAttributes,
  getConfigurations,
  saveConfiguration,
  type AttributeDefinition,
  type Configuration,
  type ConfigurationBody,
  type CriterionSettings,
  type ThresholdType,
} from '../api/client'
import AttributesPanel from '../components/AttributesPanel'
import { useApi } from '../hooks/useApi'
import { ALGORITHMS } from '../lib/algorithms'

const GENERAL_ERROR = 'Impossible d’enregistrer la configuration. Réessayez.'

// One line of the table: a criterion, in tie-break order.
type Row = {
  key: string
  weight: string
  divisor: string
  thresholdType: ThresholdType | ''
  thresholdValue: string
}

// Errors are keyed by field: 'name', '<row>.weight', '<row>.divisor',
// '<row>.thresholdValue', or 'general'.
type Errors = Record<string, string>

function rowFrom(configuration: Configuration): Row[] {
  return configuration.tieBreakOrder.map((key) => {
    const criterion = configuration.criteria.find((item) => item.attribute === key)
    if (!criterion) throw new Error(`Critère manquant : ${key}`)
    return {
      key,
      weight: String(criterion.weight),
      divisor: String(criterion.divisor),
      thresholdType: criterion.threshold?.type ?? '',
      thresholdValue: criterion.threshold ? String(criterion.threshold.value) : '',
    }
  })
}

// Accepts a decimal comma, as French admins type it. Null when not a number.
function parseNumber(text: string): number | null {
  const value = text.trim().replace(',', '.')
  if (value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

// Client-side checks give quick feedback; the server stays the reference.
function buildBody(
  name: string,
  algorithm: string,
  rows: Row[],
): { body: ConfigurationBody | null; errors: Errors } {
  const errors: Errors = {}
  if (name.trim() === '') errors.name = 'Donnez un nom à la configuration.'
  if (rows.length === 0) errors.general = 'Ajoutez au moins un critère.'

  const criteria: CriterionSettings[] = rows.map((row, index) => {
    const weight = parseNumber(row.weight)
    const divisor = parseNumber(row.divisor)
    const thresholdValue = parseNumber(row.thresholdValue)
    if (weight === null) {
      errors[`${index}.weight`] = 'Indiquez un nombre, négatif si une valeur haute est défavorable.'
    }
    if (divisor === null || divisor <= 0) {
      errors[`${index}.divisor`] = 'Indiquez un nombre strictement positif (ex. 4 pour un GPA sur 4).'
    }
    if (row.thresholdType !== '' && thresholdValue === null) {
      errors[`${index}.thresholdValue`] = 'Indiquez une valeur numérique, ou choisissez « Aucun ».'
    }
    const criterion: CriterionSettings = {
      attribute: row.key,
      weight: weight ?? 0,
      divisor: divisor ?? 1,
    }
    if (row.thresholdType !== '' && thresholdValue !== null) {
      criterion.threshold = { type: row.thresholdType, value: thresholdValue }
    }
    return criterion
  })

  if (Object.keys(errors).length > 0) return { body: null, errors }
  return {
    body: {
      name: name.trim(),
      algorithm,
      criteria,
      tieBreakOrder: rows.map((row) => row.key),
    },
    errors,
  }
}

// Server errors point at criteria[i].field: they are shown on the row i.
function serverErrors(error: ApiError): Errors {
  const errors: Errors = {}
  for (const { field, message } of error.errors) {
    const match = /^criteria\[(\d+)\]\.(weight|divisor|threshold)/.exec(field)
    if (match) {
      const sub = match[2] === 'threshold' ? 'thresholdValue' : match[2]
      errors[`${match[1]}.${sub}`] = message
    } else if (field === 'name') {
      errors.name = message
    } else {
      errors.general = message
    }
  }
  if (Object.keys(errors).length === 0) errors.general = error.message
  return errors
}

type FormProps = {
  configuration: Configuration
  attributes: AttributeDefinition[]
  onSaved: (saved: Configuration) => void
}

// The form is mounted per configuration (key): its state starts from it.
function ConfigurationForm({ configuration, attributes, onSaved }: FormProps) {
  const [name, setName] = useState(configuration.name)
  const [algorithm, setAlgorithm] = useState(configuration.algorithm)
  const [rows, setRows] = useState(() => rowFrom(configuration))
  const [errors, setErrors] = useState<Errors>({})
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [newKey, setNewKey] = useState('')

  const names = new Map(attributes.map((attribute) => [attribute.key, attribute.name]))
  const nameOf = (key: string) => names.get(key) ?? key
  const unused = attributes.filter((attribute) => !rows.some((row) => row.key === attribute.key))
  const candidate = unused.find((attribute) => attribute.key === newKey)?.key ?? unused[0]?.key ?? ''

  // Any edit clears the messages: they describe the previous state.
  function changeRows(next: Row[]) {
    setRows(next)
    setErrors({})
    setSaved(false)
  }

  function updateRow(index: number, patch: Partial<Row>) {
    changeRows(rows.map((row, position) => (position === index ? { ...row, ...patch } : row)))
  }

  function moveRow(index: number, delta: -1 | 1) {
    const target = index + delta
    if (target < 0 || target >= rows.length) return
    const next = [...rows]
    ;[next[index], next[target]] = [next[target], next[index]]
    changeRows(next)
  }

  function removeRow(index: number) {
    changeRows(rows.filter((_, position) => position !== index))
  }

  function addRow() {
    if (!candidate) return
    changeRows([
      ...rows,
      {
        key: candidate,
        weight: '1',
        divisor: '1',
        thresholdType: '',
        thresholdValue: '',
      },
    ])
    setNewKey('')
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    const { body, errors: problems } = buildBody(name, algorithm, rows)
    setErrors(problems)
    setSaved(false)
    if (!body) return

    setBusy(true)
    try {
      const result = await saveConfiguration(configuration.id, body)
      setName(result.name)
      setAlgorithm(result.algorithm)
      setRows(rowFrom(result))
      setSaved(true)
      onSaved(result)
    } catch (error) {
      setErrors(error instanceof ApiError ? serverErrors(error) : { general: GENERAL_ERROR })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form aria-label="Modifier la configuration" onSubmit={save} noValidate>
      <div className="form-field">
        <label htmlFor="configuration-name">Nom de la configuration</label>
        <input
          id="configuration-name"
          type="text"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            setErrors({})
            setSaved(false)
          }}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? 'configuration-name-error' : undefined}
        />
        {errors.name && (
          <p className="field-error" id="configuration-name-error">
            {errors.name}
          </p>
        )}
      </div>

      <div className="form-field">
        <label htmlFor="configuration-algorithm">Algorithme d’affectation</label>
        <select
          id="configuration-algorithm"
          value={algorithm}
          onChange={(event) => {
            setAlgorithm(event.target.value)
            setErrors({})
            setSaved(false)
          }}
          aria-describedby="configuration-algorithm-help"
        >
          {ALGORITHMS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <p className="field-help" id="configuration-algorithm-help">
          Gale-Shapley respecte toujours le classement par score. Le coût minimal place le plus
          d’étudiants possible, quitte à ne pas suivre ce classement pour chaque place.
        </p>
      </div>

      {rows.length === 0 && <p>Aucun critère : cette configuration n’écarte ni ne classe personne.</p>}

      {rows.length > 0 && (
        <table className="data-table">
          <caption>Critères, du plus au moins important pour départager</caption>
          <thead>
            <tr>
              <th scope="col">Attribut</th>
              <th scope="col">Poids</th>
              <th scope="col">Diviseur</th>
              <th scope="col">Seuil</th>
              <th scope="col">Valeur du seuil</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const label = nameOf(row.key)
              const weightError = errors[`${index}.weight`]
              const divisorError = errors[`${index}.divisor`]
              const thresholdError = errors[`${index}.thresholdValue`]
              return (
                <tr key={row.key}>
                  <th scope="row">{label}</th>
                  <td>
                    <input
                      className="seed-input"
                      type="text"
                      inputMode="decimal"
                      aria-label={`Poids de ${label}`}
                      aria-invalid={weightError ? true : undefined}
                      aria-describedby={weightError ? `weight-${index}-error` : undefined}
                      value={row.weight}
                      onChange={(event) => updateRow(index, { weight: event.target.value })}
                    />
                    <p className="field-help">Négatif si une valeur haute est défavorable.</p>
                    {weightError && (
                      <p className="field-error" id={`weight-${index}-error`}>
                        {weightError}
                      </p>
                    )}
                  </td>
                  <td>
                    <input
                      className="seed-input"
                      type="text"
                      inputMode="decimal"
                      aria-label={`Diviseur de ${label}`}
                      aria-invalid={divisorError ? true : undefined}
                      aria-describedby={divisorError ? `divisor-${index}-error` : undefined}
                      value={row.divisor}
                      onChange={(event) => updateRow(index, { divisor: event.target.value })}
                    />
                    <p className="field-help">Strictement positif : ramène la valeur entre 0 et 1.</p>
                    {divisorError && (
                      <p className="field-error" id={`divisor-${index}-error`}>
                        {divisorError}
                      </p>
                    )}
                  </td>
                  <td>
                    <select
                      aria-label={`Type de seuil de ${label}`}
                      value={row.thresholdType}
                      onChange={(event) =>
                        updateRow(index, {
                          thresholdType: event.target.value as ThresholdType | '',
                        })
                      }
                    >
                      <option value="">Aucun</option>
                      <option value="minimum">Minimum</option>
                      <option value="maximum">Maximum</option>
                    </select>
                  </td>
                  <td>
                    <input
                      className="seed-input"
                      type="text"
                      inputMode="decimal"
                      aria-label={`Valeur du seuil de ${label}`}
                      disabled={row.thresholdType === ''}
                      aria-invalid={thresholdError ? true : undefined}
                      aria-describedby={thresholdError ? `threshold-${index}-error` : undefined}
                      value={row.thresholdValue}
                      onChange={(event) => updateRow(index, { thresholdValue: event.target.value })}
                    />
                    {thresholdError && (
                      <p className="field-error" id={`threshold-${index}-error`}>
                        {thresholdError}
                      </p>
                    )}
                  </td>
                  <td>
                    <div className="form-actions">
                      <button
                        className="button button-secondary"
                        type="button"
                        disabled={busy || index === 0}
                        aria-label={`Monter ${label} dans l’ordre de départage`}
                        onClick={() => moveRow(index, -1)}
                      >
                        Monter
                      </button>
                      <button
                        className="button button-secondary"
                        type="button"
                        disabled={busy || index === rows.length - 1}
                        aria-label={`Descendre ${label} dans l’ordre de départage`}
                        onClick={() => moveRow(index, 1)}
                      >
                        Descendre
                      </button>
                      <button
                        className="button button-secondary"
                        type="button"
                        disabled={busy}
                        aria-label={`Retirer le critère ${label}`}
                        onClick={() => removeRow(index)}
                      >
                        Retirer
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      {unused.length > 0 && (
        <div className="form-actions">
          <div className="form-field">
            <label htmlFor="new-criterion">Attribut à ajouter comme critère</label>
            <select id="new-criterion" value={candidate} onChange={(event) => setNewKey(event.target.value)}>
              {unused.map((attribute) => (
                <option key={attribute.key} value={attribute.key}>
                  {attribute.name}
                </option>
              ))}
            </select>
          </div>
          <button className="button button-secondary" type="button" disabled={busy} onClick={addRow}>
            Ajouter le critère
          </button>
        </div>
      )}

      {errors.general && (
        <div className="alert" role="alert">
          <p>{errors.general}</p>
        </div>
      )}

      <div className="form-actions">
        <button className="button" type="submit" disabled={busy}>
          Enregistrer la configuration
        </button>
      </div>

      {saved && (
        <p className="status" role="status">
          Configuration enregistrée. <Link to="/admin/simulation">Lancer une simulation</Link>
        </p>
      )}
    </form>
  )
}

// Keeps the list up to date after a save, so switching back shows the saved values.
function CriteriaEditor({
  initialConfigurations,
  initialAttributes,
}: {
  initialConfigurations: Configuration[]
  initialAttributes: AttributeDefinition[]
}) {
  const [configurations, setConfigurations] = useState(initialConfigurations)
  const [attributes, setAttributes] = useState(initialAttributes)
  const [selectedId, setSelectedId] = useState(initialConfigurations[0]?.id)

  // The attributes come first: a new one can be used by the criteria below.
  const attributesPanel = <AttributesPanel attributes={attributes} onChanged={setAttributes} />

  const configuration = configurations.find((item) => item.id === selectedId) ?? configurations[0]
  if (!configuration) {
    return (
      <>
        {attributesPanel}
        <p>Aucune configuration n’existe encore.</p>
      </>
    )
  }

  return (
    <>
      {attributesPanel}
      <div className="form-field">
        <label htmlFor="configuration-select">Configuration à modifier</label>
        <select
          id="configuration-select"
          value={configuration.id}
          onChange={(event) => setSelectedId(Number(event.target.value))}
        >
          {configurations.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </div>

      <ConfigurationForm
        key={configuration.id}
        configuration={configuration}
        attributes={attributes}
        onSaved={(saved) =>
          setConfigurations((current) => current.map((item) => (item.id === saved.id ? saved : item)))
        }
      />
    </>
  )
}

type Loaded = {
  configurations: Configuration[]
  attributes: AttributeDefinition[]
}

function loadEditorData(): Promise<Loaded> {
  return Promise.all([getConfigurations(), getAttributes()]).then(([configurations, attributes]) => ({
    configurations,
    attributes,
  }))
}

function AdminCriteriaPage() {
  const { state, reload } = useApi(loadEditorData)

  return (
    <section className="page-section">
      <p className="eyebrow">Administration</p>
      <h1>Critères d’affectation</h1>
      <p className="page-intro">
        Modifiez l’algorithme, les critères, leur poids, leur diviseur, leur seuil et l’ordre de départage. Enregistrer
        remplace la configuration : les configurations ne sont pas encore versionnées.
      </p>

      {state.status === 'loading' && <p role="status">Chargement des configurations…</p>}

      {state.status === 'error' && (
        <div className="alert" role="alert">
          <p>{state.message}</p>
          <button className="button" type="button" onClick={reload}>
            Réessayer
          </button>
        </div>
      )}

      {state.status === 'success' && (
        <CriteriaEditor
          initialConfigurations={state.data.configurations}
          initialAttributes={state.data.attributes}
        />
      )}
    </section>
  )
}

export default AdminCriteriaPage
