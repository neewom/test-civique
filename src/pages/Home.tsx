import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ArrowRight, Check } from 'lucide-react'
import { loadProgressForTitle, resumeIndex } from '@/lib/exam-types'
import { isFirstVisit } from '@/lib/first-visit'
import { loadHistoryForTitle } from '@/lib/history'
import { passedInARow, READY_GOAL } from '@/lib/readiness'
import { useIdleQuestionPack } from '@/lib/use-question-pack'
import { DEFAULT_TITLE, loadTargetTitle } from '@/lib/target-title'
import { LaunchNotice } from '@/components/LaunchNotice'
import { PageFrame } from '@/components/PageFrame'
import { OrganicBackground } from '@/components/OrganicBackground'
import { PillLink } from '@/components/PillButton'
import { useRouteTitle } from '@/lib/use-document-title'

export default function Home() {
  useRouteTitle('/')

  // First launch: nothing is known about the visitor, the welcome screen (`/titre`) comes first.
  // Someone who already has exams (history or an exam in progress, from before the title screen
  // existed) keeps the multi-year permit, the only title available.
  const [mustChooseTitle] = useState(() => isFirstVisit())
  const [targetTitle] = useState(() => loadTargetTitle() ?? DEFAULT_TITLE)
  // Counter and « En cours » line: exams of the chosen title only
  const [history] = useState(() => loadHistoryForTitle(targetTitle))
  const [inProgress] = useState(() => loadProgressForTitle(targetTitle))

  // Once the home page is shown and the browser idle, the pack of the title downloads quietly (never
  // at once, and never in the initial JavaScript), so that the exam and the revision open at once
  // and the title is available offline. Nothing is fetched on a first visit.
  useIdleQuestionPack(mustChooseTitle ? null : targetTitle)

  if (mustChooseTitle) return <Navigate to="/titre" replace />

  const streak = passedInARow(history)
  const goalReached = streak >= READY_GOAL

  // Question the exam will resume on (1-based), capped when every answer is given
  const resumeQuestion = inProgress
    ? Math.min(resumeIndex(inProgress), inProgress.questions.length - 1) + 1
    : 0

  return (
    <PageFrame
      className="relative overflow-hidden"
      background={<OrganicBackground shape="journey" className="lg:w-[calc(50%+1.5rem)]" />}
      // The footer is outside <main> (contentinfo): same column as the page
      footer={
        <footer className="relative mx-auto mt-3 flex w-full max-w-[30rem] flex-col gap-1 px-[22px] pb-6 md:max-w-[36rem] md:px-8 md:pb-10 lg:max-w-[62rem] lg:px-10">
          <LaunchNotice />
          <p className="text-xs leading-relaxed">
            <Link to="/contact" className="inline-flex min-h-11 items-center rounded-sm underline underline-offset-4">
              Contact
            </Link>{' '}
            ·{' '}
            <Link
              to="/mentions-legales"
              className="inline-flex min-h-11 items-center rounded-sm underline underline-offset-4"
            >
              Mentions légales
            </Link>{' '}
            · Site indépendant, non officiel
          </p>
        </footer>
      }
    >
      <div className="relative mx-auto flex w-full max-w-[30rem] grow flex-col gap-3 px-[22px] pt-0 md:max-w-[36rem] md:px-8 lg:max-w-[62rem] lg:px-10">
        <h1 className="mt-[1.125rem] max-w-[18.75rem] text-[2.375rem] leading-[0.98] font-bold tracking-[-0.04em] text-balance md:max-w-[24rem] md:text-[3rem] lg:max-w-[26rem] lg:text-[3.5rem]">
          Votre chemin vers le jour J
        </h1>

        <nav aria-label="Votre parcours" className="mt-[clamp(1.25rem,4svh,2.25rem)] lg:mt-8">
          <ol className="flex flex-col items-start gap-3 md:gap-3.5">
            <li className="max-w-full">
              <PillLink to="/revision" tone="surface" end={<ArrowRight strokeWidth={2.6} />}>
                1 · Réviser les thèmes
              </PillLink>
            </li>

            <li className="flex w-full flex-col items-start">
              {/* Always the page before the exam, which resumes the exam in progress (or starts a new one, with confirmation) */}
              <PillLink
                to="/examen-blanc"
                size="lg"
                end={`${streak} sur ${READY_GOAL}`}
                endIsText
                // The label wraps first (9rem basis); only with enlarged text, when even
                // that basis no longer fits, does the counter go below instead of overflowing
                className="max-w-full flex-wrap [&>span:first-child]:grow [&>span:first-child]:basis-36"
              >
                <span className="flex flex-col">
                  <span>2 · Réussir {READY_GOAL} examens blancs d'affilée</span>
                  {inProgress && (
                    <span className="text-[0.8125rem] font-normal opacity-85">
                      En cours : question {resumeQuestion} sur {inProgress.questions.length}
                    </span>
                  )}
                </span>
              </PillLink>
            </li>

            <li className="max-w-full">
              <PillLink to="/centres" tone="surface" end={<ArrowRight strokeWidth={2.6} />}>
                3 · Trouver un centre d'examen
              </PillLink>
            </li>

            <li className="max-w-full">
              <PillLink
                to="/examen-civique"
                tone="surface"
                className="bg-goal text-goal-foreground hover:bg-goal/85"
                end={goalReached ? <Check strokeWidth={3} /> : <ArrowRight strokeWidth={2.6} />}
                endClassName={goalReached ? 'bg-action-foreground text-action' : undefined}
              >
                <span className="flex flex-col">
                  <span>
                    4 · Le jour J
                    {goalReached && <span className="sr-only"> : objectif atteint, {READY_GOAL} examens blancs réussis d'affilée</span>}
                  </span>
                  <span className="text-[0.8125rem] font-normal opacity-85">Comment se passe l'examen</span>
                </span>
              </PillLink>
            </li>
          </ol>
        </nav>
      </div>
    </PageFrame>
  )
}
