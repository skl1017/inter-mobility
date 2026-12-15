import { useState, type FormEvent } from 'react'
import { ApiError, createAttribute, renameAttribute, type AttributeDefinition } from '../api/client'

const GENERAL_ERROR = 'Impossible d’enregistrer l’attribut. Réessayez.'
const KEY_PATTERN = /^[a-z][a-z0-9_]*$/

// Errors are keyed by field: 'key', 'name', 'type', 'generation' or 'general'.
type Errors = Record<string, string>

function parseNumber(text: string): number | null {
  const value = text.trim().replace(',', '.')
  if (value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function describeGeneration(attribute: AttributeDefinition): string {
  const { generation } = attribute
  if ('probability' in generation) {
    return `probabilité ${String(generation.probability).replace('.', ',')}`
  }
  if ('min' in generation && 'max' in generation) {
    return `de ${generation.min} à ${generation.max}`
  }
  return '—'
}

function serverErrors(error: ApiError): Errors {
  const errors: Errors = {}
  for (const { field, message } of error.errors) {
    errors[['key', 'name', 'type', 'generation'].includes(field) ? field : 'general'] = message
  }
  if (Object.keys(errors).length === 0) errors.general = error.message
  return errors
}

type PanelProps = {
  attributes: AttributeDefinition[]
  // Called with the whole list after each change, so the criteria see it.
  onChanged: (attributes: AttributeDefinition[]) => void
}

// Lists the attributes, creates one (its values are generated for every
// student), and renames one. Keys, types and generation parameters are fixed.
function AttributesPanel({ attributes, onChanged }: PanelProps) {
  const [key, setKey] = useState('')
  const [name, setName] = useState('')
  const [type, setType] = useState<AttributeDefinition['type']>('integer')
  const [min, setMin] = useState('0')
  const [max, setMax] = useState('10')
  const [probability, setProbability] = useState('0.5')
  const [createErrors, setCreateErrors] = useState<Errors>({})
  const [createdName, setCreatedName] = useState<string | null>(null)

  const [renameKey, setRenameKey] = useState(attributes[0]?.key ?? '')
  const [renameName, setRenameName] = useState('')
  const [renameError, setRenameError] = useState<string | null>(null)
  const [renamed, setRenamed] = useState<string | null>(null)

  const [busy, setBusy] = useState(false)

  function generationFor(): Record<string, number> | null {
    if (type === 'boolean') {
      const value = parseNumber(probability)
      return value === null ? null : { probability: value }
    }
    const low = parseNumber(min)
    const high = parseNumber(max)
    return low === null || high === null ? null : { min: low, max: high }
  }

  async function create(event: FormEvent) {
    event.preventDefault()
    const problems: Errors = {}
    if (!KEY_PATTERN.test(key.trim())) {
      problems.key = 'Clé : lettres minuscules, chiffres et _, commence par une lettre (ex. absences).'
    }
    if (name.trim() === '') problems.name = 'Donnez un nom à l’attribut.'
    const generation = generationFor()
    if (!generation) {
      problems.generation =
        type === 'boolean'
          ? 'Indiquez une probabilité entre 0 et 1.'
          : 'Indiquez un minimum et un maximum numériques.'
    }
    setCreateErrors(problems)
    setCreatedName(null)
    if (Object.keys(problems).length > 0 || !generation) return

    setBusy(true)
    try {
      const created = await createAttribute({
        key: key.trim(),
        name: name.trim(),
        type,
        generation,
      })
      onChanged([...attributes, created].sort((a, b) => a.key.localeCompare(b.key)))
      setKey('')
      setName('')
      setCreatedName(created.name)
    } catch (error) {
      setCreateErrors(error instanceof ApiError ? serverErrors(error) : { general: GENERAL_ERROR })
    } finally {
      setBusy(false)
    }
  }

  async function rename(event: FormEvent) {
    event.preventDefault()
    setRenamed(null)
    if (renameName.trim() === '') {
      setRenameError('Donnez un nom à l’attribut.')
      return
    }
    setRenameError(null)
    setBusy(true)
    try {
      const updated = await renameAttribute(renameKey, renameName.trim())
      onChanged(attributes.map((item) => (item.key === updated.key ? updated : item)))
      setRenameName('')
      setRenamed(updated.name)
    } catch (error) {
      setRenameError(error instanceof ApiError ? error.message : GENERAL_ERROR)
    } finally {
      setBusy(false)
    }
  }

  const keyError = createErrors.key
  const nameError = createErrors.name
  const generationError = createErrors.generation

  return (
    <section aria-labelledby="attributes-heading">
      <h2 id="attributes-heading">Attributs</h2>

      <table className="data-table">
        <caption>Attributs disponibles pour un critère</caption>
        <thead>
          <tr>
            <th scope="col">Nom</th>
            <th scope="col">Clé</th>
            <th scope="col">Type</th>
            <th scope="col">Génération</th>
          </tr>
        </thead>
        <tbody>
          {attributes.map((attribute) => (
            <tr key={attribute.key}>
              <th scope="row">{attribute.name}</th>
              <td>{attribute.key}</td>
              <td>{attribute.type}</td>
              <td>{describeGeneration(attribute)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {attributes.length > 0 && (
        <form aria-label="Renommer un attribut" onSubmit={rename} noValidate>
          <div className="form-field">
            <label htmlFor="rename-attribute">Attribut à renommer</label>
            <select
              id="rename-attribute"
              value={renameKey}
              onChange={(event) => setRenameKey(event.target.value)}
            >
              {attributes.map((attribute) => (
                <option key={attribute.key} value={attribute.key}>
                  {attribute.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="rename-name">Nouveau nom</label>
            <input
              id="rename-name"
              type="text"
              value={renameName}
              onChange={(event) => setRenameName(event.target.value)}
              aria-invalid={renameError ? true : undefined}
              aria-describedby={renameError ? 'rename-name-error' : undefined}
            />
            {renameError && (
              <p className="field-error" id="rename-name-error">
                {renameError}
              </p>
            )}
          </div>
          <div className="form-actions">
            <button className="button button-secondary" type="submit" disabled={busy}>
              Renommer
            </button>
          </div>
          {renamed && (
            <p className="status" role="status">
              Attribut renommé : {renamed}.
            </p>
          )}
        </form>
      )}

      <form aria-label="Créer un attribut" onSubmit={create} noValidate>
        <h3>Nouvel attribut</h3>
        <p className="field-help">
          Ses valeurs sont générées pour tous les étudiants. La clé et le type ne pourront plus changer.
        </p>

        <div className="form-field">
          <label htmlFor="attribute-key">Clé</label>
          <input
            id="attribute-key"
            type="text"
            value={key}
            onChange={(event) => setKey(event.target.value)}
            aria-invalid={keyError ? true : undefined}
            aria-describedby={keyError ? 'attribute-key-error' : 'attribute-key-help'}
          />
          <p className="field-help" id="attribute-key-help">
            Lettres minuscules, chiffres et _ (ex. absences).
          </p>
          {keyError && (
            <p className="field-error" id="attribute-key-error">
              {keyError}
            </p>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="attribute-name">Nom affiché</label>
          <input
            id="attribute-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? 'attribute-name-error' : undefined}
          />
          {nameError && (
            <p className="field-error" id="attribute-name-error">
              {nameError}
            </p>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="attribute-type">Type</label>
          <select
            id="attribute-type"
            value={type}
            onChange={(event) => setType(event.target.value as AttributeDefinition['type'])}
          >
            <option value="integer">Entier</option>
            <option value="number">Nombre décimal</option>
            <option value="boolean">Oui ou non</option>
          </select>
        </div>

        {type === 'boolean' ? (
          <div className="form-field">
            <label htmlFor="attribute-probability">Probabilité de « oui »</label>
            <input
              id="attribute-probability"
              type="text"
              inputMode="decimal"
              value={probability}
              onChange={(event) => setProbability(event.target.value)}
              aria-invalid={generationError ? true : undefined}
              aria-describedby={generationError ? 'attribute-generation-error' : 'attribute-probability-help'}
            />
            <p className="field-help" id="attribute-probability-help">
              Entre 0 et 1 (ex. 0,3).
            </p>
          </div>
        ) : (
          <div className="form-actions">
            <div className="form-field">
              <label htmlFor="attribute-min">Minimum</label>
              <input
                id="attribute-min"
                type="text"
                inputMode="decimal"
                value={min}
                onChange={(event) => setMin(event.target.value)}
                aria-invalid={generationError ? true : undefined}
                aria-describedby={generationError ? 'attribute-generation-error' : undefined}
              />
            </div>
            <div className="form-field">
              <label htmlFor="attribute-max">Maximum</label>
              <input
                id="attribute-max"
                type="text"
                inputMode="decimal"
                value={max}
                onChange={(event) => setMax(event.target.value)}
                aria-invalid={generationError ? true : undefined}
                aria-describedby={generationError ? 'attribute-generation-error' : undefined}
              />
            </div>
          </div>
        )}
        {generationError && (
          <p className="field-error" id="attribute-generation-error">
            {generationError}
          </p>
        )}

        {createErrors.type && <p className="field-error">{createErrors.type}</p>}
        {createErrors.general && (
          <div className="alert" role="alert">
            <p>{createErrors.general}</p>
          </div>
        )}

        <div className="form-actions">
          <button className="button" type="submit" disabled={busy}>
            Créer l’attribut
          </button>
        </div>
        {createdName && (
          <p className="status" role="status">
            Attribut « {createdName} » créé et généré pour tous les étudiants.
          </p>
        )}
      </form>
    </section>
  )
}

export default AttributesPanel
