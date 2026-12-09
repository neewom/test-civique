import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, afterEach, vi } from 'vitest'
import Contact from './Contact'
import { CONTACT_EMAIL, CONTACT_TOPICS, mailtoFor } from '@/lib/contact'

function renderContact() {
  render(
    <MemoryRouter>
      <Contact />
    </MemoryRouter>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
})

describe('Page « Nous contacter »', () => {
  it("a son titre, son titre d'onglet et revient au parcours", () => {
    renderContact()
    expect(screen.getByRole('heading', { level: 1, name: 'Nous contacter' })).toBeInTheDocument()
    expect(document.title).toBe('Nous contacter · Futur Citoyen')
    expect(screen.getByRole('link', { name: 'Mon parcours' })).toHaveAttribute('href', '/')
  })

  it('propose trois liens mailto avec leur objet encodé', () => {
    renderContact()
    const expected: Record<string, string> = {
      'Écrire pour mon atelier': 'Formateur / association',
      'Signaler une erreur': 'Erreur dans une question',
      'Envoyer un retour': 'Retour sur le site',
    }
    expect(CONTACT_TOPICS).toHaveLength(3)
    for (const [name, subject] of Object.entries(expected)) {
      const link = screen.getByRole('link', { name })
      expect(link).toHaveAttribute('href', `mailto:contact@futurcitoyen.fr?subject=${encodeURIComponent(subject)}`)
      expect(link).toHaveAttribute('href', mailtoFor(subject))
      expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    }
    expect(screen.getByRole('link', { name: 'Signaler une erreur' })).toHaveAttribute(
      'href',
      'mailto:contact@futurcitoyen.fr?subject=Erreur%20dans%20une%20question',
    )
  })

  it('ouvre les liens officiels dans un nouvel onglet', () => {
    renderContact()
    const sp = screen.getByRole('link', { name: /Service-public\.gouv\.fr/ })
    const site = screen.getByRole('link', { name: /Site officiel de l'examen civique/ })
    expect(sp).toHaveAttribute('href', 'https://www.service-public.gouv.fr')
    expect(site).toHaveAttribute('href', 'https://formation-civique.interieur.gouv.fr')
    for (const l of [sp, site]) {
      expect(l).toHaveAttribute('target', '_blank')
      expect(l).toHaveAttribute('rel', 'noopener noreferrer')
      expect(l).toHaveTextContent('(nouvel onglet)')
    }
  })

  it("donne l'adresse en lien mailto", () => {
    renderContact()
    expect(screen.getByRole('link', { name: CONTACT_EMAIL })).toHaveAttribute('href', `mailto:${CONTACT_EMAIL}`)
  })

  it("copie l'adresse et l'annonce", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    renderContact()
    fireEvent.click(screen.getByRole('button', { name: "Copier l'adresse" }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Adresse copiée'))
    expect(writeText).toHaveBeenCalledWith(CONTACT_EMAIL)
  })

  it("sélectionne l'adresse sans erreur quand la copie est impossible", async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    })
    renderContact()
    fireEvent.click(screen.getByRole('button', { name: "Copier l'adresse" }))
    await waitFor(() => expect(window.getSelection()?.toString()).toBe(CONTACT_EMAIL))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it("ne plante pas sans API de presse-papiers", async () => {
    renderContact()
    fireEvent.click(screen.getByRole('button', { name: "Copier l'adresse" }))
    await waitFor(() => expect(window.getSelection()?.toString()).toBe(CONTACT_EMAIL))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })
})
