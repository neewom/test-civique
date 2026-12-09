import { render, screen, fireEvent, cleanup, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import Home from './Home'
import { ThemeProvider } from '@/components/ThemeProvider'
import { resetQuestionPacksForTests, setQuestionPackLoaderForTests } from '@/lib/question-packs'

// localStorage mock (jsdom dans ce projet ne fournit pas une implémentation complète)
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
  // Titre déjà choisi : l'accueil s'affiche (le premier lancement est testé à part)
  localStorageMock.setItem('target-title', 'pluriannuelle')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function LocationProbe() {
  const location = useLocation()
  return (
    <p data-testid="location">
      {location.pathname}|{JSON.stringify(location.state)}
    </p>
  )
}

function renderHome(state?: unknown) {
  render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[{ pathname: '/', state }]}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  )
}

function seedHistory(entries: unknown[]) {
  localStorageMock.setItem('quiz-history', JSON.stringify(entries))
}

function exam(score: number, id?: string, date = '2026-11-20T10:00:00.000Z') {
  return { ...(id ? { id, answers: [] } : {}), date, score, total: 40 }
}


function progress(title?: string, index = 4) {
  const questions = Array.from({ length: 40 }, (_, i) => ({
    id: i + 1, theme: 'Test', question: `Question ${i + 1}`, answer: 'A', choices: ['A', 'B', 'C', 'D'], explanation: '',
  }))
  return { questions, index, answers: [], timeLeft: 1500, startedAt: '2026-11-23T10:00:00.000Z', ...(title ? { title } : {}) }
}

function step2() {
  return screen.getByRole('link', { name: /2 · Réussir 3 examens blancs/ })
}

describe('Accueil — contenu épuré', () => {
  it('ne garde que le titre, les 4 étapes et le pied de page', () => {
    renderHome()
    expect(screen.getByRole('heading', { level: 1, name: 'Votre chemin vers le jour J' })).toBeInTheDocument()
    const list = screen.getByRole('navigation', { name: 'Votre parcours' }).querySelector('ol')!
    const steps = [...list.children]
    expect(steps).toHaveLength(4)
    expect(steps[0]).toHaveTextContent('1 · Réviser les thèmes')
    expect(steps[1]).toHaveTextContent('2 · Réussir 3 examens blancs')
    expect(steps[2]).toHaveTextContent("3 · Trouver un centre d'examen")
    expect(steps[3]).toHaveTextContent('4 · Le jour J')
    // Nothing else than the 4 steps in the page, and the legal link in the footer
    const hrefs = (el: HTMLElement) => within(el).getAllByRole('link').map((l) => l.getAttribute('href'))
    expect(hrefs(screen.getByRole('main'))).toEqual(['/revision', '/examen-blanc', '/centres', '/examen-civique'])
    expect(hrefs(screen.getByRole('contentinfo'))).toEqual(['/contact', '/mentions-legales'])
  })

  it('n\'affiche plus ce qui a été déplacé', () => {
    seedHistory([exam(36, 'a'), exam(36, 'b'), exam(36, 'c')])
    localStorageMock.setItem('exam-in-progress', JSON.stringify(progress()))
    renderHome()
    expect(screen.queryByText(/Titre visé/)).toBeNull()
    expect(screen.queryByRole('link', { name: /Tout savoir sur ce titre/ })).toBeNull()
    expect(screen.queryByRole('region', { name: 'Examen en cours' })).toBeNull()
    expect(screen.queryByRole('link', { name: /Reprendre l'examen en cours/ })).toBeNull()
    expect(screen.queryByText(/Supprimer l'examen en cours/)).toBeNull()
    expect(screen.queryByText(/Continuer où j'en étais/)).toBeNull()
    expect(screen.queryByText('Derniers examens')).toBeNull()
    expect(screen.queryByText('Vos thèmes')).toBeNull()
    expect(screen.queryByText(/à votre portée/)).toBeNull()
    expect(screen.queryByText(/reste sur cet appareil/)).toBeNull()
    expect(screen.queryByText(/formation-civique\.interieur\.gouv\.fr/)).toBeNull()
    expect(screen.queryByRole('link', { name: /Comment se passe l'examen \?/ })).toBeNull()
  })

  it('annonce que l\'appli est gratuite et le restera, sur deux lignes, dans le pied de page', () => {
    renderHome()
    const notice = screen.getByTestId('launch-notice')
    expect(notice).toHaveTextContent(
      'Futur Citoyen est gratuit, et le restera. Examens blancs, révision et corrections : tout est ouvert, sans compte et sans publicité.',
    )
    expect(notice.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(notice.querySelector('strong')).toHaveTextContent('Futur Citoyen est gratuit, et le restera.')
    expect(screen.getByRole('contentinfo')).toContainElement(notice)
    const mentions = screen.getByRole('link', { name: 'Mentions légales' })
    expect(notice.compareDocumentPosition(mentions) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Site indépendant, non officiel')
  })

  it('mène à la page Nous contacter depuis le pied de page, avant les mentions légales', () => {
    renderHome()
    const contact = screen.getByRole('link', { name: 'Contact' })
    expect(screen.getByRole('contentinfo')).toContainElement(contact)
    const mentions = screen.getByRole('link', { name: 'Mentions légales' })
    expect(contact.compareDocumentPosition(mentions) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    fireEvent.click(contact)
    expect(screen.getByTestId('location')).toHaveTextContent('/contact|')
  })

  it('mène aux mentions légales depuis le pied de page', () => {
    renderHome()
    fireEvent.click(screen.getByRole('link', { name: 'Mentions légales' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/mentions-legales|')
  })

  it('affiche le logo « Futur Citoyen » et le bouton « Réglages » dans l\'en-tête', () => {
    renderHome()
    const banner = screen.getByRole('banner')
    expect(banner).toHaveTextContent('Futur Citoyen')
    expect(banner).toContainElement(screen.getByRole('button', { name: 'Réglages' }))
    expect(screen.queryByRole('button', { name: 'Affichage' })).toBeNull()
  })

  it('a un conteneur principal et le titre d\'onglet de l\'accueil', () => {
    renderHome()
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(document.title).toBe('Examen civique : entraînement gratuit · Futur Citoyen')
  })

  it('les étapes 1, 3 et 4 mènent à la révision, aux centres et à « L\'examen civique »', () => {
    renderHome()
    expect(screen.getByRole('link', { name: /Réviser les thèmes/ })).toHaveAttribute('href', '/revision')
    expect(screen.getByRole('link', { name: /Trouver un centre/ })).toHaveAttribute('href', '/centres')
    const four = screen.getByRole('link', { name: /4 · Le jour J/ })
    expect(four).toHaveAttribute('href', '/examen-civique')
    expect(four).toHaveTextContent("Comment se passe l'examen")
    expect(four.className).toContain('bg-goal')
  })
})

describe('Accueil — étape 2', () => {
  it('mène à la page « Examen blanc » sans examen en cours', () => {
    renderHome()
    expect(step2()).toHaveAttribute('href', '/examen-blanc')
    fireEvent.click(step2())
    expect(screen.getByTestId('location')).toHaveTextContent('/examen-blanc|')
    expect(screen.queryByText(/En cours :/)).toBeNull()
  })

  it('mène toujours à « Examen blanc », même avec un examen en cours, et le laisse intact', () => {
    const stored = JSON.stringify(progress())
    localStorageMock.setItem('exam-in-progress', stored)
    renderHome()
    expect(step2()).toHaveAttribute('href', '/examen-blanc')
    fireEvent.click(step2())
    expect(screen.getByTestId('location')).toHaveTextContent('/examen-blanc|')
    expect(localStorageMock.getItem('exam-in-progress')).toBe(stored)
  })

  it('affiche « En cours : question n sur 40 » sous l\'étape, à la question qui sera reprise', () => {
    localStorageMock.setItem('exam-in-progress', JSON.stringify(progress(undefined, 4)))
    renderHome()
    expect(step2()).toHaveTextContent('En cours : question 5 sur 40')
  })

  it('ne dépasse pas la dernière question quand toutes les réponses sont données', () => {
    const done = progress(undefined, 39)
    localStorageMock.setItem(
      'exam-in-progress',
      JSON.stringify({ ...done, answers: done.questions.map((q) => ({ questionId: q.id, chosen: 'A', correct: true })) }),
    )
    renderHome()
    expect(step2()).toHaveTextContent('En cours : question 40 sur 40')
  })

  it('ignore une sauvegarde corrompue sans planter', () => {
    localStorageMock.setItem('exam-in-progress', '{pas du json')
    renderHome()
    expect(step2()).not.toHaveTextContent('En cours')
  })

  it('ne parle que de l\'examen en cours du titre choisi, sans effacer les autres', () => {
    const stored = JSON.stringify(progress('resident'))
    localStorageMock.setItem('exam-in-progress', stored)
    renderHome()
    expect(step2()).not.toHaveTextContent('En cours')
    expect(localStorageMock.getItem('exam-in-progress')).toBe(stored)
  })

  it('compte l\'examen en cours enregistré sans titre comme celui de la pluriannuelle', () => {
    localStorageMock.setItem('exam-in-progress', JSON.stringify(progress()))
    renderHome()
    expect(step2()).toHaveTextContent('En cours : question 5 sur 40')
  })

  it.each([
    ['resident', 'exam-in-progress-resident'],
    ['naturalisation', 'exam-in-progress-naturalisation'],
  ])('%s : la sous-ligne vient de son propre examen en cours', (title, key) => {
    localStorageMock.setItem('target-title', title)
    localStorageMock.setItem('exam-in-progress', JSON.stringify(progress(undefined, 1)))
    renderHome()
    expect(step2()).not.toHaveTextContent('En cours')
    cleanup()
    localStorageMock.setItem(key, JSON.stringify(progress(title, 7)))
    renderHome()
    expect(step2()).toHaveTextContent('En cours : question 8 sur 40')
    expect(step2()).toHaveAttribute('href', '/examen-blanc')
  })
})

describe('Accueil — compteur « n sur 3 »', () => {
  it('affiche 0 sur 3 sans historique', () => {
    renderHome()
    expect(step2()).toHaveTextContent("2 · Réussir 3 examens blancs d'affilée, 0 sur 3")
  })

  it('compte les réussites d\'affilée depuis l\'examen le plus récent', () => {
    seedHistory([exam(36, 'a'), exam(20, 'b'), exam(32, 'c'), exam(35, 'd')])
    renderHome()
    expect(step2()).toHaveTextContent('2 sur 3')
  })

  it('un échec récent remet le compteur à 0', () => {
    seedHistory([exam(36, 'a'), exam(36, 'b'), exam(31, 'c')])
    renderHome()
    expect(step2()).toHaveTextContent('0 sur 3')
  })

  it('reste plafonné à 3', () => {
    seedHistory([exam(36, 'a'), exam(36, 'b'), exam(36, 'c'), exam(36, 'd'), exam(40, 'e')])
    renderHome()
    expect(step2()).toHaveTextContent('3 sur 3')
  })

  it('compte les anciens examens sans détail', () => {
    seedHistory([exam(33), exam(34)])
    renderHome()
    expect(step2()).toHaveTextContent('2 sur 3')
  })

  it('ne compte que les examens du titre choisi (sans titre = pluriannuelle)', () => {
    seedHistory([
      exam(36, 'a'),
      { ...exam(36, 'b'), title: 'pluriannuelle' },
      // Échec d'un autre titre : ne remet pas le compteur à 0
      { ...exam(10, 'c'), title: 'resident' },
    ])
    renderHome()
    expect(step2()).toHaveTextContent('2 sur 3')
    cleanup()
    localStorageMock.setItem('target-title', 'resident')
    renderHome()
    expect(step2()).toHaveTextContent('0 sur 3')
  })

  it('tient avec un historique illisible', () => {
    localStorageMock.setItem('quiz-history', 'pas du json')
    renderHome()
    expect(step2()).toHaveTextContent('0 sur 3')
    cleanup()
    localStorageMock.setItem('quiz-history', '{"a":1}')
    renderHome()
    expect(step2()).toHaveTextContent('0 sur 3')
  })
})

describe('Accueil — étape 4 « Le jour J »', () => {
  const passed = (id: string) => exam(36, id)

  it('garde la flèche sans les 3 réussites', () => {
    seedHistory([passed('a'), passed('b')])
    renderHome()
    const link = screen.getByRole('link', { name: /4 · Le jour J/ })
    expect(link.querySelector('svg.lucide-check')).toBeNull()
    expect(link.querySelector('svg.lucide-arrow-right')).not.toBeNull()
    expect(link).not.toHaveAccessibleName(/objectif atteint/)
  })

  it('à 3 réussites d\'affilée : la coche prend la place de la flèche, avec un nom accessible, sans phrase en plus', () => {
    seedHistory([passed('a'), passed('b'), passed('c')])
    renderHome()
    const link = screen.getByRole('link', { name: /4 · Le jour J/ })
    expect(link).toHaveAttribute('href', '/examen-civique')
    expect(link.querySelector('svg.lucide-check')).not.toBeNull()
    expect(link.querySelector('svg.lucide-arrow-right')).toBeNull()
    expect(link).toHaveAccessibleName(/objectif atteint/)
    expect(screen.queryByText(/à votre portée/)).toBeNull()
  })

  it('une coche seulement pour le titre choisi', () => {
    localStorageMock.setItem('target-title', 'resident')
    seedHistory([
      { ...passed('a'), title: 'pluriannuelle' },
      { ...passed('b'), title: 'pluriannuelle' },
      { ...passed('c'), title: 'pluriannuelle' },
    ])
    renderHome()
    expect(screen.getByRole('link', { name: /4 · Le jour J/ }).querySelector('svg.lucide-check')).toBeNull()
  })
})

describe('Accueil — premier lancement', () => {
  it('sans titre choisi ni examen, renvoie vers l\'écran du titre', () => {
    localStorageMock.removeItem('target-title')
    renderHome()
    expect(screen.getByTestId('location')).toHaveTextContent('/titre|null')
  })

  it('un titre illisible compte comme pas de choix', () => {
    localStorageMock.setItem('target-title', 'inconnu')
    renderHome()
    expect(screen.getByTestId('location')).toHaveTextContent('/titre')
  })

  it('avec un historique mais sans titre choisi, garde l\'accueil, sans rien écrire', () => {
    localStorageMock.removeItem('target-title')
    seedHistory([exam(30, 'a')])
    renderHome()
    expect(step2()).toBeInTheDocument()
    expect(localStorageMock.getItem('target-title')).toBeNull()
  })

  it.each(['exam-in-progress', 'exam-in-progress-resident', 'exam-in-progress-naturalisation'])(
    'un examen en cours (%s) sans titre choisi garde l\'accueil',
    (key) => {
      localStorageMock.removeItem('target-title')
      localStorageMock.setItem(key, JSON.stringify(progress()))
      renderHome()
      expect(step2()).toBeInTheDocument()
    },
  )
})

describe('Accueil — préchargement au repos', () => {
  beforeEach(() => resetQuestionPacksForTests())
  afterEach(() => resetQuestionPacksForTests())

  it('charge le paquet du titre choisi une fois le navigateur au repos, pas tout de suite', async () => {
    const loader = vi.fn(async () => ({ default: [] as never }))
    setQuestionPackLoaderForTests('resident', loader)
    localStorageMock.setItem('target-title', 'resident')
    renderHome()
    expect(loader).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(loader).toHaveBeenCalledTimes(1), { timeout: 4000 })
  })

  it('ne charge rien à la première visite', async () => {
    const loader = vi.fn(async () => ({ default: [] as never }))
    setQuestionPackLoaderForTests('pluriannuelle', loader)
    localStorageMock.removeItem('target-title')
    renderHome()
    await new Promise((r) => setTimeout(r, 2500))
    expect(loader).not.toHaveBeenCalled()
  })
})
