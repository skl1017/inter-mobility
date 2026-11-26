export type ApiHealth = {
  status: 'ok'
}

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/$/, '')

function isApiHealth(value: unknown): value is ApiHealth {
  return (
    typeof value === 'object' &&
    value !== null &&
    'status' in value &&
    value.status === 'ok'
  )
}

export async function getApiHealth(): Promise<ApiHealth> {
  const response = await fetch(`${apiBaseUrl}/health`)
  if (!response.ok) {
    throw new Error(`Le backend a répondu avec le statut ${response.status}.`)
  }

  const body: unknown = await response.json()
  if (!isApiHealth(body)) {
    throw new Error('La réponse de santé du backend est invalide.')
  }

  return body
}
