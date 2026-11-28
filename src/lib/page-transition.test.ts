import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { isStaleFirstVisitEntry, markInAppBack, pageDepth, screenOf, shouldAnimateNavigation, transitionDirection } from '@/lib/page-transition'

const PAGES = ['/titre', '/', '/revision', '/examen-civique', '/mentions-legales', '/examen-blanc', '/examen', '/examen/abc']

describe('pageDepth', () => {
  it('classe chaque page : titre 0, accueil 1, pages annexes 2, examen et détail 3', () => {
    expect(pageDepth('/titre')).toBe(0)
    expect(pageDepth('/')).toBe(1)
    expect(pageDepth('/revision')).toBe(2)
    expect(pageDepth('/examen-civique')).toBe(2)
    expect(pageDepth('/mentions-legales')).toBe(2)
    expect(pageDepth('/examen-blanc')).toBe(2)
    expect(pageDepth('/examen')).toBe(3)
    expect(pageDepth('/examen/abc')).toBe(3)
  })
})

describe('transitionDirection', () => {
  it('va en avant quand la page est plus profonde, en arrière quand elle l\'est moins, pour chaque couple', () => {
    for (const from of PAGES) {
      for (const to of PAGES) {
        if (pageDepth(from) === pageDepth(to)) continue
        const expected = pageDepth(to) < pageDepth(from) ? 'back' : 'forward'
        expect(transitionDirection(from, to, 'PUSH'), `${from} → ${to}`).toBe(expected)
      }
    }
  })

  it('accueil → titre = en arrière, accueil → révision ou examen = en avant', () => {
    expect(transitionDirection('/', '/titre', 'PUSH')).toBe('back')
    expect(transitionDirection('/', '/revision', 'PUSH')).toBe('forward')
    expect(transitionDirection('/', '/examen', 'PUSH')).toBe('forward')
    expect(transitionDirection('/examen/abc', '/', 'PUSH')).toBe('back')
  })

  it('à profondeur égale : en avant par un lien, en arrière par le retour du navigateur', () => {
    expect(transitionDirection('/examen-civique', '/revision', 'PUSH')).toBe('forward')
    expect(transitionDirection('/examen-civique', '/revision', 'POP')).toBe('back')
  })
})

describe('shouldAnimateNavigation', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: false,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    document.startViewTransition = vi.fn() as unknown as typeof document.startViewTransition
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    // @ts-expect-error the API is absent in jsdom: restore that state
    delete document.startViewTransition
  })

  it('anime un changement de page quand les animations sont activées et l\'API présente', () => {
    expect(shouldAnimateNavigation('/', '/revision', 'PUSH')).toBe(true)
  })

  it('n\'anime pas quand l\'animation est désactivée (choix enregistré)', () => {
    localStorage.setItem('motion', 'off')
    expect(shouldAnimateNavigation('/', '/revision', 'PUSH')).toBe(false)
  })

  it('n\'anime pas quand l\'appareil demande moins d\'animations et qu\'aucun choix n\'est enregistré', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: true,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    expect(shouldAnimateNavigation('/', '/revision', 'PUSH')).toBe(false)
  })

  it('n\'anime pas sans l\'API View Transitions', () => {
    // @ts-expect-error simulating an older browser
    delete document.startViewTransition
    expect(shouldAnimateNavigation('/', '/revision', 'PUSH')).toBe(false)
  })

  it('n\'anime pas entre deux écrans du même chemin (deux questions de l\'examen)', () => {
    expect(shouldAnimateNavigation('/examen', '/examen', 'PUSH')).toBe(false)
  })

  it('n\'anime pas un retour du navigateur sur iPhone (le geste de retour s\'anime déjà)', () => {
    vi.stubGlobal('navigator', { ...navigator, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' })
    expect(shouldAnimateNavigation('/revision', '/', 'POP')).toBe(false)
    expect(shouldAnimateNavigation('/', '/revision', 'PUSH')).toBe(true)
  })

  describe('retour déclenché par l\'appli', () => {
    beforeEach(() => {
      vi.stubGlobal('navigator', { ...navigator, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' })
    })

    it('anime un POP sur iPhone quand l\'appli l\'a marqué', () => {
      markInAppBack()
      expect(shouldAnimateNavigation('/titres/x', '/titre', 'POP')).toBe(true)
    })

    it('n\'anime pas un POP non marqué sur iPhone', () => {
      expect(shouldAnimateNavigation('/titres/x', '/titre', 'POP')).toBe(false)
    })

    it('la marque ne survit pas à la navigation suivante', () => {
      markInAppBack()
      shouldAnimateNavigation('/titres/x', '/titre', 'POP')
      expect(shouldAnimateNavigation('/titre', '/', 'POP')).toBe(false)
    })

    it('hors iOS, rien ne change (POP animé, marqué ou non)', () => {
      vi.stubGlobal('navigator', { ...navigator, userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/130' })
      expect(shouldAnimateNavigation('/titres/x', '/titre', 'POP')).toBe(true)
      markInAppBack()
      expect(shouldAnimateNavigation('/titres/x', '/titre', 'POP')).toBe(true)
    })
  })
})

describe('pages des fiches des titres', () => {
  it('une fiche est une page annexe, de profondeur 2', () => {
    expect(pageDepth('/titres/carte-de-resident')).toBe(2)
    expect(pageDepth('/titres/naturalisation')).toBe(2)
    expect(transitionDirection('/titre', '/titres/carte-de-resident', 'PUSH')).toBe('forward')
    expect(transitionDirection('/titres/carte-de-resident', '/', 'PUSH')).toBe('back')
  })
})

describe('écrans de la première visite', () => {
  const at = (step?: string) => ({ pathname: '/titre', state: step ? { step } : null })
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {} }))
    document.startViewTransition = vi.fn() as unknown as typeof document.startViewTransition
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    // @ts-expect-error the API is absent in jsdom: restore that state
    delete document.startViewTransition
  })

  it('screenOf distingue la bienvenue et le choix par le step ; le changement de titre reste /titre', () => {
    expect(screenOf(at('welcome'))).toBe('/titre:welcome')
    expect(screenOf(at('choice'))).toBe('/titre:choice')
    expect(screenOf(at())).toBe('/titre')
    expect(screenOf(at('autre'))).toBe('/titre')
    expect(screenOf({ pathname: '/', state: { step: 'choice' } })).toBe('/')
  })

  it('profondeurs : bienvenue avant le choix, le choix avant l\'accueil', () => {
    expect(pageDepth('/titre:welcome')).toBeLessThan(pageDepth('/titre:choice'))
    expect(pageDepth('/titre:choice')).toBeLessThan(pageDepth('/'))
    expect(pageDepth('/titre:choice')).toBe(pageDepth('/titre'))
  })

  it('sens : bienvenue → choix en avant, choix → bienvenue en arrière (bouton ou navigateur), choix → accueil en avant', () => {
    expect(transitionDirection('/titre:welcome', '/titre:choice', 'PUSH')).toBe('forward')
    expect(transitionDirection('/titre:choice', '/titre:welcome', 'POP')).toBe('back')
    expect(transitionDirection('/titre:choice', '/', 'REPLACE')).toBe('forward')
    expect(transitionDirection('/', '/titre:welcome', 'POP')).toBe('back')
  })

  it('une transition entre les deux écrans, qui partagent pourtant /titre', () => {
    vi.stubGlobal('navigator', { ...navigator, userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/130' })
    expect(shouldAnimateNavigation('/titre:welcome', '/titre:choice', 'PUSH')).toBe(true)
    expect(shouldAnimateNavigation('/titre:choice', '/titre:welcome', 'POP')).toBe(true)
    expect(shouldAnimateNavigation('/titre:choice', '/', 'REPLACE')).toBe(true)
  })

  it('les entrées remplacées sans changer d\'écran n\'animent pas (step posé au montage, sélection gardée)', () => {
    expect(shouldAnimateNavigation('/titre', '/titre:welcome', 'REPLACE')).toBe(false)
    expect(shouldAnimateNavigation('/titre:choice', '/titre:choice', 'REPLACE')).toBe(false)
    expect(shouldAnimateNavigation('/titre:choice', '/titre:welcome', 'REPLACE')).toBe(false)
  })

  it('une entrée de première visite alors que la première visite est finie est « périmée »', () => {
    expect(isStaleFirstVisitEntry(at('welcome'), false)).toBe(true)
    expect(isStaleFirstVisitEntry(at('choice'), false)).toBe(true)
    expect(isStaleFirstVisitEntry(at('welcome'), true)).toBe(false)
    expect(isStaleFirstVisitEntry(at(), false)).toBe(false)
    expect(isStaleFirstVisitEntry({ pathname: '/', state: null }, false)).toBe(false)
  })
})
