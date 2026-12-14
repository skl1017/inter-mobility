import { useEffect, useRef, useState } from 'react'

export type ApiState<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; data: T }

// Runs an API call when the component mounts, and again on `reload`.
export function useApi<T>(load: () => Promise<T>) {
  const [state, setState] = useState<ApiState<T>>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const loadRef = useRef(load)

  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    let active = true
    loadRef.current().then(
      (data) => {
        if (active) setState({ status: 'success', data })
      },
      (error: unknown) => {
        if (active) {
          setState({
            status: 'error',
            message: error instanceof Error ? error.message : 'Une erreur inconnue est survenue.',
          })
        }
      },
    )
    return () => {
      active = false
    }
  }, [attempt])

  function reload() {
    setState({ status: 'loading' })
    setAttempt((value) => value + 1)
  }

  return { state, reload }
}
