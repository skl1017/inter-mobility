import { useRef, useState, type FormEvent, type RefObject } from 'react'
import {
  ApiError,
  getDestinations,
  getMyWishes,
  saveMyWishes,
  type Destination,
  type Wish,
} from '../api/client'
import { useApi } from '../hooks/useApi'

const MAX_WISHES = 5
const GENERAL_ERROR = 'Impossible d’enregistrer vos vœux. Réessayez.'

type Choice = Wish['destination']

// Errors keyed by position in the list ('0', '1'…) or 'general'.
type Errors = Record<string, string>

// Loads the catalogue and the student's wishes together.
async function loadPage(): Promise<{ destinations: Destination[]; wishes: Wish[] }> {
  const [destinations, wishes] = await Promise.all([getDestinations(), getMyWishes()])
  return { destinations, wishes }
}

// The API names the position of each wrong wish: destinationIds[i].
function serverErrors(error: ApiError): Errors {
  const errors: Errors = {}
  for (const { field, message } of error.errors) {
    const match = /^destinationIds\[(\d+)\]$/.exec(field)
    errors[match ? match[1] : 'general'] = message
  }
  if (Object.keys(errors).length === 0) errors.general = error.message
  return errors
}

// Copy of the list where the item at `index` swaps with its neighbour.
function swap(list: Choice[], index: number, delta: -1 | 1): Choice[] {
  const next = [...list]
  ;[next[index], next[index + delta]] = [next[index + delta], next[index]]
  return next
}

// Page « Mes vœux »: loading and error states, then the form.
function StudentWishesPage() {
  const { state, reload } = useApi(loadPage)

  return (
    <section className="page-section">
      <p className="eyebrow">Étape 02</p>
      <h1>Mes vœux</h1>
      <p className="page-intro">
        Choisissez jusqu’à {MAX_WISHES} destinations et classez-les par ordre de préférence : le
        vœu 1 est celui que vous préférez.
      </p>
      {state.status === 'loading' && <p role="status">Chargement de vos vœux…</p>}
      {state.status === 'error' && (
        <div className="alert" role="alert">
          <p>{state.message}</p>
          <button className="button button-secondary" type="button" onClick={reload}>
            Réessayer
          </button>
        </div>
      )}
      {state.status === 'success' && (
        <WishesForm
          destinations={state.data.destinations}
          initial={state.data.wishes.map((wish) => wish.destination)}
        />
      )}
    </section>
  )
}

type FormProps = { destinations: Destination[]; initial: Choice[] }

// Edits the list in the page, then saves it in one request.
function WishesForm({ destinations, initial }: FormProps) {
  const [choices, setChoices] = useState(initial)
  const [savedIds, setSavedIds] = useState(() => initial.map((choice) => choice.id).join())
  const [errors, setErrors] = useState<Errors>({})
  const [announcement, setAnnouncement] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const addRef = useRef<HTMLSelectElement>(null)

  const changed = choices.map((choice) => choice.id).join() !== savedIds

  // Any edit clears the messages of the previous save and says what changed.
  function update(next: Choice[], message: string) {
    setChoices(next)
    setErrors({})
    setSaved(false)
    setAnnouncement(message)
  }

  function move(index: number, delta: -1 | 1) {
    const target = index + delta
    if (target < 0 || target >= choices.length) return
    update(swap(choices, index, delta), `${choices[index].name} passe en vœu ${target + 1}.`)
  }

  function remove(index: number) {
    update(
      choices.filter((_, position) => position !== index),
      `${choices[index].name} est retiré de vos vœux.`,
    )
    addRef.current?.focus()
  }

  function add(choice: Choice) {
    update([...choices, choice], `${choice.name} est ajouté en vœu ${choices.length + 1}.`)
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setSaved(false)
    try {
      const result = (await saveMyWishes(choices.map((choice) => choice.id))).map(
        (wish) => wish.destination,
      )
      setChoices(result)
      setSavedIds(result.map((choice) => choice.id).join())
      setErrors({})
      setSaved(true)
    } catch (error) {
      setErrors(error instanceof ApiError ? serverErrors(error) : { general: GENERAL_ERROR })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form aria-label="Mes vœux" onSubmit={save} noValidate>
      <h2 className="section-heading">
        Mes vœux ({choices.length} sur {MAX_WISHES})
      </h2>
      {choices.length === 0 ? (
        <p>Vous n’avez encore choisi aucune destination.</p>
      ) : (
        <WishList choices={choices} errors={errors} onMove={move} onRemove={remove} />
      )}
      <p className="announcement" aria-live="polite">
        {announcement}
      </p>

      <AddWish
        destinations={destinations}
        choices={choices}
        selectRef={addRef}
        onAdd={add}
      />

      {errors.general && (
        <p className="alert" role="alert">
          {errors.general}
        </p>
      )}
      {saved && <p role="status">Vos vœux sont enregistrés.</p>}
      {changed && !saved && (
        <p className="field-help">Vous avez des modifications non enregistrées.</p>
      )}
      <div className="form-actions">
        <button className="button" type="submit" disabled={busy}>
          {busy ? 'Enregistrement…' : 'Enregistrer mes vœux'}
        </button>
      </div>
    </form>
  )
}

type WishListProps = {
  choices: Choice[]
  errors: Errors
  onMove: (index: number, delta: -1 | 1) => void
  onRemove: (index: number) => void
}

// The wishes in order, each with buttons usable with the keyboard and named
// for screen readers. A button at the end of the list stays focusable and
// does nothing, so the focus never jumps away.
function WishList({ choices, errors, onMove, onRemove }: WishListProps) {
  return (
    <ol className="wish-list">
      {choices.map((choice, index) => (
        <li key={choice.id} className="wish-item">
          <span className="wish-rank">Vœu {index + 1}</span>
          <span className="wish-destination">
            <strong>{choice.name}</strong>
            <span>
              {choice.city}, {choice.country}
            </span>
          </span>
          <span className="form-actions">
            <button
              className="button button-secondary"
              type="button"
              aria-disabled={index === 0}
              aria-label={`Monter ${choice.name}`}
              onClick={() => onMove(index, -1)}
            >
              Monter
            </button>
            <button
              className="button button-secondary"
              type="button"
              aria-disabled={index === choices.length - 1}
              aria-label={`Descendre ${choice.name}`}
              onClick={() => onMove(index, 1)}
            >
              Descendre
            </button>
            <button
              className="button button-secondary"
              type="button"
              aria-label={`Retirer ${choice.name}`}
              onClick={() => onRemove(index)}
            >
              Retirer
            </button>
          </span>
          {errors[String(index)] && <p className="field-error">{errors[String(index)]}</p>}
        </li>
      ))}
    </ol>
  )
}

type AddWishProps = {
  destinations: Destination[]
  choices: Choice[]
  selectRef: RefObject<HTMLSelectElement | null>
  onAdd: (choice: Choice) => void
}

// Adds a destination of the catalogue not chosen yet, at the end of the list.
function AddWish({ destinations, choices, selectRef, onAdd }: AddWishProps) {
  const [selected, setSelected] = useState('')
  const full = choices.length >= MAX_WISHES
  const available = destinations.filter(
    (destination) => !choices.some((choice) => choice.id === destination.id),
  )
  const candidate = available.find((destination) => String(destination.id) === selected)

  function add() {
    if (full || !candidate) return
    const { id, name, city, country } = candidate
    onAdd({ id, name, city, country })
    setSelected('')
  }

  return (
    <div className="form-field add-wish">
      <label htmlFor="wish-to-add">Destination à ajouter</label>
      <div className="form-actions">
        <select
          id="wish-to-add"
          ref={selectRef}
          value={selected}
          aria-describedby="wish-to-add-help"
          onChange={(event) => setSelected(event.target.value)}
        >
          <option value="">Choisir une destination</option>
          {available.map((destination) => (
            <option key={destination.id} value={destination.id}>
              {destination.name} ({destination.city}, {destination.country})
            </option>
          ))}
        </select>
        <button
          className="button button-secondary"
          type="button"
          aria-disabled={full || !candidate}
          onClick={add}
        >
          Ajouter
        </button>
      </div>
      <p className="field-help" id="wish-to-add-help">
        {full
          ? `Vous avez déjà ${MAX_WISHES} vœux : retirez-en un pour en ajouter un autre.`
          : 'La destination ajoutée devient votre dernier vœu ; montez-la ensuite si besoin.'}
      </p>
    </div>
  )
}

export default StudentWishesPage
