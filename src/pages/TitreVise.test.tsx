import { render, screen, fireEvent, within, act } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import TitreVise from './TitreVise'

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
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const EXISTING_USER_HISTORY = JSON.stringify([{ date: '2026-11-20T10:00:00.000Z', score: 30, total: 40 }])

// Opened from the home page by someone who already has exams: the change-of-title page
function renderChangeOfTitle() {
  localStorageMock.setItem('quiz-history', EXISTING_USER_HISTORY)
  renderTitre('none')
}

// First visit: the welcome (no state), or the title choice (the history entry « Commencer » creates)
function renderTitre(step: 'welcome' | 'choice' | 'none' = 'choice') {
  render(
    <MemoryRouter initialEntries={[step === 'choice' ? { pathname: '/titre', state: { step: 'choice' } } : '/titre']}>
      <Routes>
        <Route path="/titre" element={<TitreVise />} />
        <Route path="/" element={<p>Accueil</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Changer de titre (« Quel titre préparez-vous ? »)', () => {
  it('a son titre de page et d\'onglet', () => {
    renderChangeOfTitle()
    expect(screen.getByRole('heading', { level: 1, name: 'Quel titre préparez-vous ?' })).toBeInTheDocument()
    expect(document.title).toBe('Quel titre préparez-vous ? · Futur Citoyen')
  })

  it('propose la carte pluriannuelle, choisie par défaut', () => {
    renderChangeOfTitle()
    const option = screen.getByRole('button', { name: /Carte de séjour pluriannuelle/ })
    expect(option).toHaveAttribute('aria-pressed', 'true')
    expect(option).toBeEnabled()
  })

  it('propose la carte de résident, sélectionnable, avec son nombre de questions officielles', () => {
    renderChangeOfTitle()
    const option = screen.getByRole('button', { name: /Carte de résident/ })
    expect(option).toBeEnabled()
    expect(option).toHaveAttribute('aria-pressed', 'false')
    expect(option).toHaveTextContent('209 questions officielles')
    expect(screen.getByRole('button', { name: /Carte de séjour pluriannuelle/ })).toHaveTextContent('191 questions officielles')
  })

  it('propose la naturalisation comme les deux cartes, sans « Bientôt »', () => {
    renderChangeOfTitle()
    const option = screen.getByRole('button', { name: /Naturalisation/ })
    expect(option).toBeEnabled()
    expect(option).toHaveAttribute('aria-pressed', 'false')
    expect(option).toHaveTextContent('258 questions officielles')
    expect(screen.queryByText(/bientôt/i)).not.toBeInTheDocument()
    fireEvent.click(option)
    expect(option).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(localStorageMock.getItem('target-title')).toBe('naturalisation')
  })

  it('le groupe d\'options est nommé « Titre visé »', () => {
    renderChangeOfTitle()
    expect(screen.getByRole('group', { name: 'Titre visé' })).toBeInTheDocument()
  })

  it('choisir la carte de résident déplace la sélection, et « Continuer » l\'enregistre', () => {
    renderChangeOfTitle()
    fireEvent.click(screen.getByRole('button', { name: /Carte de résident/ }))
    expect(screen.getByRole('button', { name: /Carte de résident/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /Carte de séjour pluriannuelle/ })).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(localStorageMock.getItem('target-title')).toBe('resident')
    expect(screen.getByText('Accueil')).toBeInTheDocument()
  })

  it.each([
    ['resident', /Carte de résident/],
    ['pluriannuelle', /Carte de séjour pluriannuelle/],
  ])('s\'ouvre sur le titre déjà choisi (%s)', (stored, name) => {
    localStorageMock.setItem('target-title', stored)
    renderChangeOfTitle()
    expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true')
  })

  it('un choix illisible ouvre l\'écran sur la pluriannuelle', () => {
    localStorageMock.setItem('target-title', 'inconnu')
    renderChangeOfTitle()
    expect(screen.getByRole('button', { name: /Carte de séjour pluriannuelle/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('« Continuer » enregistre le choix et mène à l\'accueil', () => {
    renderChangeOfTitle()
    fireEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(localStorageMock.getItem('target-title')).toBe('pluriannuelle')
    expect(screen.getByText('Accueil')).toBeInTheDocument()
  })

  it('ouvert depuis la pastille de l\'accueil, propose « Retour » même sans titre enregistré', () => {
    // Utilisateur existant (historique, pas de target-title)
    renderChangeOfTitle()
    expect(screen.getByRole('link', { name: 'Retour' })).toHaveAttribute('href', '/')
  })

  it('ouvert depuis l\'accueil, « Continuer » ajoute une entrée d\'historique (le retour arrière ramène au titre)', () => {
    localStorageMock.setItem('quiz-history', EXISTING_USER_HISTORY)
    function Accueil() {
      const navigate = useNavigate()
      return <button onClick={() => navigate(-1)}>Précédent</button>
    }
    render(
      <MemoryRouter initialEntries={['/', '/titre']} initialIndex={1}>
        <Routes>
          <Route path="/titre" element={<TitreVise />} />
          <Route path="/" element={<Accueil />} />
        </Routes>
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    fireEvent.click(screen.getByRole('button', { name: 'Précédent' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Quel titre préparez-vous ?' })).toBeInTheDocument()
  })
})

describe('Page de première visite', () => {
  it('l\'écran de bienvenue : titre, accroche, chiffres de l\'examen, « Commencer », sans message de lancement', () => {
    renderTitre('welcome')
    expect(screen.getByRole('heading', { level: 1, name: 'Bienvenue sur Futur Citoyen' })).toBeInTheDocument()
    expect(document.title).toBe("Préparez l'examen civique · Futur Citoyen")
    expect(screen.getByText("Préparez l'examen civique, gratuitement.")).toBeInTheDocument()
    expect(screen.getByText(/40 questions\s·\s45 minutes/)).toHaveTextContent('réponses expliquées')
    expect(screen.getByText('Site indépendant, non officiel')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Commencer' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Titre visé' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Retour' })).toBeNull()
    expect(screen.queryByTestId('launch-notice')).toBeNull()
    expect(document.activeElement === document.body).toBe(true)
  })

  it('le changement de titre n\'a ni bienvenue ni message de lancement', () => {
    renderChangeOfTitle()
    expect(screen.queryByTestId('launch-notice')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Commencer' })).toBeNull()
  })

  it('« Commencer » mène au choix du titre : « Retour », titre, focus sur le titre, sans « En savoir plus »', () => {
    renderTitre('welcome')
    fireEvent.click(screen.getByRole('button', { name: 'Commencer' }))
    const h1 = screen.getByRole('heading', { level: 1, name: 'Quel titre préparez-vous ?' })
    expect(h1).toHaveFocus()
    expect(document.title).toBe('Quel titre préparez-vous ? · Futur Citoyen')
    expect(screen.getByRole('button', { name: 'Retour' })).toBeInTheDocument()
    expect(screen.getByText('Vous pourrez changer plus tard.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /En savoir plus/ })).toBeNull()
    expect(screen.queryByTestId('launch-notice')).toBeNull()
  })

  it('« Retour » ramène à la bienvenue, focus sur « Commencer »', () => {
    renderTitre('welcome')
    fireEvent.click(screen.getByRole('button', { name: 'Commencer' }))
    fireEvent.click(screen.getByRole('button', { name: 'Retour' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Bienvenue sur Futur Citoyen' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Commencer' })).toHaveFocus()
  })

  it('le retour arrière du navigateur ramène du choix à la bienvenue sans quitter la page', () => {
    function Rewind() {
      const navigate = useNavigate()
      return <button onClick={() => navigate(-1)}>Précédent</button>
    }
    render(
      <MemoryRouter initialEntries={['/avant', '/titre']} initialIndex={1}>
        <Routes>
          <Route path="/avant" element={<p>Avant</p>} />
          <Route path="/titre" element={<><TitreVise /><Rewind /></>} />
        </Routes>
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Commencer' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Quel titre préparez-vous ?' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Précédent' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Bienvenue sur Futur Citoyen' })).toBeInTheDocument()
    expect(screen.queryByText('Avant')).toBeNull()
  })

  it('« Commencer » pressé deux fois de suite n\'empile qu\'une entrée : un seul retour ramène à la bienvenue', () => {
    function Rewind() {
      const navigate = useNavigate()
      return <button onClick={() => navigate(-1)}>Précédent</button>
    }
    render(
      <MemoryRouter initialEntries={['/titre']}>
        <Routes>
          <Route path="/titre" element={<><TitreVise /><Rewind /></>} />
        </Routes>
      </MemoryRouter>,
    )
    const start = screen.getByRole('button', { name: 'Commencer' })
    act(() => {
      start.click()
      start.click()
    })
    expect(screen.getByRole('heading', { level: 1, name: 'Quel titre préparez-vous ?' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Précédent' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Bienvenue sur Futur Citoyen' })).toBeInTheDocument()
  })

  it('retour arrière depuis l\'accueil après « Continuer » : jamais le changement de titre', () => {
    function Accueil() {
      const navigate = useNavigate()
      return <><p>Accueil</p><button onClick={() => navigate(-1)}>Précédent</button></>
    }
    render(
      <MemoryRouter initialEntries={['/avant', '/titre']} initialIndex={1}>
        <Routes>
          <Route path="/avant" element={<p>Avant</p>} />
          <Route path="/titre" element={<TitreVise />} />
          <Route path="/" element={<Accueil />} />
        </Routes>
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Commencer' }))
    fireEvent.click(screen.getByRole('button', { name: /Carte de résident/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(screen.getByText('Accueil')).toBeInTheDocument()
    // Back from the home page: the welcome entry, now redirected to the home page
    fireEvent.click(screen.getByRole('button', { name: 'Précédent' }))
    expect(screen.getByText('Accueil')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: 'Quel titre préparez-vous ?' })).toBeNull()
    // And once more: out of the first visit altogether
    fireEvent.click(screen.getByRole('button', { name: 'Précédent' }))
    expect(screen.getByText('Avant')).toBeInTheDocument()
  })

  it('le changement de titre sans étape reste le changement de titre', () => {
    renderChangeOfTitle()
    expect(screen.getByRole('heading', { level: 1, name: 'Quel titre préparez-vous ?' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Retour' })).toBeInTheDocument()
  })

  it('un titre choisi puis « Retour » et « Commencer » : le choix est gardé', () => {
    renderTitre('welcome')
    fireEvent.click(screen.getByRole('button', { name: 'Commencer' }))
    fireEvent.click(screen.getByRole('button', { name: /Carte de résident/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Retour' }))
    fireEvent.click(screen.getByRole('button', { name: 'Commencer' }))
    expect(screen.getByRole('button', { name: /Carte de résident/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('choisir un titre garde l\'écran du choix (un rechargement reste sur le choix)', () => {
    renderTitre('choice')
    fireEvent.click(screen.getByRole('button', { name: /Carte de résident/ }))
    expect(screen.getByRole('heading', { level: 1, name: 'Quel titre préparez-vous ?' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Commencer' })).toBeNull()
  })

  it('le choix du titre : titre, mention, sans « Retour » de lien', () => {
    renderTitre()
    expect(screen.getByRole('heading', { level: 1, name: 'Quel titre préparez-vous ?' })).toBeInTheDocument()
    expect(screen.getByText('Vous pourrez changer plus tard.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Retour' })).toBeNull()
  })

  it.each(['welcome', 'choice'] as const)('l\'en-tête (%s) ne montre pas le nom du site, seul « Affichage » reste', (step) => {
    renderTitre(step)
    const header = document.querySelector('[data-app-header]') as HTMLElement
    expect(within(header).queryByRole('link')).toBeNull()
    expect(within(header).getByRole('button', { name: 'Affichage' })).toBeInTheDocument()
  })

  it('propose les trois titres, la naturalisation comprise, sans « Bientôt »', () => {
    renderTitre()
    expect(screen.getByRole('button', { name: /Carte de séjour pluriannuelle/ })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: /Carte de résident/ })).toHaveTextContent('209 questions officielles')
    const nat = screen.getByRole('button', { name: /Naturalisation/ })
    expect(nat).toBeEnabled()
    expect(nat).toHaveTextContent('258 questions officielles')
    expect(screen.queryByText(/bientôt/i)).not.toBeInTheDocument()
    fireEvent.click(nat)
    expect(nat).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(localStorageMock.getItem('target-title')).toBe('naturalisation')
  })

  it('« Continuer » enregistre le choix et remplace le choix du titre par l\'accueil', () => {
    function Accueil() {
      const navigate = useNavigate()
      return <button onClick={() => navigate(-1)}>Précédent</button>
    }
    render(
      <MemoryRouter initialEntries={['/avant', '/titre']} initialIndex={1}>
        <Routes>
          <Route path="/avant" element={<p>Avant</p>} />
          <Route path="/titre" element={<TitreVise />} />
          <Route path="/" element={<Accueil />} />
        </Routes>
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Commencer' }))
    fireEvent.click(screen.getByRole('button', { name: /Carte de résident/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(localStorageMock.getItem('target-title')).toBe('resident')
    // The choice was replaced by the home page; the entry before it (the welcome) now sends to the home page
    fireEvent.click(screen.getByRole('button', { name: 'Précédent' }))
    expect(screen.queryByRole('heading', { level: 1, name: 'Quel titre préparez-vous ?' })).toBeNull()
  })

  it('un examen en cours sans titre enregistré compte comme un utilisateur existant : « Retour »', () => {
    localStorageMock.setItem('exam-in-progress', JSON.stringify({
      questions: Array.from({ length: 40 }, (_, i) => ({
        id: i + 1, theme: 'Test', question: `Question ${i + 1}`, answer: 'A', choices: ['A', 'B', 'C', 'D'], explanation: '',
      })),
      index: 2,
      answers: [],
      timeLeft: 900,
      startedAt: '2026-11-23T10:00:00.000Z',
    }))
    renderTitre('none')
    expect(screen.getByRole('link', { name: 'Retour' })).toBeInTheDocument()
  })
})

describe('Première visite : aucun titre présélectionné', () => {
  const titles = () => screen.getAllByRole('button', { name: /questions officielles/ })

  it('aucun titre n\'est coché au départ', () => {
    renderTitre()
    expect(titles()).toHaveLength(3)
    for (const b of titles()) expect(b).toHaveAttribute('aria-pressed', 'false')
  })

  it('« Continuer » sans choix : message annoncé, pas de navigation, rien d\'écrit, focus sur le premier titre', () => {
    renderTitre()
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
    const continuer = screen.getByRole('button', { name: 'Continuer' })
    expect(continuer).toBeEnabled()
    fireEvent.click(continuer)
    expect(screen.getByRole('alert')).toHaveTextContent("Choisissez d'abord le titre que vous préparez.")
    expect(screen.queryByText('Accueil')).toBeNull()
    expect(localStorageMock.getItem('target-title')).toBeNull()
    expect(titles()[0]).toHaveFocus()
  })

  it('le message disparaît dès qu\'un titre est choisi, puis « Continuer » enregistre', () => {
    renderTitre()
    fireEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    fireEvent.click(screen.getByRole('button', { name: /Carte de résident/ }))
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
    fireEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(localStorageMock.getItem('target-title')).toBe('resident')
    expect(screen.getByText('Accueil')).toBeInTheDocument()
  })

  it('le changement de titre ne montre ni message ni barre d\'erreur et garde le titre actuel coché', () => {
    localStorageMock.setItem('quiz-history', EXISTING_USER_HISTORY)
    localStorageMock.setItem('target-title', 'naturalisation')
    renderTitre('none')
    expect(screen.getByRole('button', { name: /Naturalisation/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('Première visite : cercle des titres non choisis', () => {
  it('a un contour d\'au moins 3:1 (muted-foreground à 70 % au moins, pas 40 %)', () => {
    renderTitre()
    const ring = within(screen.getByRole('button', { name: /Carte de résident/ })).getByText('', { selector: 'span[aria-hidden=true]' })
    expect(ring.className).toMatch(/border-muted-foreground\/(7|8|9)0|border-muted-foreground(?!\/)/)
    expect(ring.className).not.toContain('border-muted-foreground/40')
  })
})

describe('Sélection gardée pendant un aller-retour vers une fiche', () => {
  function Fiche() {
    const navigate = useNavigate()
    return (
      <>
        <p>Fiche</p>
        <button onClick={() => navigate(-1)}>Retour navigateur</button>
      </>
    )
  }
  function renderWithFiche() {
    render(
      <MemoryRouter initialEntries={['/titre']}>
        <Routes>
          <Route path="/titre" element={<TitreVise />} />
          <Route path="/titres/:slug" element={<Fiche />} />
          <Route path="/" element={<p>Accueil</p>} />
        </Routes>
      </MemoryRouter>,
    )
  }
  // (first visit has no « En savoir plus »: see « Page de première visite »)
  const openSheet = () =>
    fireEvent.click(screen.getByRole('link', { name: /En savoir plus sur : Carte de séjour pluriannuelle/ }))

  it('changement de titre : le titre choisi reste choisi au retour, pas le titre enregistré', () => {
    localStorageMock.setItem('quiz-history', EXISTING_USER_HISTORY)
    localStorageMock.setItem('target-title', 'pluriannuelle')
    renderWithFiche()
    fireEvent.click(screen.getByRole('button', { name: /Carte de résident/ }))
    openSheet()
    fireEvent.click(screen.getByRole('button', { name: 'Retour navigateur' }))
    expect(screen.getByRole('button', { name: /Carte de résident/ })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(localStorageMock.getItem('target-title')).toBe('resident')
  })

  it('sans choix fait, un état d\'historique inconnu est ignoré', () => {
    render(
      <MemoryRouter initialEntries={[{ pathname: '/titre', state: { selected: 'nimporte' } }]}>
        <Routes>
          <Route path="/titre" element={<TitreVise />} />
        </Routes>
      </MemoryRouter>,
    )
    // First visit (welcome, then choice): nothing is preselected, and an unknown state does not choose either
    fireEvent.click(screen.getByRole('button', { name: 'Commencer' }))
    for (const b of screen.getAllByRole('button', { name: /questions officielles/ })) {
      expect(b).toHaveAttribute('aria-pressed', 'false')
    }
  })
})
