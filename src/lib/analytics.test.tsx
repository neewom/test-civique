// @vitest-environment-options { "url": "https://futurcitoyen.fr/" }
import { render, fireEvent, screen } from '@testing-library/react'
import { MemoryRouter, useNavigate } from 'react-router-dom'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  trackPageView,
  trackEvent,
  resetAnalyticsForTests,
  EXAM_STARTED,
  EXAM_FINISHED_PASSED,
  EXAM_FINISHED_NOT_YET,
  EXAM_STARTED_RESIDENT,
  EXAM_FINISHED_PASSED_RESIDENT,
  EXAM_FINISHED_NOT_YET_RESIDENT,
  examEvent,
} from './analytics'
import { PageViewTracker } from '@/components/PageViewTracker'

let beacon: ReturnType<typeof vi.fn>

function stubBeacon(impl: () => boolean = () => true) {
  beacon = vi.fn(impl)
  Object.defineProperty(navigator, 'sendBeacon', { value: beacon, configurable: true, writable: true })
}

function sentUrls(): URL[] {
  return beacon.mock.calls.map(([url]) => new URL(String(url), window.location.origin))
}

function setHostname(hostname: string) {
  vi.stubGlobal('location', { ...window.location, hostname, origin: `https://${hostname}` })
}

beforeEach(() => {
  resetAnalyticsForTests()
  stubBeacon()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('analytics — production (futurcitoyen.fr)', () => {
  it('envoie une page vue directement à GoatCounter avec ses paramètres', () => {
    trackPageView('/revision')
    expect(beacon).toHaveBeenCalledTimes(1)
    const [url] = sentUrls()
    expect(url.origin).toBe('https://futurcitoyen.goatcounter.com')
    expect(url.pathname).toBe('/count')
    expect(url.searchParams.get('p')).toBe('/revision')
    expect(url.searchParams.get('s')).toBe(String(window.screen.width))
    expect(url.searchParams.get('b')).toBe('0')
    expect(url.searchParams.get('rnd')).toMatch(/^[a-z0-9]{1,5}$/)
    expect(url.searchParams.has('e')).toBe(false)
  })

  it("n'envoie le référent qu'à la première page vue", () => {
    vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://www.google.com/')
    trackPageView('/')
    trackPageView('/examen-civique')
    const [first, second] = sentUrls()
    expect(first.searchParams.get('r')).toBe('https://www.google.com/')
    expect(second.searchParams.has('r')).toBe(false)
  })

  it("n'envoie pas deux fois le même chemin d'affilée, mais recompte un retour", () => {
    trackPageView('/')
    trackPageView('/')
    trackPageView('/revision')
    trackPageView('/')
    expect(sentUrls().map((u) => u.searchParams.get('p'))).toEqual(['/', '/revision', '/'])
  })

  it.each([
    EXAM_STARTED,
    EXAM_FINISHED_PASSED,
    EXAM_FINISHED_NOT_YET,
    EXAM_STARTED_RESIDENT,
    EXAM_FINISHED_PASSED_RESIDENT,
    EXAM_FINISHED_NOT_YET_RESIDENT,
  ] as const)(
    'envoie l’événement %s avec e=true',
    (name) => {
      trackEvent(name)
      const [url] = sentUrls()
      expect(`${url.origin}${url.pathname}`).toBe('https://futurcitoyen.goatcounter.com/count')
      expect(url.searchParams.get('p')).toBe(name)
      expect(url.searchParams.get('e')).toBe('true')
    },
  )

  it('examEvent : noms actuels pour la pluriannuelle, suffixe -resident pour la carte de résident', () => {
    expect(examEvent('started', 'pluriannuelle')).toBe('examen-commence')
    expect(examEvent('passed', 'pluriannuelle')).toBe('examen-termine-reussi')
    expect(examEvent('notYet', 'pluriannuelle')).toBe('examen-termine-pas-encore')
    expect(examEvent('started', 'resident')).toBe('examen-commence-resident')
    expect(examEvent('passed', 'resident')).toBe('examen-termine-reussi-resident')
    expect(examEvent('notYet', 'resident')).toBe('examen-termine-pas-encore-resident')
    expect(examEvent('started', 'naturalisation')).toBe('examen-commence-naturalisation')
    expect(examEvent('passed', 'naturalisation')).toBe('examen-termine-reussi-naturalisation')
    expect(examEvent('notYet', 'naturalisation')).toBe('examen-termine-pas-encore-naturalisation')
  })

  it('signale un navigateur piloté (navigator.webdriver) comme le fait count.js', () => {
    Object.defineProperty(navigator, 'webdriver', { get: () => true, configurable: true })
    try {
      trackPageView('/')
      expect(sentUrls()[0].searchParams.get('b')).toBe('153')
    } finally {
      Reflect.deleteProperty(navigator, 'webdriver')
    }
  })

  it('se replie sur fetch keepalive, sans cookie ni lecture de réponse, quand sendBeacon refuse', () => {
    stubBeacon(() => false)
    const fetchMock = vi.fn(() => Promise.resolve(new Response()))
    vi.stubGlobal('fetch', fetchMock)
    trackEvent(EXAM_STARTED)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url.startsWith('https://futurcitoyen.goatcounter.com/count?')).toBe(true)
    expect(init).toEqual({ method: 'POST', keepalive: true, credentials: 'omit', mode: 'no-cors' })
  })

  it('avale les erreurs : sendBeacon qui lève, fetch rejeté', async () => {
    stubBeacon(() => {
      throw new Error('blocked')
    })
    expect(() => trackPageView('/')).not.toThrow()
    stubBeacon(() => false)
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))))
    expect(() => trackEvent(EXAM_STARTED)).not.toThrow()
    await Promise.resolve()
  })

  it('fonctionne sans sendBeacon', () => {
    Object.defineProperty(navigator, 'sendBeacon', { value: undefined, configurable: true, writable: true })
    const fetchMock = vi.fn(() => Promise.resolve(new Response()))
    vi.stubGlobal('fetch', fetchMock)
    trackPageView('/')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('analytics — hors production', () => {
  it.each(['localhost', '127.0.0.1', 'machine.tail0000.ts.net', 'deploy-preview-62--test-civique.netlify.app', 'test-civique.netlify.app', 'www.futurcitoyen.fr', 'demo.futurcitoyen.fr'])(
    "n'envoie rien sur %s",
    (hostname) => {
      setHostname(hostname)
      const fetchMock = vi.fn()
      vi.stubGlobal('fetch', fetchMock)
      trackPageView('/')
      trackEvent(EXAM_STARTED)
      expect(beacon).not.toHaveBeenCalled()
      expect(fetchMock).not.toHaveBeenCalled()
    },
  )
})

function Navigator() {
  const navigate = useNavigate()
  return (
    <>
      <button onClick={() => navigate('/revision')}>Révision</button>
      <button onClick={() => navigate('/revision?theme=1', { state: { a: 1 } })}>Même page</button>
      <button onClick={() => navigate('/')}>Accueil</button>
    </>
  )
}

describe('PageViewTracker', () => {
  it('envoie une page vue au chargement et à chaque nouveau chemin, pas sur un changement de recherche ou d’état', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <PageViewTracker />
        <Navigator />
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Révision' }))
    fireEvent.click(screen.getByRole('button', { name: 'Même page' }))
    fireEvent.click(screen.getByRole('button', { name: 'Accueil' }))
    expect(sentUrls().map((u) => u.searchParams.get('p'))).toEqual(['/', '/revision', '/'])
  })

  it("n'envoie pas la chaîne de recherche", () => {
    render(
      <MemoryRouter initialEntries={['/revision?theme=1']}>
        <PageViewTracker />
      </MemoryRouter>,
    )
    expect(sentUrls()[0].searchParams.get('p')).toBe('/revision')
  })
})

describe('analytics — chemins regroupés (countedPath)', () => {
  const sentPath = () => sentUrls()[0].searchParams.get('p')

  it.each([
    '/',
    '/examen-blanc',
    '/examen',
    '/revision',
    '/examen-civique',
    '/centres',
    '/contact',
    '/titre',
    '/mentions-legales',
    '/titres/carte-de-sejour-pluriannuelle',
    '/titres/carte-de-resident',
    '/titres/naturalisation',
  ])('envoie %s tel quel', (path) => {
    trackPageView(path)
    expect(sentPath()).toBe(path)
  })

  it("regroupe le détail d'un examen sous /examen/detail, sans son identifiant", () => {
    trackPageView('/examen/1764230400000')
    expect(sentPath()).toBe('/examen/detail')
    expect(sentUrls()[0].toString()).not.toContain('1764230400000')
  })

  it.each(['/n-importe-quoi', '/titres/inconnu', '/titres', '/examen/a/b', '/admin.php', '/revision/secret'])(
    'envoie une adresse hors liste (%s) comme /adresse-inconnue',
    (path) => {
      trackPageView(path)
      expect(sentPath()).toBe('/adresse-inconnue')
      expect(sentUrls()[0].toString()).not.toContain(encodeURIComponent(path.slice(1)))
    },
  )

  it("ne compte pas l'ancienne adresse /regles : la redirection compte /examen-civique", () => {
    trackPageView('/regles')
    trackPageView('/Regles/')
    expect(sentUrls()).toHaveLength(0)
    trackPageView('/examen-civique')
    expect(sentUrls().map((u) => u.searchParams.get('p'))).toEqual(['/examen-civique'])
  })

  it('ignore la casse et le slash final, comme le routeur', () => {
    trackPageView('/Examen-Civique/')
    trackPageView('/examen/')
    trackPageView('/Examen/ABC/')
    expect(sentUrls().map((u) => u.searchParams.get('p'))).toEqual(['/examen-civique', '/examen', '/examen/detail'])
  })

  it('ne compte une fiche que si l\'adresse correspond exactement (casse comprise, slash final toléré)', () => {
    trackPageView('/titres/naturalisation/')
    trackPageView('/Titres/Naturalisation')
    trackPageView('/titres/Carte-de-Resident')
    expect(sentUrls().map((u) => u.searchParams.get('p'))).toEqual([
      '/titres/naturalisation',
      '/adresse-inconnue',
      '/adresse-inconnue',
    ])
  })

  it('garde le référent de la première page vue, même regroupée', () => {
    vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://www.google.com/')
    trackPageView('/page-inconnue')
    expect(sentPath()).toBe('/adresse-inconnue')
    expect(sentUrls()[0].searchParams.get('r')).toBe('https://www.google.com/')
  })
})

describe('analytics — page 404 (src/not-found.ts)', () => {
  it('envoie une page vue /adresse-inconnue sur futurcitoyen.fr seulement, et charge la feuille de style', async () => {
    vi.resetModules()
    vi.stubGlobal('location', { ...window.location, hostname: 'futurcitoyen.fr' })
    const beacon = vi.fn(() => true)
    vi.stubGlobal('navigator', { ...navigator, sendBeacon: beacon })
    await import('../not-found')
    expect(beacon).toHaveBeenCalledTimes(1)
    const url = new URL((beacon.mock.calls[0] as unknown as [string])[0])
    expect(url.origin + url.pathname).toBe('https://futurcitoyen.goatcounter.com/count')
    expect(url.searchParams.get('p')).toBe('/adresse-inconnue')
    expect(url.searchParams.get('e')).toBeNull()

    vi.resetModules()
    beacon.mockClear()
    vi.stubGlobal('location', { ...window.location, hostname: 'deploy-preview-1--test-civique.netlify.app' })
    await import('../not-found')
    expect(beacon).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})

describe('analytics — source de campagne (?src=)', () => {
  function setSearch(search: string) {
    window.history.replaceState(null, '', `/${search}`)
    resetAnalyticsForTests()
  }
  afterEach(() => {
    window.history.replaceState(null, '', '/')
  })

  it('envoie q=src=affiche avec la première page vue, sans toucher au chemin', () => {
    setSearch('?src=affiche')
    trackPageView('/')
    const [url] = sentUrls()
    expect(url.searchParams.get('q')).toBe('src=affiche')
    expect(url.searchParams.get('p')).toBe('/')
  })

  it.each(['?src=autre', '?src=Affiche', '?src=', '?src=affiche%20', '?source=affiche', '?x=1&src=a&src=b', ''])(
    'ignore une source inconnue, absente ou illisible (%s)',
    (search) => {
      setSearch(search)
      trackPageView('/')
      expect(sentUrls()[0].searchParams.has('q')).toBe(false)
    },
  )

  it("n'envoie jamais le reste de la chaîne de recherche", () => {
    setSearch('?theme=1&src=affiche&email=a@b.fr')
    trackPageView('/')
    const [url] = sentUrls()
    expect(url.searchParams.get('q')).toBe('src=affiche')
    expect(url.search).not.toContain('email')
    expect(url.search).not.toContain('theme')
  })

  it('ne la joint qu’à la première page vue, jamais aux suivantes ni aux événements', () => {
    setSearch('?src=affiche')
    trackPageView('/')
    trackPageView('/revision')
    trackEvent(EXAM_STARTED)
    const urls = sentUrls()
    expect(urls[0].searchParams.get('q')).toBe('src=affiche')
    expect(urls[1].searchParams.has('q')).toBe(false)
    expect(urls[2].searchParams.has('q')).toBe(false)
  })

  it("ne stocke rien et n'envoie rien hors production", () => {
    setSearch('?src=affiche')
    setHostname('deploy-preview-1--test-civique.netlify.app')
    trackPageView('/')
    expect(beacon).not.toHaveBeenCalled()
    expect(window.localStorage.length).toBe(0)
    expect(document.cookie).toBe('')
  })
})
