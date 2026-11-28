import { render, screen, fireEvent, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, it, expect, beforeEach } from 'vitest'
import ExamenBlanc from './ExamenBlanc'
import Examen from './Examen'
import { ThemeProvider } from '@/components/ThemeProvider'
import { saveProgress, loadProgress } from '@/lib/exam-types'
import type { ExamInProgress } from '@/lib/exam-types'
import { buildExam, EXAM_SIZE } from '@/lib/exam'
import { questionsForTitle } from '@/test/questions'
import type { TitleKey } from '@/lib/target-title'

function makeProgress(title: TitleKey, answered: number): ExamInProgress {
  const questions = buildExam(questionsForTitle(title))
  return {
    questions,
    index: answered,
    answers: questions.slice(0, answered).map((q) => ({ questionId: q.id, chosen: q.answer, correct: true })),
    timeLeft: 1500,
    startedAt: '2026-11-01T10:00:00.000Z',
    title,
  }
}

function Probe() {
  const l = useLocation()
  return <p data-testid="loc">{l.pathname}</p>
}

function renderPage() {
  render(
    <ThemeProvider>
      <MemoryRouter initialEntries={['/examen-blanc']}>
        <Routes>
          <Route path="/examen-blanc" element={<ExamenBlanc />} />
          <Route path="/examen" element={<Examen />} />
          <Route path="*" element={<Probe />} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  )
}

describe('/examen-blanc', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('target-title', 'resident')
  })

  it("a un titre d'onglet distinct de celui de l'examen", () => {
    renderPage()
    expect(document.title).toBe("Examen blanc de l'examen civique · Futur Citoyen")
  })

  it('affiche le titre visé, les repères du jour J et ce qui change', () => {
    renderPage()
    expect(screen.getByRole('heading', { level: 1, name: 'Examen blanc' })).toBeInTheDocument()
    expect(screen.getByText('Carte de résident')).toBeInTheDocument()
    const marks = within(screen.getByRole('region', { name: 'Comme le jour J' }))
    expect(marks.getByText(String(EXAM_SIZE))).toBeInTheDocument()
    expect(marks.getByText('45 min')).toBeInTheDocument()
    expect(marks.getByText('4 choix')).toBeInTheDocument()
    expect(marks.getByText('32/40')).toBeInTheDocument()
    expect(screen.getByText(/correction et l'explication après chaque question/)).toBeInTheDocument()
    expect(screen.getByText("Le chrono s'arrête pendant la correction.")).toBeInTheDocument()
    expect(screen.getByText(/erreurs vont dans « À revoir »/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: "Tout savoir sur l'examen" })).toHaveAttribute('href', '/examen-civique')
    expect(screen.getByRole('link', { name: 'Retour' })).toHaveAttribute('href', '/')
  })

  it('« Commencer l\'examen blanc » lance un nouvel examen à la question 1', () => {
    renderPage()
    fireEvent.click(screen.getByRole('link', { name: "Commencer l'examen blanc" }))
    expect(screen.getByText(`Question 1 sur ${EXAM_SIZE}`)).toBeInTheDocument()
  })

  it('avec un examen en cours : « Reprendre » à la bonne question, progression intacte', () => {
    const progress = makeProgress('resident', 3)
    saveProgress(progress)
    renderPage()
    expect(screen.queryByRole('link', { name: "Commencer l'examen blanc" })).toBeNull()
    fireEvent.click(screen.getByRole('link', { name: `Reprendre l'examen (question 4 sur ${EXAM_SIZE})` }))
    expect(screen.getByText(`Question 4 sur ${EXAM_SIZE}`)).toBeInTheDocument()
    expect(loadProgress('resident')?.answers).toHaveLength(3)
  })

  it('un examen en cours d\'un autre titre est ignoré : pas de reprise proposée', () => {
    saveProgress(makeProgress('pluriannuelle', 3))
    renderPage()
    expect(screen.getByRole('link', { name: "Commencer l'examen blanc" })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Reprendre l'examen/ })).toBeNull()
  })

  it('« Commencer un nouvel examen » demande confirmation ; Annuler garde l\'examen en cours', () => {
    const progress = makeProgress('resident', 3)
    saveProgress(progress)
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Commencer un nouvel examen' }))
    expect(screen.getByText("L'examen en cours sera abandonné.")).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    expect(loadProgress('resident')?.questions.map((q) => q.id)).toEqual(progress.questions.map((q) => q.id))
    expect(screen.getByRole('heading', { level: 1, name: 'Examen blanc' })).toBeInTheDocument()
  })

  it('confirmer remplace l\'examen en cours par un nouvel examen à la question 1', () => {
    saveProgress(makeProgress('resident', 3))
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Commencer un nouvel examen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Nouvel examen' }))
    expect(screen.getByText(`Question 1 sur ${EXAM_SIZE}`)).toBeInTheDocument()
    expect(loadProgress('resident')?.answers ?? []).toHaveLength(0)
  })

  describe('« Derniers examens »', () => {
    const entry = (score: number, id: string | undefined, date: string, title?: string) => ({
      ...(id ? { id, answers: [] } : {}),
      date,
      score,
      total: 40,
      ...(title ? { title } : {}),
    })
    const seed = (...entries: unknown[]) => localStorage.setItem('quiz-history', JSON.stringify(entries))

    it('n\'apparaît pas sans historique', () => {
      renderPage()
      expect(screen.queryByRole('region', { name: 'Derniers examens' })).toBeNull()
    })

    it('liste les 3 derniers examens du titre choisi, le plus récent en premier, sous « Tout savoir sur l\'examen »', () => {
      seed(
        entry(30, 'old', '2026-11-01T10:00:00.000Z', 'resident'),
        entry(36, 'b', '2026-11-02T10:00:00.000Z', 'resident'),
        entry(20, 'c', '2026-11-03T10:00:00.000Z', 'resident'),
        entry(33, 'd', '2026-11-04T10:00:00.000Z', 'resident'),
        // Other titles are not listed
        entry(40, 'nat', '2026-11-05T10:00:00.000Z', 'naturalisation'),
        entry(40, 'plu', '2026-11-06T10:00:00.000Z'),
      )
      renderPage()
      const section = screen.getByRole('region', { name: 'Derniers examens' })
      expect(within(section).getAllByRole('link').map((l) => l.getAttribute('href'))).toEqual([
        '/examen/d',
        '/examen/c',
        '/examen/b',
      ])
      const more = screen.getByRole('link', { name: "Tout savoir sur l'examen" })
      expect(more.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })

    it('indique « Réussi » à partir de 32/40 et « Pas encore réussi » en dessous', () => {
      seed(entry(32, 'a', '2026-11-01T10:00:00.000Z', 'resident'), entry(31, 'b', '2026-11-02T10:00:00.000Z', 'resident'))
      renderPage()
      const items = within(screen.getByRole('region', { name: 'Derniers examens' })).getAllByRole('listitem')
      expect(items[0]).toHaveTextContent('Pas encore réussi')
      expect(items[1]).toHaveTextContent('Réussi')
      expect(items[1]).not.toHaveTextContent('Pas encore')
    })

    it('un ancien examen sans id reste listé, sans lien', () => {
      seed(entry(35, undefined, '2026-11-01T10:00:00.000Z', 'resident'))
      renderPage()
      const section = screen.getByRole('region', { name: 'Derniers examens' })
      expect(within(section).getAllByRole('listitem')).toHaveLength(1)
      expect(within(section).queryByRole('link')).toBeNull()
    })

    it('un historique illisible n\'empêche pas la page', () => {
      localStorage.setItem('quiz-history', 'pas du json')
      renderPage()
      expect(screen.getByRole('heading', { level: 1, name: 'Examen blanc' })).toBeInTheDocument()
      expect(screen.queryByRole('region', { name: 'Derniers examens' })).toBeNull()
    })
  })
})
