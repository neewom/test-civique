// @vitest-environment-options { "url": "https://futurcitoyen.fr/?src=affiche" }
// Real first-visit redirect: Home sends / to /titre before the tracker's effect, `?src=` must survive
import { render, screen, waitFor } from '@testing-library/react'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import App from '@/App'
import { resetAnalyticsForTests } from '@/lib/analytics'

let beacon: ReturnType<typeof vi.fn>

beforeEach(() => {
  window.localStorage.clear()
  window.history.replaceState(null, '', '/?src=affiche')
  resetAnalyticsForTests()
  beacon = vi.fn(() => true)
  Object.defineProperty(navigator, 'sendBeacon', { value: beacon, configurable: true, writable: true })
})
afterEach(() => {
  vi.restoreAllMocks()
  window.history.replaceState(null, '', '/')
})

describe('source de campagne et redirection de première visite', () => {
  it('compte la visite /?src=affiche malgré la redirection vers /titre', async () => {
    render(<App />)
    await waitFor(() => expect(window.location.pathname).toBe('/titre'))
    await screen.findByRole('heading', { level: 1 })
    const urls = beacon.mock.calls.map(([u]) => new URL(String(u)))
    const withSource = urls.filter((u) => u.searchParams.get('q') === 'src=affiche')
    expect(withSource).toHaveLength(1)
    expect(urls[0].searchParams.get('q')).toBe('src=affiche')
    expect(urls[0].searchParams.get('p')).toBe('/')
    expect(urls.map((u) => u.searchParams.get('p'))).toContain('/titre')
    expect(urls.every((u) => !u.search.includes('%3F'))).toBe(true)
  })
})
