import { render, screen, fireEvent, act } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useNavigate } from 'react-router-dom'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { PageShell } from './PageShell'

function Nav() {
  const navigate = useNavigate()
  return (
    <>
      <button onClick={() => navigate('/revision')}>vers révision</button>
      <button onClick={() => navigate('/', { state: { a: 1 } })}>accueil encore</button>
      <button onClick={() => navigate('/mentions-legales#vos-donnees')}>vers données</button>
    </>
  )
}

function renderShell() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Nav />
      <PageShell>
        {(location) => (
          <Routes location={location}>
            <Route path="/" element={<p>Accueil</p>} />
            <Route path="/revision" element={<p>Révision</p>} />
            <Route
              path="/mentions-legales"
              element={
                <>
                  <p>Mentions</p>
                  <h2 id="vos-donnees">Vos données</h2>
                </>
              }
            />
          </Routes>
        )}
      </PageShell>
    </MemoryRouter>,
  )
}

describe('PageShell', () => {
  let scrollTo: ReturnType<typeof vi.fn>
  beforeEach(() => {
    localStorage.clear()
    scrollTo = vi.fn()
    vi.stubGlobal('scrollTo', scrollTo)
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: false,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    // @ts-expect-error the API is absent in jsdom
    delete document.startViewTransition
    document.documentElement.classList.remove('page-transition')
    delete document.documentElement.dataset.direction
  })

  it('sans API View Transitions, change de page tout de suite et sans classe de transition', () => {
    renderShell()
    fireEvent.click(screen.getByText('vers révision'))
    expect(screen.getByText('Révision')).toBeInTheDocument()
    expect(document.documentElement.classList.contains('page-transition')).toBe(false)
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0)
  })

  it('avec l\'API : la page change dans la transition, avec le sens et la classe, retirée à la fin', async () => {
    let finish: () => void = () => {}
    const finished = new Promise<void>((resolve) => (finish = resolve))
    const start = vi.fn((cb: () => void) => {
      // the old page is still there when the transition starts
      expect(screen.getByText('Accueil')).toBeInTheDocument()
      cb()
      return { finished }
    })
    document.startViewTransition = start as unknown as typeof document.startViewTransition
    renderShell()
    fireEvent.click(screen.getByText('vers révision'))
    expect(start).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Révision')).toBeInTheDocument()
    expect(document.documentElement.dataset.direction).toBe('forward')
    expect(document.documentElement.classList.contains('page-transition')).toBe(true)
    await act(async () => {
      finish()
      await finished
    })
    expect(document.documentElement.classList.contains('page-transition')).toBe(false)
  })

  it('une transition sautée (navigation plus rapide) ne laisse ni erreur ni classe', async () => {
    const skipped = () => Promise.reject(new DOMException('Transition was skipped', 'AbortError'))
    const start = vi.fn((cb: () => void) => {
      cb()
      return { ready: skipped(), updateCallbackDone: Promise.resolve(), finished: skipped() }
    })
    document.startViewTransition = start as unknown as typeof document.startViewTransition
    renderShell()
    fireEvent.click(screen.getByText('vers révision'))
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0))
    })
    expect(document.documentElement.classList.contains('page-transition')).toBe(false)
    expect(screen.getByText('Révision')).toBeInTheDocument()
  })

  it('aucune transition quand les animations sont désactivées', () => {
    localStorage.setItem('motion', 'off')
    const start = vi.fn()
    document.startViewTransition = start as unknown as typeof document.startViewTransition
    renderShell()
    fireEvent.click(screen.getByText('vers révision'))
    expect(start).not.toHaveBeenCalled()
    expect(screen.getByText('Révision')).toBeInTheDocument()
  })

  it('aucune transition quand seul l\'état change sur le même chemin', () => {
    const start = vi.fn()
    document.startViewTransition = start as unknown as typeof document.startViewTransition
    renderShell()
    fireEvent.click(screen.getByText('accueil encore'))
    expect(start).not.toHaveBeenCalled()
  })

  it('l\'ancre #vos-donnees reste gérée après le changement de page', () => {
    const scrollIntoView = vi.fn()
    const original = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = scrollIntoView
    try {
      renderShell()
      fireEvent.click(screen.getByText('vers données'))
      expect(scrollIntoView).toHaveBeenCalledTimes(1)
      expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByRole('heading', { name: 'Vos données' }))
    } finally {
      Element.prototype.scrollIntoView = original
    }
  })

  describe('première visite', () => {
    function Probe() {
      const navigate = useNavigate()
      return (
        <>
          <button onClick={() => navigate('/titre', { state: { step: 'choice' } })}>commencer</button>
          <button onClick={() => navigate(-1)}>précédent</button>
          <button onClick={() => navigate('/', { replace: true })}>continuer</button>
        </>
      )
    }
    function renderFirstVisit() {
      return render(
        <MemoryRouter initialEntries={[{ pathname: '/titre', state: { step: 'welcome' } }]}>
          <Probe />
          <PageShell>
            {(location) => (
              <Routes location={location}>
                <Route path="/titre" element={<p>{(location.state as { step?: string } | null)?.step === 'choice' ? 'Choix' : 'Bienvenue'}</p>} />
                <Route path="/" element={<p>Accueil</p>} />
              </Routes>
            )}
          </PageShell>
        </MemoryRouter>,
      )
    }
    function stubTransitions() {
      const start = vi.fn((cb: () => void) => {
        cb()
        return { finished: Promise.resolve() }
      })
      document.startViewTransition = start as unknown as typeof document.startViewTransition
      return start
    }

    it('bienvenue → choix : une transition en avant ; choix → bienvenue : une transition en arrière', async () => {
      const start = stubTransitions()
      renderFirstVisit()
      fireEvent.click(screen.getByText('commencer'))
      expect(start).toHaveBeenCalledTimes(1)
      expect(document.documentElement.dataset.direction).toBe('forward')
      expect(screen.getByText('Choix')).toBeInTheDocument()
      await act(async () => {})
      fireEvent.click(screen.getByText('précédent'))
      expect(start).toHaveBeenCalledTimes(2)
      expect(document.documentElement.dataset.direction).toBe('back')
      expect(screen.getByText('Bienvenue')).toBeInTheDocument()
    })

    it('choix → accueil (entrée remplacée) : une transition en avant', async () => {
      const start = stubTransitions()
      renderFirstVisit()
      fireEvent.click(screen.getByText('commencer'))
      await act(async () => {})
      fireEvent.click(screen.getByText('continuer'))
      expect(start).toHaveBeenCalledTimes(2)
      expect(document.documentElement.dataset.direction).toBe('forward')
      expect(screen.getByText('Accueil')).toBeInTheDocument()
    })

    it('retour depuis l\'accueil vers une entrée périmée : aucune transition, l\'accueil reste affiché, puis remplacé sans bruit', async () => {
      localStorage.setItem('target-title', 'resident')
      const start = stubTransitions()
      render(
        <MemoryRouter initialEntries={[{ pathname: '/titre', state: { step: 'welcome' } }, '/']} initialIndex={1}>
          <Probe />
          <PageShell>
            {(location) => (
              <Routes location={location}>
                <Route path="/titre" element={<p>Écran titre</p>} />
                <Route path="/" element={<p>Accueil</p>} />
              </Routes>
            )}
          </PageShell>
        </MemoryRouter>,
      )
      fireEvent.click(screen.getByText('précédent'))
      await act(async () => {})
      expect(start).not.toHaveBeenCalled()
      expect(screen.queryByText('Écran titre')).toBeNull()
      expect(screen.getByText('Accueil')).toBeInTheDocument()
    })
  })
})
