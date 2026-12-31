export type ApiHealth = {
  status: 'ok'
}

export type Role = 'student' | 'admin'

export type Account = {
  id: number
  email: string
  role: Role
}

export type FieldError = {
  field: string
  message: string
}

// Error sent by the API, or a network failure (status 0).
export class ApiError extends Error {
  status: number
  errors: FieldError[]

  constructor(status: number, message: string, errors: FieldError[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }
}

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/$/, '')

function isFieldError(value: unknown): value is FieldError {
  return (
    typeof value === 'object' &&
    value !== null &&
    'field' in value &&
    typeof value.field === 'string' &&
    'message' in value &&
    typeof value.message === 'string'
  )
}

async function toApiError(response: Response): Promise<ApiError> {
  const body: unknown = await response.json().catch(() => null)
  const fallback = `Le serveur a répondu avec le statut ${response.status}.`
  if (typeof body !== 'object' || body === null) {
    return new ApiError(response.status, fallback)
  }
  const message = 'message' in body && typeof body.message === 'string' ? body.message : fallback
  const errors = 'errors' in body && Array.isArray(body.errors) ? body.errors.filter(isFieldError) : []
  return new ApiError(response.status, message, errors)
}

// Calls the API with the session cookie. Returns the parsed JSON body, or
// undefined for an empty response (204).
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...init.headers,
      },
    })
  } catch {
    throw new ApiError(0, 'Le serveur est injoignable. Vérifiez votre connexion puis réessayez.')
  }

  if (!response.ok) {
    throw await toApiError(response)
  }
  if (response.status === 204) {
    return undefined as T
  }
  return (await response.json()) as T
}

function isApiHealth(value: unknown): value is ApiHealth {
  return typeof value === 'object' && value !== null && 'status' in value && value.status === 'ok'
}

export async function getApiHealth(): Promise<ApiHealth> {
  const body = await apiFetch<unknown>('/health')
  if (!isApiHealth(body)) {
    throw new Error('La réponse de santé du backend est invalide.')
  }
  return body
}

export function login(email: string, password: string): Promise<Account> {
  return apiFetch<Account>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export function logout(): Promise<void> {
  return apiFetch<void>('/auth/logout', { method: 'POST' })
}

// The logged-in account, or null without a session.
export async function getMe(): Promise<Account | null> {
  try {
    return await apiFetch<Account>('/auth/me')
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null
    }
    throw error
  }
}

export type Destination = {
  id: number
  name: string
  city: string
  country: string
  latitude: number
  longitude: number
  seats: number
  minGpa: number
  minEnglishScore: number
  sourceUrl: string
}

export type DestinationPage = {
  items: Destination[]
  page: number
  limit: number
  total: number
}

// Attribute values by key. A new attribute appears without any change here.
export type StudentAttributes = Record<string, number | boolean>

export type StudentSummary = {
  id: number
  email: string
  attributes: StudentAttributes
  // Destination ids, favourite first.
  wishes: number[]
}

// The whole catalogue in one call: the API caps a page at 100 items and the
// catalogue has 50.
export function getDestinations(): Promise<Destination[]> {
  return apiFetch<DestinationPage>('/destinations?limit=100').then((page) => page.items)
}

export function getStudents(): Promise<StudentSummary[]> {
  return apiFetch<StudentSummary[]>('/students')
}

export type AssignmentStatistics = {
  studentCount: number
  assignedCount: number
  eliminatedCount: number
  // Retained by the thresholds but left without a place.
  unassignedCount: number
  // wishRankCounts[0]: students who got their wish 1, and so on.
  wishRankCounts: number[]
  // 0 when the assignment is stable.
  blockingPairs: number
}

// One step of a student's path, round by round.
export type StudentStep = {
  round: number
  destinationId: number
  // Rank of the proposed wish; null for a displacement.
  wishRank: number | null
  event: 'held' | 'refused' | 'displaced'
}

export type StudentOutcome = {
  studentId: number
  eliminated: boolean
  // null when eliminated.
  score: number | null
  destinationId: number | null
  // Rank of the obtained wish (1 = favourite), null without a destination.
  wishRank: number | null
  // Path by round. Empty when eliminated by a threshold.
  steps: StudentStep[]
}

// What happened in one round, as counts.
export type RoundSummary = {
  round: number
  proposals: number
  held: number
  refused: number
  displaced: number
  freeAfter: number
}

// What the admin reads of an assignment, saved or not.
export type AssignmentResult = {
  configurationName: string
  algorithm: string
  statistics: AssignmentStatistics
  rounds: RoundSummary[]
  results: StudentOutcome[]
}

export type Simulation = AssignmentResult & { configurationId: number }

// Runs an assignment without saving it. The API answers 422 when the data
// or the configuration is invalid, with a message ready to show.
// Without an algorithm, the one of the configuration is used.
export function runSimulation(configurationId: number, algorithm?: string): Promise<Simulation> {
  return apiFetch<Simulation>('/simulations', {
    method: 'POST',
    body: JSON.stringify({ configurationId, algorithm }),
  })
}

// A saved run, as listed: without its results.
export type ExecutionSummary = {
  id: number
  // null once the configuration it came from is deleted.
  configurationId: number | null
  configurationName: string
  algorithm: string
  // ISO date.
  createdAt: string
  statistics: AssignmentStatistics
}

export type Execution = ExecutionSummary &
  AssignmentResult & {
    // Copy of the configuration when the run was launched.
    parameters: ConfigurationBody
  }

export type ReplayResult = {
  executionId: number
  identical: boolean
  // Students whose result differs.
  differences: number
}

// Runs an assignment and saves it. Same errors as runSimulation.
export function createExecution(configurationId: number, algorithm?: string): Promise<Execution> {
  return apiFetch<Execution>('/executions', {
    method: 'POST',
    body: JSON.stringify({ configurationId, algorithm }),
  })
}

// Most recent first.
export function getExecutions(): Promise<ExecutionSummary[]> {
  return apiFetch<ExecutionSummary[]>('/executions')
}

export function getExecution(id: number): Promise<Execution> {
  return apiFetch<Execution>(`/executions/${id}`)
}

// Computes the run again from its saved copy and compares. Saves nothing.
export function replayExecution(id: number): Promise<ReplayResult> {
  return apiFetch<ReplayResult>(`/executions/${id}/replay`, { method: 'POST' })
}

// A generated field: an attribute, or the wishes (type and generation null).
export type GenerationField = {
  key: string
  name: string
  type: 'number' | 'integer' | 'boolean' | null
  generation: Record<string, number> | null
  // Own seed of the field, null when it uses the global seed.
  seed: number | null
  // Seed really used to generate the field.
  effectiveSeed: number
}

export type Generation = {
  seed: number
  fields: GenerationField[]
}

export type RegenerationResult = {
  // Keys of the regenerated fields.
  regenerated: string[]
  studentCount: number
  generation: Generation
}

// `seed` only goes with targets 'all'. `seeds` gives an own seed per field,
// null clears it.
export type RegenerateRequest = {
  seed?: number
  seeds?: Record<string, number | null>
  targets: 'all' | string[]
}

export function getGeneration(): Promise<Generation> {
  return apiFetch<Generation>('/generation')
}

// Changes the data of the 1 000 students, in place (ADR 0010).
export function regenerate(request: RegenerateRequest): Promise<RegenerationResult> {
  return apiFetch<RegenerationResult>('/generation/regenerate', {
    method: 'POST',
    body: JSON.stringify(request),
  })
}

export type ThresholdType = 'minimum' | 'maximum'

// Eliminating threshold, on the raw value of the attribute.
export type Threshold = { type: ThresholdType; value: number }

export type CriterionSettings = {
  attribute: string
  weight: number
  divisor: number
  threshold?: Threshold
}

export type Configuration = {
  id: number
  name: string
  algorithm: string
  criteria: CriterionSettings[]
  // Attribute keys, most important first: the tie-break order.
  tieBreakOrder: string[]
}

// What the admin sends: the whole configuration, without its id.
export type ConfigurationBody = Omit<Configuration, 'id'>

export type AttributeDefinition = {
  key: string
  name: string
  type: 'number' | 'integer' | 'boolean'
  generation: Record<string, number>
}

export function getConfigurations(): Promise<Configuration[]> {
  return apiFetch<Configuration[]>('/configurations')
}

export function getAttributes(): Promise<AttributeDefinition[]> {
  return apiFetch<AttributeDefinition[]>('/attributes')
}

// Replaces the configuration: its criteria and tie-break order included.
export function saveConfiguration(id: number, body: ConfigurationBody): Promise<Configuration> {
  return apiFetch<Configuration>(`/configurations/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}

export type NewAttribute = {
  key: string
  name: string
  type: AttributeDefinition['type']
  generation: Record<string, number>
}

// Defines the attribute and generates its value for every student.
export function createAttribute(body: NewAttribute): Promise<AttributeDefinition> {
  return apiFetch<AttributeDefinition>('/attributes', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

// Only the name changes: key, type and generation stay as they are.
export function renameAttribute(key: string, name: string): Promise<AttributeDefinition> {
  return apiFetch<AttributeDefinition>(`/attributes/${encodeURIComponent(key)}`, {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  })
}

export type Wish = {
  // 1 = favourite.
  rank: number
  destination: Pick<Destination, 'id' | 'name' | 'city' | 'country'>
}

// Wishes of the logged-in student, favourite first.
export function getMyWishes(): Promise<Wish[]> {
  return apiFetch<Wish[]>('/me/wishes')
}

// Replaces every wish: the order of the list gives the rank. The API answers
// 400 with one error per position (destinationIds[i]) when the list is invalid.
export function saveMyWishes(destinationIds: number[]): Promise<Wish[]> {
  return apiFetch<Wish[]>('/me/wishes', {
    method: 'PUT',
    body: JSON.stringify({ destinationIds }),
  })
}

// Filters of the catalogue; absent ones are not sent. They combine.
export type DestinationFilters = {
  // Part of the name or of the city.
  q?: string
  country?: string
  // Keeps the destinations this English score gets into.
  englishScore?: number
  // Keeps the destinations this GPA gets into.
  gpa?: number
  // Keeps the destinations with at least this many seats.
  minSeats?: number
}

// One page of the catalogue with the filters, sorted by name. Parameters are
// always sent in the same order.
export function listDestinations(
  filters: DestinationFilters,
  page: number,
  limit = 20,
): Promise<DestinationPage> {
  const params = new URLSearchParams()
  for (const key of ['q', 'country', 'englishScore', 'gpa', 'minSeats'] as const) {
    const value = filters[key]
    if (value !== undefined) params.set(key, String(value))
  }
  params.set('page', String(page))
  params.set('limit', String(limit))
  return apiFetch<DestinationPage>(`/destinations?${params.toString()}`)
}

// One destination; the API answers 404 when the id is unknown.
export function getDestination(id: number): Promise<Destination> {
  return apiFetch<Destination>(`/destinations/${id}`)
}

// Countries of the catalogue, in alphabetical order: choices of the filter.
export function getDestinationCountries(): Promise<string[]> {
  return apiFetch<string[]>('/destinations/countries')
}
