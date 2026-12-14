import { vi } from 'vitest'

export type MockResponse = { status?: number; body?: unknown }

// Replaces fetch: each request gets the response registered for
// "METHOD /path" (path without the /api prefix). Tests never use the network.
export function mockFetch(routes: Record<string, MockResponse>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost')
    const key = `${init?.method ?? 'GET'} ${url.pathname.replace(/^\/api/, '')}${url.search}`
    const route = routes[key]
    if (!route) throw new Error(`Unexpected request: ${key}`)
    const status = route.status ?? 200
    return new Response(status === 204 ? null : JSON.stringify(route.body ?? {}), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}
