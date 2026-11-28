import { render, screen, fireEvent, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { AppHeader } from '@/components/AppHeader'
import { ThemeProvider } from '@/components/ThemeProvider'
import { OrganicBackground } from '@/components/OrganicBackground'

function renderHeader(props: React.ComponentProps<typeof AppHeader> = {}) {
  return render(
    <ThemeProvider>
      <MemoryRouter>
        <AppHeader {...props} />
        <OrganicBackground />
      </MemoryRouter>
    </ThemeProvider>,
  )
}

function mockReducedMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)' ? reduce : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

describe('AppHeader', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.classList.remove('dark')
    mockReducedMotion(false)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('porte le logo, lien vers l\'accueil, et le bouton « Réglages » fermé', () => {
    renderHeader()
    expect(screen.getByRole('link', { name: /Futur Citoyen/ })).toHaveAttribute('href', '/')
    const button = screen.getByRole('button', { name: 'Réglages' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('button', { name: 'Sombre' })).toBeNull()
  })

  it('avec hideBrand, le nom du site disparaît et « Réglages » reste', () => {
    renderHeader({ hideBrand: true })
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.getByRole('button', { name: 'Réglages' })).toBeInTheDocument()
  })

  it('ouvre le panneau, avec le focus sur le premier réglage', () => {
    renderHeader()
    const button = screen.getByRole('button', { name: 'Réglages' })
    fireEvent.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(button).toHaveAttribute('aria-controls', screen.getByRole('group', { name: 'Réglages' }).id)
    expect(screen.getByRole('button', { name: 'Clair' })).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Clair' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Activées' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('contraste forcé : le réglage choisi garde un fond système, les autres un contour', () => {
    renderHeader()
    fireEvent.click(screen.getByRole('button', { name: 'Réglages' }))
    expect(screen.getByRole('button', { name: 'Clair' })).toHaveClass('forced-colors:bg-[Highlight]', 'forced-colors:text-[HighlightText]')
    expect(screen.getByRole('button', { name: 'Sombre' })).toHaveClass('forced-colors:border-[ButtonText]')
    expect(screen.getByRole('button', { name: 'Sombre' })).not.toHaveClass('forced-colors:bg-[Highlight]')
  })

  it('Échap ferme le panneau et rend le focus au bouton', () => {
    renderHeader()
    const button = screen.getByRole('button', { name: 'Réglages' })
    fireEvent.click(button)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('button', { name: 'Sombre' })).toBeNull()
    expect(button).toHaveFocus()
  })

  it('un clic à l\'extérieur ferme le panneau, un clic dedans le laisse ouvert', () => {
    renderHeader()
    fireEvent.click(screen.getByRole('button', { name: 'Réglages' }))
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Sombre' }))
    expect(screen.getByRole('button', { name: 'Sombre' })).toBeInTheDocument()
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('button', { name: 'Sombre' })).toBeNull()
  })

  it('le réglage du thème bascule le thème et l\'enregistre', () => {
    renderHeader()
    fireEvent.click(screen.getByRole('button', { name: 'Réglages' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sombre' }))
    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('theme')).toBe('dark')
    expect(screen.getByRole('button', { name: 'Sombre' })).toHaveAttribute('aria-pressed', 'true')
    // Choisir le thème déjà actif ne change rien
    fireEvent.click(screen.getByRole('button', { name: 'Sombre' }))
    expect(document.documentElement).toHaveClass('dark')
    fireEvent.click(screen.getByRole('button', { name: 'Clair' }))
    expect(document.documentElement).not.toHaveClass('dark')
  })

  it('le thème bascule même quand localStorage.setItem lève', () => {
    const real = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    renderHeader()
    fireEvent.click(screen.getByRole('button', { name: 'Réglages' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sombre' }))
    expect(document.documentElement).toHaveClass('dark')
    expect(screen.getByRole('button', { name: 'Sombre' })).toHaveAttribute('aria-pressed', 'true')
    vi.restoreAllMocks()
    Storage.prototype.setItem = real
  })

  it('ferme le panneau quand le focus sort du bouton et du panneau', () => {
    renderHeader()
    const button = screen.getByRole('button', { name: 'Réglages' })
    fireEvent.click(button)
    const clair = screen.getByRole('button', { name: 'Clair' })
    // Focus qui reste dans le panneau, ou qui passe du panneau au bouton : ouvert
    fireEvent.blur(clair, { relatedTarget: screen.getByRole('button', { name: 'Sombre' }) })
    fireEvent.blur(clair, { relatedTarget: button })
    expect(screen.getByRole('button', { name: 'Sombre' })).toBeInTheDocument()
    // Focus qui part vers le lien du logo : fermé
    fireEvent.blur(clair, { relatedTarget: screen.getByRole('link', { name: /Futur Citoyen/ }) })
    expect(screen.queryByRole('button', { name: 'Sombre' })).toBeNull()
  })

  it('l\'en-tête est un repère « banner » qui contient le logo et « Réglages »', () => {
    renderHeader()
    const banner = screen.getByRole('banner')
    expect(within(banner).getByRole('link', { name: /Futur Citoyen/ })).toBeInTheDocument()
    expect(within(banner).getByRole('button', { name: 'Réglages' })).toBeInTheDocument()
  })

  it('le réglage des animations enregistre le choix, pose data-motion et coupe la forme animée', () => {
    const { container } = renderHeader()
    expect(container.querySelector('animate')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Réglages' }))
    fireEvent.click(screen.getByRole('button', { name: 'Désactivées' }))
    expect(localStorage.getItem('motion')).toBe('off')
    expect(document.documentElement.dataset.motion).toBe('off')
    expect(screen.getByRole('button', { name: 'Désactivées' })).toHaveAttribute('aria-pressed', 'true')
    expect(container.querySelector('animate')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Activées' }))
    expect(localStorage.getItem('motion')).toBe('on')
    expect(container.querySelector('animate')).not.toBeNull()
  })

  it('affiche « Désactivées » par défaut quand l\'appareil demande moins d\'animations', () => {
    mockReducedMotion(true)
    renderHeader()
    fireEvent.click(screen.getByRole('button', { name: 'Réglages' }))
    expect(screen.getByRole('button', { name: 'Désactivées' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('un choix enregistré « on » prime sur l\'appareil', () => {
    mockReducedMotion(true)
    localStorage.setItem('motion', 'on')
    renderHeader()
    fireEvent.click(screen.getByRole('button', { name: 'Réglages' }))
    expect(screen.getByRole('button', { name: 'Activées' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('avec un logo à confirmer (examen), le logo est un bouton qui appelle la confirmation', () => {
    const onLogoClick = vi.fn()
    renderHeader({ thin: true, onLogoClick })
    expect(screen.queryByRole('link')).toBeNull()
    const header = document.querySelector('[data-app-header]') as HTMLElement
    fireEvent.click(within(header).getByRole('button', { name: /Futur Citoyen/ }))
    expect(onLogoClick).toHaveBeenCalledTimes(1)
  })

  describe('section « Titre visé » du panneau', () => {
    const open = () => fireEvent.click(screen.getByRole('button', { name: 'Réglages' }))
    const progress = {
      questions: [{ id: 1, theme: 'T', question: 'Q', answer: 'A', choices: ['A', 'B', 'C', 'D'], explanation: '' }],
      index: 0, answers: [], timeLeft: 600, startedAt: '2026-11-23T10:00:00.000Z',
    }

    it('est en tête du panneau : nom du titre choisi et lien « Changer » vers /titre', () => {
      localStorage.setItem('target-title', 'resident')
      renderHeader()
      open()
      const panel = screen.getByRole('group', { name: 'Réglages' })
      expect(within(panel).getByText('Titre visé')).toBeInTheDocument()
      expect(within(panel).getByText('Carte de résident')).toBeInTheDocument()
      expect(within(panel).getByRole('link', { name: 'Changer' })).toHaveAttribute('href', '/titre')
      const theme = within(panel).getByText('Thème')
      expect(within(panel).getByText('Titre visé').compareDocumentPosition(theme) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      // The focus still lands on the first setting
      expect(screen.getByRole('button', { name: 'Clair' })).toHaveFocus()
    })

    it.each([
      ['pluriannuelle', 'Carte de séjour pluriannuelle'],
      ['naturalisation', 'Naturalisation'],
    ])('affiche %s', (key, label) => {
      localStorage.setItem('target-title', key)
      renderHeader()
      open()
      expect(screen.getByText(label)).toBeInTheDocument()
    })

    it('sans titre enregistré, un historique donne la carte pluriannuelle (sans rien écrire)', () => {
      localStorage.setItem('quiz-history', JSON.stringify([{ id: 'a', date: '2026-11-20T10:00:00.000Z', score: 30, total: 40 }]))
      renderHeader()
      open()
      expect(screen.getByText('Carte de séjour pluriannuelle')).toBeInTheDocument()
      expect(localStorage.getItem('target-title')).toBeNull()
    })

    it('sans titre enregistré, un examen en cours donne la carte pluriannuelle', () => {
      localStorage.setItem('exam-in-progress', JSON.stringify(progress))
      renderHeader()
      open()
      expect(screen.getByText('Carte de séjour pluriannuelle')).toBeInTheDocument()
    })

    it('est absente à la première visite (aucun titre, aucun historique, aucun examen)', () => {
      renderHeader()
      open()
      expect(screen.queryByText('Titre visé')).toBeNull()
      expect(screen.queryByRole('link', { name: 'Changer' })).toBeNull()
      expect(screen.getByRole('button', { name: 'Clair' })).toBeInTheDocument()
    })

    it('est absente pendant l\'examen (en-tête fin), même avec un titre choisi', () => {
      localStorage.setItem('target-title', 'resident')
      renderHeader({ thin: true, onLogoClick: () => {} })
      open()
      expect(screen.queryByText('Titre visé')).toBeNull()
      expect(screen.queryByRole('link', { name: 'Changer' })).toBeNull()
      expect(screen.getByRole('button', { name: 'Clair' })).toBeInTheDocument()
    })
  })
})
