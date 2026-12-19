import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError, getMyWishes, saveMyWishes, type Wish } from '../api/client'
import { useApi } from '../hooks/useApi'

const MAX_WISHES = 5
const SAVE_ERROR = 'Impossible d’ajouter cette destination à vos vœux. Réessayez.'

type Props = { destinationId: number; name: string }

// Section of a destination page: says whether the destination is among the
// student's wishes and lets them add it, as their last wish.
function AddToWishes({ destinationId, name }: Props) {
  const { state, reload } = useApi(getMyWishes)
  const [saved, setSaved] = useState<Wish[] | null>(null)
  const [announcement, setAnnouncement] = useState('')

  return (
    <section aria-labelledby="add-to-wishes-heading">
      <h2 className="section-heading" id="add-to-wishes-heading">
        Mes vœux
      </h2>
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
        <WishStatus
          wishes={saved ?? state.data}
          justAdded={saved !== null}
          destinationId={destinationId}
          name={name}
          onAdded={(wishes, rank) => {
            setSaved(wishes)
            setAnnouncement(`${name} est ajoutée à vos vœux, en vœu ${rank}.`)
          }}
        />
      )}
      <p className="announcement" aria-live="polite">
        {announcement}
      </p>
    </section>
  )
}

type WishStatusProps = Props & {
  wishes: Wish[]
  // True right after an addition: the focus then moves to the link.
  justAdded: boolean
  onAdded: (wishes: Wish[], rank: number) => void
}

// Already a wish, no room left, or the button to add it.
function WishStatus({ wishes, destinationId, name, justAdded, onAdded }: WishStatusProps) {
  const position = wishes.findIndex((wish) => wish.destination.id === destinationId)
  if (position >= 0) {
    return <AlreadyChosen rank={position + 1} takeFocus={justAdded} />
  }
  if (wishes.length >= MAX_WISHES) {
    return (
      <p>
        Vous avez déjà {MAX_WISHES} vœux. Retirez-en un dans{' '}
        <Link to="/student/wishes">Mes vœux</Link> pour ajouter cette destination.
      </p>
    )
  }
  return (
    <AddButton
      wishes={wishes}
      destinationId={destinationId}
      name={name}
      justAdded={justAdded}
      onAdded={onAdded}
    />
  )
}

// The destination is a wish: its rank, and the page to reorder the wishes.
// Right after an addition, the link takes the focus the button had.
function AlreadyChosen({ rank, takeFocus }: { rank: number; takeFocus: boolean }) {
  const linkRef = useRef<HTMLAnchorElement>(null)
  useEffect(() => {
    if (takeFocus) linkRef.current?.focus()
  }, [takeFocus])
  return (
    <p>
      Cette destination est votre vœu {rank}.{' '}
      <Link ref={linkRef} to="/student/wishes">
        Classer mes vœux
      </Link>
    </p>
  )
}

// Adds the destination after the other wishes, in one request.
function AddButton({ wishes, destinationId, name, onAdded }: WishStatusProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const rank = wishes.length + 1

  async function add() {
    setBusy(true)
    setError('')
    try {
      const ids = [...wishes.map((wish) => wish.destination.id), destinationId]
      onAdded(await saveMyWishes(ids), rank)
    } catch (caught) {
      setError(
        caught instanceof ApiError ? (caught.errors[0]?.message ?? caught.message) : SAVE_ERROR,
      )
      setBusy(false)
    }
  }

  return (
    <>
      <button
        className="button"
        type="button"
        disabled={busy}
        aria-describedby="add-to-wishes-help"
        onClick={add}
      >
        {busy ? 'Ajout…' : `Ajouter ${name} à mes vœux`}
      </button>
      <p className="field-help" id="add-to-wishes-help">
        Elle deviendra votre vœu {rank} ; vous pourrez la monter ensuite dans « Mes vœux ».
      </p>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
    </>
  )
}

export default AddToWishes
