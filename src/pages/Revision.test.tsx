import { themeLabel } from '@/lib/themes'
import { render, screen, fireEvent, within, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import Revision from './Revision'
import type { ReviewState } from './ExamenDetail'
import allQuestions from '@/data/questions.json'
import { getLoadedPack } from '@/lib/question-packs'
import { stubWideScreen } from '@/test/wide-screen'
import { ThemeProvider } from '@/components/ThemeProvider'

function makeLocalStorageMock() {
  let store: Record<string, string> = {}
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => { store[key] = value },
    removeItem: (key: string) => { delete store[key] },
    clear: () => { store = {} },
  }
}
const localStorageMock = makeLocalStorageMock()

beforeEach(() => {
  vi.stubGlobal('localStorage', localStorageMock)
  localStorageMock.clear()
  // An old value of the previous (session) memory must not matter: each test starts clean
  sessionStorage.clear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

// Revision shows the pool of the chosen title, the multi-year permit by default
const questions = allQuestions.filter((q) => q.lists.includes('pluriannuelle'))
const official = questions.filter((q) => q.notion !== 'mise-en-situation')
const situational = questions.filter((q) => q.notion === 'mise-en-situation')
const themes = [...new Set(questions.map((q) => q.theme))]
// Stored theme values; what the page shows goes through themeLabel
const shownTheme = themeLabel

function renderRevision(state?: unknown) {
  render(
    <MemoryRouter initialEntries={[{ pathname: '/revision', state }]}>
      <Revision />
    </MemoryRouter>,
  )
}

function setHistory(...exams: { questionId: number; correct: boolean }[][]) {
  localStorage.setItem(
    'quiz-history',
    JSON.stringify(
      exams.map((answers, i) => ({
        id: `e${i}`,
        date: '2026-11-01T10:00:00.000Z',
        score: 0,
        total: 40,
        answers: answers.map((a) => ({ ...a, chosen: a.correct ? 'x' : null })),
      })),
    ),
  )
}

const pill = (name: string | RegExp) => screen.getByRole('button', { name: typeof name === 'string' ? shownTheme(name) : name })
const shownCards = () => screen.queryAllByText('Bonne réponse')

describe('Revision — nombre de questions par titre', () => {
  it.each([
    ['pluriannuelle', 'Carte de séjour pluriannuelle'],
    ['resident', 'Carte de résident'],
    ['naturalisation', 'Naturalisation'],
  ])('%s : questions classiques + mises en situation calculées', (key, label) => {
    localStorageMock.setItem('target-title', key)
    const pool = allQuestions.filter((q) => (q.lists as string[]).includes(key))
    const classic = pool.filter((q) => q.notion !== 'mise-en-situation').length
    const situ = pool.filter((q) => q.notion === 'mise-en-situation').length
    renderRevision()
    expect(screen.getByText(`${label} · ${classic} questions + ${situ} mises en situation`)).toBeInTheDocument()
    expect(situ).toBe(100)
  })

  it('« Vie en société » est affiché « Vivre dans la société française »', () => {
    renderRevision()
    expect(screen.getByRole('button', { name: 'Vivre dans la société française' })).toBeInTheDocument()
    expect(screen.queryByText(/Vie en société/)).not.toBeInTheDocument()
  })
})

describe('Revision — structure', () => {
  it('donne le titre "Révision · Futur Citoyen" à l\'onglet', () => {
    renderRevision()
    expect(document.title).toBe("Questions de l'examen civique à réviser · Futur Citoyen")
  })

  it('affiche le titre « Réviser », le titre visé et le nombre de questions', () => {
    renderRevision()
    expect(screen.getByRole('heading', { level: 1, name: 'Réviser' })).toBeInTheDocument()
    expect(screen.getByText(`Carte de séjour pluriannuelle · ${official.length} questions + ${situational.length} mises en situation`)).toBeInTheDocument()
  })

  it('affiche toutes les questions avec leur bonne réponse', () => {
    renderRevision()
    expect(shownCards()).toHaveLength(questions.length)
    questions.forEach((q) => {
      expect(screen.getByRole('heading', { level: 3, name: q.question })).toBeInTheDocument()
    })
    // 291 role queries take about 4 s alone and pass the 5 s default when the suite runs in parallel
  }, 15_000)

  it('regroupe les questions par thème', () => {
    renderRevision()
    themes.forEach((theme) => {
      const section = screen.getByRole('region', { name: `Thème : ${shownTheme(theme)}` })
      expect(within(section).getAllByRole('listitem')).toHaveLength(questions.filter((q) => q.theme === theme).length)
    })
  })

  it('affiche le lien retour vers le parcours', () => {
    renderRevision()
    expect(screen.getByRole('link', { name: 'Mon parcours' })).toHaveAttribute('href', '/')
  })
})

describe('Revision — filtres par thème', () => {
  it('« Tous les thèmes » est actif par défaut, avec une pastille par thème', () => {
    renderRevision()
    expect(pill('Tous les thèmes')).toHaveAttribute('aria-pressed', 'true')
    themes.forEach((theme) => expect(pill(theme)).toHaveAttribute('aria-pressed', 'false'))
  })

  it('filtrer par thème n\'affiche que les questions de ce thème', () => {
    renderRevision()
    fireEvent.click(pill(themes[0]))
    expect(pill(themes[0])).toHaveAttribute('aria-pressed', 'true')
    expect(pill('Tous les thèmes')).toHaveAttribute('aria-pressed', 'false')
    expect(shownCards()).toHaveLength(questions.filter((q) => q.theme === themes[0]).length)
    expect(screen.queryByText(questions.find((q) => q.theme !== themes[0])!.question)).not.toBeInTheDocument()
  })

  it('« Tous les thèmes » réaffiche toutes les questions', () => {
    renderRevision()
    fireEvent.click(pill(themes[0]))
    fireEvent.click(pill('Tous les thèmes'))
    expect(shownCards()).toHaveLength(questions.length)
  })
})

describe('Revision — sans les mises en situation', () => {
  it('retire les mises en situation ; le décompte du titre ne change pas', () => {
    renderRevision()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sans les mises en situation' }))
    expect(shownCards()).toHaveLength(official.length)
    expect(screen.queryByText(situational[0].question)).not.toBeInTheDocument()
    expect(screen.getByText(`Carte de séjour pluriannuelle · ${official.length} questions + ${situational.length} mises en situation`)).toBeInTheDocument()
  })

  it('garde le thème choisi quand on coche ou décoche la case', () => {
    renderRevision()
    const checkbox = screen.getByRole('checkbox', { name: 'Sans les mises en situation' })
    fireEvent.click(pill(themes[0]))
    fireEvent.click(checkbox)
    expect(pill(themes[0])).toHaveAttribute('aria-pressed', 'true')
    expect(shownCards()).toHaveLength(official.filter((q) => q.theme === themes[0]).length)
    fireEvent.click(checkbox)
    expect(pill(themes[0])).toHaveAttribute('aria-pressed', 'true')
    expect(shownCards()).toHaveLength(questions.filter((q) => q.theme === themes[0]).length)
  })
})

describe('Revision — À revoir', () => {
  it('affiche « À revoir (0) » et un message quand rien n\'est à revoir', () => {
    renderRevision()
    fireEvent.click(pill('À revoir (0)'))
    expect(shownCards()).toHaveLength(0)
    expect(screen.getByText('Aucune question à revoir pour l\'instant.')).toBeInTheDocument()
  })

  it('ignore les questions retirées des données : compte à 0 et message explicatif', () => {
    setHistory([{ questionId: 99999, correct: false }, { questionId: 88888, correct: false }])
    renderRevision()
    fireEvent.click(pill('À revoir (0)'))
    expect(shownCards()).toHaveLength(0)
    expect(screen.getByText('Aucune question à revoir pour l\'instant.')).toBeInTheDocument()
  })

  it('n\'affiche que les questions dont la dernière réponse était fausse ou absente', () => {
    setHistory(
      [{ questionId: 1, correct: false }, { questionId: 2, correct: false }, { questionId: 3, correct: true }],
      [{ questionId: 1, correct: true }, { questionId: 200, correct: false }],
    )
    renderRevision()
    fireEvent.click(pill('À revoir (2)'))
    expect(shownCards()).toHaveLength(2)
    expect(screen.getByText(questions.find((q) => q.id === 2)!.question)).toBeInTheDocument()
    expect(screen.getByText(questions.find((q) => q.id === 200)!.question)).toBeInTheDocument()
    expect(screen.queryByText(questions.find((q) => q.id === 1)!.question)).not.toBeInTheDocument()
  })

  it('le compte suit la case « Sans les mises en situation »', () => {
    setHistory([{ questionId: 2, correct: false }, { questionId: 200, correct: false }])
    renderRevision()
    fireEvent.click(pill('À revoir (2)'))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sans les mises en situation' }))
    expect(pill('À revoir (1)')).toHaveAttribute('aria-pressed', 'true')
    expect(shownCards()).toHaveLength(1)
  })

  it('invite à décocher la case quand elle masque toutes les questions à revoir', () => {
    setHistory([{ questionId: 200, correct: false }])
    renderRevision()
    fireEvent.click(pill('À revoir (1)'))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sans les mises en situation' }))
    expect(screen.getByText('Aucune question avec ces filtres.')).toBeInTheDocument()
    expect(screen.getByText(/Décochez « Sans les mises en situation »/)).toBeInTheDocument()
  })
})

describe('Revision — arrivée depuis le détail d\'un examen', () => {
  it('s\'ouvre sur les questions de cet examen', () => {
    const state: ReviewState = { reviewIds: [5, 250] }
    renderRevision(state)
    expect(pill('Cet examen (2)')).toHaveAttribute('aria-pressed', 'true')
    expect(shownCards()).toHaveLength(2)
    expect(screen.getByText(questions.find((q) => q.id === 5)!.question)).toBeInTheDocument()
  })

  it('permet de revenir à toutes les questions', () => {
    renderRevision({ reviewIds: [5] })
    fireEvent.click(pill('Tous les thèmes'))
    expect(shownCards()).toHaveLength(questions.length)
  })

  it('ignore les valeurs invalides', () => {
    renderRevision({ reviewIds: [5, 'x', 99999, null] })
    expect(pill('Cet examen (1)')).toBeInTheDocument()
    expect(shownCards()).toHaveLength(1)
  })

  it('s\'ouvre normalement sans identifiant valide', () => {
    renderRevision({ reviewIds: 'x' })
    expect(screen.queryByRole('button', { name: /Cet examen/ })).not.toBeInTheDocument()
    expect(pill('Tous les thèmes')).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('Revision — lien source', () => {
  type WithSource = (typeof questions)[number] & { source?: { url: string; label: string } }
  // The page reads the questions of the pack of the title, in memory since the test setup: edit those objects
  let first: WithSource
  let realSources: Map<WithSource, WithSource['source']>

  beforeEach(() => {
    const pack = getLoadedPack('pluriannuelle') as WithSource[]
    first = pack[0]
    // Real sources are set aside so each test controls which question has one.
    realSources = new Map(pack.filter((q) => q.source).map((q) => [q, q.source]))
    realSources.forEach((_, q) => delete q.source)
  })
  afterEach(() => {
    delete first.source
    realSources.forEach((source, q) => { q.source = source })
  })

  it('affiche le lien source sous l\'explication d\'une question qui en a un', () => {
    first.source = { url: 'https://www.elysee.fr/x', label: 'elysee.fr' }
    renderRevision()
    const links = screen.getAllByRole('link', { name: /^Source :/ })
    expect(links).toHaveLength(1)
    expect(links[0]).toHaveAccessibleName('Source : elysee.fr (nouvel onglet)')
    expect(links[0]).toHaveAttribute('href', 'https://www.elysee.fr/x')
    const card = links[0].closest('li')!
    expect(within(card).getByRole('heading', { level: 3 })).toHaveTextContent(first.question)
    // Under the explanation
    expect(within(card).getByText(first.explanation).compareDocumentPosition(links[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('n\'affiche aucun lien source quand aucune question n\'en a', () => {
    renderRevision()
    expect(screen.queryByRole('link', { name: /^Source :/ })).not.toBeInTheDocument()
  })
})

describe('Revision — en-tête', () => {
  it.each([true, false])('un seul bouton « Réglages » et aucun interrupteur de thème (grand écran : %s)', (wide) => {
    stubWideScreen(wide)
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/revision']}>
          <Revision />
        </MemoryRouter>
      </ThemeProvider>,
    )
    expect(screen.getAllByRole('button', { name: 'Réglages' })).toHaveLength(1)
    expect(screen.queryByRole('switch')).toBeNull()
  })
})

describe('Revision — titre visé', () => {
  it('« À revoir » ne prend que les examens du titre choisi (sans titre = pluriannuelle)', () => {
    localStorage.setItem(
      'quiz-history',
      JSON.stringify([
        { id: 'a', date: '2026-11-01T10:00:00.000Z', score: 0, total: 40, answers: [{ questionId: 1, chosen: null, correct: false }] },
        {
          id: 'b',
          date: '2026-11-02T10:00:00.000Z',
          score: 0,
          total: 40,
          title: 'resident',
          answers: [{ questionId: 2, chosen: null, correct: false }],
        },
      ]),
    )
    renderRevision()
    expect(pill('À revoir (1)')).toBeInTheDocument()
  })

  it('« Sans les mises en situation » retire les questions de notion mise-en-situation', () => {
    renderRevision()
    fireEvent.click(screen.getByLabelText('Sans les mises en situation'))
    const classical = questions.filter((q) => q.notion !== 'mise-en-situation')
    expect(shownCards()).toHaveLength(classical.length)
  })
})

describe('Revision — carte de résident', () => {
  const residentQuestions = allQuestions.filter((q) => q.lists.includes('resident'))

  it('affiche le libellé du titre et le nombre de questions de la liste de la carte de résident', () => {
    localStorageMock.setItem('target-title', 'resident')
    renderRevision()
    expect(residentQuestions.filter((q) => q.notion !== 'mise-en-situation')).toHaveLength(209)
    expect(screen.getByText(`Carte de résident · 209 questions + 100 mises en situation`)).toBeInTheDocument()
    expect(screen.queryByText(/Carte de séjour pluriannuelle/)).toBeNull()
  })

  it('« sans les mises en situation » retire celles de la carte de résident', () => {
    localStorageMock.setItem('target-title', 'resident')
    renderRevision()
    fireEvent.click(screen.getByRole('checkbox', { name: /mises en situation/ }))
    const official = residentQuestions.filter((q) => q.notion !== 'mise-en-situation')
    expect(screen.getByText(`Carte de résident · ${official.length} questions + 100 mises en situation`)).toBeInTheDocument()
  })
})

describe('Revision — naturalisation', () => {
  const natQuestions = allQuestions.filter((q) => q.lists.includes('naturalisation'))

  it('affiche le libellé du titre et le nombre de questions de la liste de la naturalisation', () => {
    localStorageMock.setItem('target-title', 'naturalisation')
    renderRevision()
    expect(natQuestions.filter((q) => q.notion !== 'mise-en-situation')).toHaveLength(258)
    expect(screen.getByText(`Naturalisation · 258 questions + 100 mises en situation`)).toBeInTheDocument()
    expect(screen.queryByText(/Carte de séjour pluriannuelle/)).toBeNull()
  })

  it('« sans les mises en situation » retire celles de la naturalisation', () => {
    localStorageMock.setItem('target-title', 'naturalisation')
    renderRevision()
    fireEvent.click(screen.getByRole('checkbox', { name: /mises en situation/ }))
    const official = natQuestions.filter((q) => q.notion !== 'mise-en-situation')
    expect(screen.getByText(`Naturalisation · ${official.length} questions + 100 mises en situation`)).toBeInTheDocument()
  })
})

describe('Revision — filtres retrouvés au retour (appareil)', () => {
  const KEY = 'revision-view:pluriannuelle'
  const stored = () => JSON.parse(localStorageMock.getItem(KEY) ?? 'null')
  const theme0 = themes[0]

  it('mémorise le filtre et la case dans localStorage, jamais dans sessionStorage', () => {
    renderRevision()
    fireEvent.click(pill(theme0))
    fireEvent.click(screen.getByLabelText('Sans les mises en situation'))
    expect(stored()).toMatchObject({ filter: { kind: 'theme', theme: theme0 }, excludeSituational: true })
    expect(Object.keys(sessionStorage)).toEqual([])
  })

  it('aller-retour : le thème et la case sont retrouvés', () => {
    const first = render(
      <MemoryRouter initialEntries={['/revision']}>
        <Revision />
      </MemoryRouter>,
    )
    fireEvent.click(pill(theme0))
    fireEvent.click(screen.getByLabelText('Sans les mises en situation'))
    first.unmount()
    renderRevision()
    expect(pill(theme0)).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Sans les mises en situation')).toBeChecked()
  })

  it('retrouve « À revoir » quand il reste des questions à revoir', () => {
    setHistory([{ questionId: official[0].id, correct: false }])
    localStorageMock.setItem(KEY, JSON.stringify({ filter: { kind: 'review' }, excludeSituational: false, scrollY: 0 }))
    renderRevision()
    expect(screen.getByRole('button', { name: /À revoir/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('« À revoir » devenu vide retombe sur « Tous les thèmes »', () => {
    localStorageMock.setItem(KEY, JSON.stringify({ filter: { kind: 'review' }, excludeSituational: false, scrollY: 0 }))
    renderRevision()
    expect(screen.getByRole('button', { name: 'Tous les thèmes' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('un thème inconnu retombe sur « Tous les thèmes »', () => {
    localStorageMock.setItem(KEY, JSON.stringify({ filter: { kind: 'theme', theme: 'Inconnu' }, excludeSituational: true, scrollY: 0 }))
    renderRevision()
    expect(screen.getByRole('button', { name: 'Tous les thèmes' })).toHaveAttribute('aria-pressed', 'true')
  })

  it.each(['pas du json{', 'null', '42', '{"filter":"all"}', '{"filter":{"kind":"autre"}}'])(
    'valeur illisible ignorée (%s)',
    (raw) => {
      localStorageMock.setItem(KEY, raw)
      renderRevision()
      expect(screen.getByRole('button', { name: 'Tous les thèmes' })).toHaveAttribute('aria-pressed', 'true')
      expect(screen.getByLabelText('Sans les mises en situation')).not.toBeChecked()
    },
  )

  it("l'arrivée par « Réviser ces n questions » prime : rien n'est restauré", () => {
    localStorageMock.setItem(KEY, JSON.stringify({ filter: { kind: 'theme', theme: theme0 }, excludeSituational: true, scrollY: 800 }))
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    vi.useFakeTimers()
    const state: ReviewState = { reviewIds: [official[0].id] }
    renderRevision(state)
    vi.advanceTimersByTime(100)
    expect(screen.getByRole('button', { name: /Cet examen/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Sans les mises en situation')).not.toBeChecked()
    expect(scrollTo).not.toHaveBeenCalled()
    // And the exam filter is never written over the memory
    expect(stored().filter).toEqual({ kind: 'theme', theme: theme0 })
    vi.useRealTimers()
    scrollTo.mockRestore()
  })

  it("une ancienne valeur de sessionStorage est ignorée (pas de migration)", () => {
    sessionStorage.setItem(KEY, JSON.stringify({ filter: { kind: 'theme', theme: theme0 }, excludeSituational: true, scrollY: 500 }))
    renderRevision()
    expect(screen.getByRole('button', { name: 'Tous les thèmes' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Sans les mises en situation')).not.toBeChecked()
  })

  it('une clé par titre', () => {
    localStorageMock.setItem('target-title', 'resident')
    localStorageMock.setItem(KEY, JSON.stringify({ filter: { kind: 'theme', theme: theme0 }, excludeSituational: true, scrollY: 0 }))
    renderRevision()
    expect(screen.getByRole('button', { name: 'Tous les thèmes' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByLabelText('Sans les mises en situation'))
    expect(JSON.parse(localStorageMock.getItem('revision-view:resident')!).excludeSituational).toBe(true)
    expect(stored().excludeSituational).toBe(true)
    expect(stored().filter.theme).toBe(theme0)
  })

  it('signale à la coque de page qu\'une position mémorisée sera remise (le focus ne va pas sur le titre)', () => {
    localStorageMock.setItem(KEY, JSON.stringify({ filter: { kind: 'all' }, excludeSituational: false, scrollY: 1234 }))
    renderRevision()
    expect(document.querySelector('[data-restores-scroll]')).not.toBeNull()
  })

  it('première entrée (aucune position mémorisée) : pas de signal, le focus peut aller au titre', () => {
    localStorageMock.setItem(KEY, JSON.stringify({ filter: { kind: 'all' }, excludeSituational: false, scrollY: 0 }))
    renderRevision()
    expect(document.querySelector('[data-restores-scroll]')).toBeNull()
  })

  it('remet la position de défilement mémorisée', () => {
    localStorageMock.setItem(KEY, JSON.stringify({ filter: { kind: 'all' }, excludeSituational: false, scrollY: 1234 }))
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    vi.useFakeTimers()
    renderRevision()
    vi.advanceTimersByTime(100)
    expect(scrollTo).toHaveBeenCalledWith(0, 1234)
    vi.useRealTimers()
    scrollTo.mockRestore()
  })

  it('un stockage local bloqué ne casse pas la page', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('blocked') },
      setItem: () => { throw new Error('blocked') },
    })
    renderRevision()
    fireEvent.click(pill(theme0))
    expect(pill(theme0)).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('Revision — retour en haut des cartes quand on change la liste', () => {
  const theme0 = themes[0]
  afterEach(() => {
    vi.restoreAllMocks()
    // @ts-expect-error restore the jsdom default (own property removed)
    delete window.scrollY
  })

  function setup(scrollY: number) {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    Object.defineProperty(window, 'scrollY', { configurable: true, value: scrollY })
    // Cards column 300 px below the top of the page (jsdom has no layout)
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      () => ({ top: 300 - scrollY, height: 0, bottom: 0, left: 0, right: 0, width: 0, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect,
    )
    return scrollTo
  }

  it("un filtre choisi depuis le bas de la liste remonte au haut des cartes", () => {
    const scrollTo = setup(20000)
    renderRevision()
    fireEvent.click(pill(theme0))
    expect(scrollTo).toHaveBeenCalledWith(0, 300)
    scrollTo.mockRestore()
  })

  it('cocher la case depuis le bas remonte aussi', () => {
    const scrollTo = setup(20000)
    renderRevision()
    fireEvent.click(screen.getByLabelText('Sans les mises en situation'))
    expect(scrollTo).toHaveBeenCalledWith(0, 300)
    scrollTo.mockRestore()
  })

  it('déjà en haut : la page ne bouge pas', () => {
    const scrollTo = setup(0)
    renderRevision()
    fireEvent.click(pill(theme0))
    expect(scrollTo).not.toHaveBeenCalled()
    scrollTo.mockRestore()
  })

  it('jamais au montage ni à la restauration', () => {
    localStorageMock.setItem(
      'revision-view:pluriannuelle',
      JSON.stringify({ filter: { kind: 'theme', theme: theme0 }, excludeSituational: true, scrollY: 900 }),
    )
    const scrollTo = setup(20000)
    vi.useFakeTimers()
    renderRevision()
    vi.advanceTimersByTime(100)
    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(scrollTo).toHaveBeenCalledWith(0, 900)
    vi.useRealTimers()
    scrollTo.mockRestore()
  })
})

describe("Revision — examen d'un autre titre que le titre choisi", () => {
  const residentOnly = allQuestions.filter((q) => q.lists.includes('resident') && !q.lists.includes('pluriannuelle'))
  const residentQuestions = allQuestions.filter((q) => q.lists.includes('resident'))
  const ids = [5, residentOnly[0].id, residentOnly[1].id]

  it("affiche toutes les questions de l'examen, sous le titre de l'examen", () => {
    localStorageMock.setItem('target-title', 'pluriannuelle')
    renderRevision({ reviewIds: ids, title: 'resident' })
    expect(pill('Cet examen (3)')).toHaveAttribute('aria-pressed', 'true')
    expect(shownCards()).toHaveLength(3)
    expect(screen.getByText(/Carte de résident ·/)).toBeInTheDocument()
    // The chosen title is untouched
    expect(localStorageMock.getItem('target-title')).toBe('pluriannuelle')
  })

  it("garde les autres filtres sur le titre de l'examen et sa mémoire", () => {
    localStorageMock.setItem('target-title', 'pluriannuelle')
    renderRevision({ reviewIds: ids, title: 'resident' })
    fireEvent.click(pill('Tous les thèmes'))
    expect(shownCards()).toHaveLength(residentQuestions.length)
    expect(JSON.parse(localStorageMock.getItem('revision-view:resident')!).filter).toEqual({ kind: 'all' })
    expect(localStorageMock.getItem('revision-view:pluriannuelle')).toBeNull()
  })

  it('même titre : inchangé', () => {
    localStorageMock.setItem('target-title', 'resident')
    renderRevision({ reviewIds: ids, title: 'resident' })
    expect(shownCards()).toHaveLength(3)
  })

  it('état sans titre : questions du titre choisi seulement', () => {
    localStorageMock.setItem('target-title', 'pluriannuelle')
    renderRevision({ reviewIds: ids })
    expect(pill('Cet examen (1)')).toBeInTheDocument()
    expect(shownCards()).toHaveLength(1)
  })

  it('titre inconnu dans l\'état : ignoré', () => {
    localStorageMock.setItem('target-title', 'pluriannuelle')
    renderRevision({ reviewIds: ids, title: 'bidon' })
    expect(pill('Cet examen (1)')).toBeInTheDocument()
  })
})

describe('Revision — masquer les réponses', () => {
  const KEY = 'revision-view:pluriannuelle'
  const stored = () => JSON.parse(localStorageMock.getItem(KEY) ?? 'null')
  const hideBox = () => screen.getByLabelText('Masquer les réponses')
  const revealButtons = () => screen.queryAllByRole('button', { name: /^Afficher la réponse/ })
  const firstQuestion = () => within(screen.getAllByRole('listitem')[0])

  it('la case existe, décochée par défaut : toutes les réponses sont affichées', () => {
    renderRevision()
    expect(hideBox()).not.toBeChecked()
    expect(revealButtons()).toHaveLength(0)
    expect(shownCards()).toHaveLength(questions.length)
  })

  it('cochée : seul l’énoncé et « Afficher la réponse » restent, sans bonne réponse ni explication dans la page', () => {
    renderRevision()
    fireEvent.click(hideBox())
    expect(shownCards()).toHaveLength(0)
    expect(revealButtons()).toHaveLength(questions.length)
    expect(screen.queryByText(questions[0].explanation)).not.toBeInTheDocument()
    expect(screen.queryByText(questions[0].answers[0])).not.toBeInTheDocument()
    expect(screen.getByText(questions[0].question)).toBeInTheDocument()
    expect(screen.getByText(`${questions.length} questions affichées`)).toBeInTheDocument()
  })

  it('le bouton a un nom clair, qui reprend la question', () => {
    renderRevision()
    fireEvent.click(hideBox())
    expect(revealButtons()[0]).toHaveAccessibleName(`Afficher la réponse à la question : ${questions[0].question}`)
  })

  it('révèle la réponse, l’explication et la source de cette carte seulement', () => {
    renderRevision()
    fireEvent.click(hideBox())
    fireEvent.click(revealButtons()[0])
    expect(shownCards()).toHaveLength(1)
    expect(firstQuestion().getByText('Bonne réponse')).toBeInTheDocument()
    expect(firstQuestion().getByText(questions[0].answers[0])).toBeInTheDocument()
    expect(firstQuestion().getByText(questions[0].explanation)).toBeInTheDocument()
    expect(revealButtons()).toHaveLength(questions.length - 1)
  })

  it('met le focus sur le bloc révélé (le bouton a disparu)', () => {
    renderRevision()
    fireEvent.click(hideBox())
    fireEvent.click(revealButtons()[0])
    expect(firstQuestion().getByRole('group', { name: questions[0].question })).toHaveFocus()
  })

  it('une carte révélée le reste quand on change de filtre', () => {
    renderRevision()
    fireEvent.click(hideBox())
    fireEvent.click(revealButtons()[0])
    fireEvent.click(pill(questions[0].theme))
    fireEvent.click(pill('Tous les thèmes'))
    expect(shownCards()).toHaveLength(1)
  })

  it('décocher réaffiche tout ; recocher masque tout de nouveau', () => {
    renderRevision()
    fireEvent.click(hideBox())
    fireEvent.click(revealButtons()[0])
    fireEvent.click(hideBox())
    expect(shownCards()).toHaveLength(questions.length)
    expect(revealButtons()).toHaveLength(0)
    fireEvent.click(hideBox())
    expect(shownCards()).toHaveLength(0)
  })

  it('le réglage est gardé avec la mémoire de la révision, pas les cartes révélées', () => {
    const first = render(
      <MemoryRouter initialEntries={['/revision']}>
        <Revision />
      </MemoryRouter>,
    )
    fireEvent.click(hideBox())
    fireEvent.click(revealButtons()[0])
    expect(stored()).toMatchObject({ hideAnswers: true })
    expect(JSON.stringify(stored())).not.toContain(String(questions[0].id) + ',')
    first.unmount()
    renderRevision()
    expect(hideBox()).toBeChecked()
    expect(revealButtons()).toHaveLength(questions.length)
  })

  it('une valeur gardée sans le champ (version précédente) compte pour décoché, le reste est inchangé', () => {
    localStorageMock.setItem(KEY, JSON.stringify({ filter: { kind: 'theme', theme: themes[0] }, excludeSituational: true, scrollY: 0 }))
    renderRevision()
    expect(hideBox()).not.toBeChecked()
    expect(pill(themes[0])).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Sans les mises en situation')).toBeChecked()
    expect(revealButtons()).toHaveLength(0)
  })

  it('une valeur illisible pour le champ compte pour décoché', () => {
    localStorageMock.setItem(KEY, JSON.stringify({ filter: { kind: 'all' }, excludeSituational: false, hideAnswers: 'oui', scrollY: 0 }))
    renderRevision()
    expect(hideBox()).not.toBeChecked()
  })

  it('l’arrivée par « Réviser ces n questions » applique le réglage gardé du titre', () => {
    localStorageMock.setItem(KEY, JSON.stringify({ filter: { kind: 'theme', theme: themes[0] }, excludeSituational: false, hideAnswers: true, scrollY: 900 }))
    renderRevision({ reviewIds: [5, 250] })
    expect(hideBox()).toBeChecked()
    expect(revealButtons()).toHaveLength(2)
    expect(stored().filter).toEqual({ kind: 'theme', theme: themes[0] })
  })

  it('depuis un examen, le réglage change dans la mémoire sans écraser le filtre gardé ni la position', () => {
    localStorageMock.setItem(KEY, JSON.stringify({ filter: { kind: 'theme', theme: themes[0] }, excludeSituational: true, scrollY: 900 }))
    renderRevision({ reviewIds: [5] })
    fireEvent.click(hideBox())
    expect(stored()).toEqual({ filter: { kind: 'theme', theme: themes[0] }, excludeSituational: true, hideAnswers: true, scrollY: 900 })
  })

  it('compte les questions masquées comme affichées (le filtre « sans mises en situation » reste actif)', () => {
    renderRevision()
    fireEvent.click(screen.getByLabelText('Sans les mises en situation'))
    fireEvent.click(hideBox())
    expect(revealButtons()).toHaveLength(official.length)
  })
})

describe('Revision — masquer les réponses : position et mémoire', () => {
  const KEY = 'revision-view:pluriannuelle'
  const stored = () => JSON.parse(localStorageMock.getItem(KEY) ?? 'null')
  const target = questions[30]

  afterEach(() => {
    window.history.pushState({}, '', '/')
    vi.restoreAllMocks()
    vi.useRealTimers()
    // @ts-expect-error restore the jsdom default (own property removed)
    delete window.scrollY
  })

  // Card `target` sits 700 px below the top of the window; every other element answers 0 (jsdom has no layout)
  function mockLayout(scrollY = 0) {
    Object.defineProperty(window, 'scrollY', { configurable: true, value: scrollY })
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const id = (this as HTMLElement).dataset?.questionId
      const top = id === String(target.id) ? 700 : 0
      return { top, bottom: top + 100, height: 100, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => ({}) } as DOMRect
    })
    return vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  }

  it('retrouve la même carte quand elle est encore dans la liste, pas la position de défilement', () => {
    localStorageMock.setItem(
      KEY,
      JSON.stringify({ filter: { kind: 'all' }, excludeSituational: false, hideAnswers: true, scrollY: 30000, anchorId: target.id, anchorOffset: 20 }),
    )
    const scrollTo = mockLayout(100)
    vi.useFakeTimers()
    renderRevision()
    vi.advanceTimersByTime(100)
    // top of the card (700) + page position (100) - what covers the page (0) - remembered distance (20)
    expect(scrollTo).toHaveBeenCalledWith(0, 780)
  })

  it('repère absent de la liste affichée : retour à la position de défilement', () => {
    localStorageMock.setItem(
      KEY,
      JSON.stringify({ filter: { kind: 'all' }, excludeSituational: false, scrollY: 1234, anchorId: 999999, anchorOffset: 20 }),
    )
    const scrollTo = mockLayout()
    vi.useFakeTimers()
    renderRevision()
    vi.advanceTimersByTime(100)
    expect(scrollTo).toHaveBeenCalledWith(0, 1234)
  })

  it('un repère illisible est ignoré', () => {
    localStorageMock.setItem(
      KEY,
      JSON.stringify({ filter: { kind: 'all' }, excludeSituational: false, scrollY: 1234, anchorId: 'x', anchorOffset: 'y' }),
    )
    const scrollTo = mockLayout()
    vi.useFakeTimers()
    renderRevision()
    vi.advanceTimersByTime(100)
    expect(scrollTo).toHaveBeenCalledWith(0, 1234)
  })

  it('enregistre la première carte visible au défilement, avec les cartes révélées', async () => {
    mockLayout()
    // The page only remembers while the address is its own (the router of the test does not change it)
    window.history.pushState({}, '', '/revision')
    vi.useFakeTimers({ toFake: ['setTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'] })
    renderRevision()
    fireEvent.click(screen.getByLabelText('Masquer les réponses'))
    fireEvent.click(screen.getAllByRole('button', { name: /^Afficher la réponse/ })[0])
    vi.advanceTimersByTime(100)
    fireEvent.scroll(window)
    vi.advanceTimersByTime(50)
    // The first card ends below the top (bottom 100 > 0): it is the landmark
    expect(stored()).toMatchObject({ hideAnswers: true, anchorId: Number(screen.getAllByRole('listitem')[0].dataset.questionId), anchorOffset: 0 })
  })

  it('le repère est la première carte dont le haut est sous le haut de page, pas une carte haute à demi visible', () => {
    // First card: top above the page (-300) but its bottom is still visible; the second one starts at 40
    mockLayout()
    window.history.pushState({}, '', '/revision')
    vi.useFakeTimers({ toFake: ['setTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'] })
    renderRevision()
    const items = screen.getAllByRole('listitem')
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const i = items.indexOf(this as HTMLLIElement)
      const top = i < 0 ? 0 : (i - 1) * 340 + 40
      return { top, bottom: top + 300, height: 300, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => ({}) } as DOMRect
    })
    vi.advanceTimersByTime(100)
    fireEvent.scroll(window)
    vi.advanceTimersByTime(50)
    expect(stored()).toMatchObject({ anchorId: Number(items[1].dataset.questionId), anchorOffset: 40 })
  })

  it('depuis un examen, cocher la case relit la mémoire du moment (pas celle du montage)', () => {
    localStorageMock.setItem(KEY, JSON.stringify({ filter: { kind: 'theme', theme: themes[0] }, excludeSituational: false, scrollY: 1234 }))
    renderRevision({ reviewIds: [1, 2, 3, 4, 5] })
    // Another tab (or a choice made earlier) changed the memory after the mount
    localStorageMock.setItem(KEY, JSON.stringify({ filter: { kind: 'all' }, excludeSituational: true, scrollY: 3000 }))
    fireEvent.click(screen.getByLabelText('Masquer les réponses'))
    expect(stored()).toEqual({ filter: { kind: 'all' }, excludeSituational: true, hideAnswers: true, scrollY: 3000 })
  })

  it('cocher ou décocher la case depuis le bas ne remonte pas en haut des cartes', () => {
    const scrollTo = mockLayout(20000)
    renderRevision()
    fireEvent.click(screen.getByLabelText('Masquer les réponses'))
    fireEvent.click(screen.getByLabelText('Masquer les réponses'))
    expect(scrollTo).not.toHaveBeenCalled()
  })
})

describe('Revision — « Vos thèmes »', () => {
  const [theme0, theme1] = themes
  const of = (theme: string) => official.filter((q) => q.theme === theme)
  // An exam with every question of theme0 right and every question of theme1 wrong: 100 % and 0 %
  function seedThemes() {
    setHistory([
      ...of(theme0).map((q) => ({ questionId: q.id, correct: true })),
      ...of(theme1).map((q) => ({ questionId: q.id, correct: false })),
    ])
  }
  const card = () => screen.getByRole('region', { name: 'Vos thèmes' })
  const themeButton = (theme: string) => within(card()).getByRole('button', { name: `Réviser le thème ${shownTheme(theme)}` })

  it('est absente sans examen exploitable', () => {
    renderRevision()
    expect(screen.queryByRole('region', { name: 'Vos thèmes' })).toBeNull()
    cleanup()
    localStorage.setItem('quiz-history', JSON.stringify([{ id: 'a', date: '2026-11-01T10:00:00.000Z', score: 35, total: 40 }]))
    renderRevision()
    expect(screen.queryByRole('region', { name: 'Vos thèmes' })).toBeNull()
  })

  it('est absente pour un examen d\'un autre titre', () => {
    localStorage.setItem(
      'quiz-history',
      JSON.stringify([
        {
          id: 'r', date: '2026-11-01T10:00:00.000Z', score: 20, total: 40, title: 'resident',
          answers: [{ questionId: official[0].id, chosen: 'x', correct: true }],
        },
      ]),
    )
    renderRevision()
    expect(screen.queryByRole('region', { name: 'Vos thèmes' })).toBeNull()
  })

  it('apparaît en tête de la liste, avec les pourcentages du plus faible au plus fort', () => {
    seedThemes()
    renderRevision()
    const rows = within(card()).getAllByRole('listitem').map((li) => li.textContent?.replace(/\u00a0/g, ' '))
    expect(rows).toEqual([
      `Réviser le thème ${shownTheme(theme1)}0 %À travailler`,
      `Réviser le thème ${shownTheme(theme0)}100 %`,
    ])
    const firstCard = document.querySelector('li[data-question-id]')!
    expect(card().compareDocumentPosition(firstCard) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const checkbox = screen.getByLabelText('Masquer les réponses')
    expect(checkbox.compareDocumentPosition(card()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('ajoute un seul bouton de thème de plus aux pastilles, sans en changer l\'état', () => {
    seedThemes()
    renderRevision()
    expect(pill(theme1)).toHaveAttribute('aria-pressed', 'false')
    expect(within(card()).getAllByRole('button')).toHaveLength(2)
  })

  it('toucher un thème choisit ce filtre comme la pastille, et le mémorise', () => {
    seedThemes()
    renderRevision()
    fireEvent.click(themeButton(theme0))
    expect(pill(theme0)).toHaveAttribute('aria-pressed', 'true')
    expect(pill('Tous les thèmes')).toHaveAttribute('aria-pressed', 'false')
    expect(shownCards()).toHaveLength(of(theme0).length + questions.filter((q) => q.theme === theme0 && q.notion === 'mise-en-situation').length)
    expect(JSON.parse(localStorageMock.getItem('revision-view:pluriannuelle') ?? 'null')).toMatchObject({
      filter: { kind: 'theme', theme: theme0 },
    })
    // The card stays, and the same filter is found again on the next visit
    expect(screen.getByRole('region', { name: 'Vos thèmes' })).toBeInTheDocument()
    cleanup()
    renderRevision()
    expect(pill(theme0)).toHaveAttribute('aria-pressed', 'true')
  })

  it('toucher un thème depuis le bas de la liste remonte au haut des cartes', () => {
    seedThemes()
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 20000 })
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      () => ({ top: 300 - 20000, height: 0, bottom: 0, left: 0, right: 0, width: 0, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect,
    )
    try {
      renderRevision()
      fireEvent.click(themeButton(theme1))
      expect(scrollTo).toHaveBeenCalledWith(0, 300)
    } finally {
      vi.restoreAllMocks()
      // @ts-expect-error restore the jsdom default (own property removed)
      delete window.scrollY
    }
  })

  it('toucher un thème recentre sa pastille dans la bande qui défile sur le côté', () => {
    seedThemes()
    // jsdom has no layout: a band 1000 px wide in a 390 px window, the pressed pill 700 px from the left
    const prop = (name: 'scrollWidth' | 'clientWidth' | 'offsetLeft' | 'offsetWidth', value: number) =>
      vi.spyOn(HTMLElement.prototype, name, 'get').mockReturnValue(value)
    prop('scrollWidth', 1000)
    prop('clientWidth', 390)
    prop('offsetLeft', 700)
    prop('offsetWidth', 100)
    try {
      renderRevision()
      const band = document.querySelector<HTMLElement>('[data-sticky-band]')!
      band.scrollLeft = 0
      fireEvent.click(themeButton(theme1))
      expect(band.scrollLeft).toBe(700 - (390 - 100) / 2)
    } finally {
      vi.restoreAllMocks()
    }
  })
})
