import { useId, useState } from 'react'
import { useParams } from 'react-router-dom'
import { AnswerBox } from '@/components/AnswerBox'
import { Fraction } from '@/components/Fraction'
import { PageFrame } from '@/components/PageFrame'
import { BackLink } from '@/components/BackLink'
import { SourceLink } from '@/components/SourceLink'
import { ExamVerdict } from '@/components/ExamVerdict'
import { PillLink } from '@/components/PillButton'
import { findExamRecord } from '@/lib/history'
import { themeScores, weakestThemes } from '@/lib/exam-review'
import type { AnswerRecord, ExamRecord, QuestionSource } from '@/lib/exam-types'
import { QuestionPackStatus } from '@/components/QuestionPackStatus'
import { titleOf, type TitleKey } from '@/lib/target-title'
import { useQuestionPack } from '@/lib/use-question-pack'
import { useDocumentTitle } from '@/lib/use-document-title'
import { useWideScreen } from '@/lib/use-wide-screen'
import { themeLabel } from '@/lib/themes'
import { cn } from '@/lib/utils'

interface Question {
  id: number
  theme: string
  question: string
  answers: string[]
  explanation: string
  source?: QuestionSource
}

/**
 * Navigation state given to the revision page by « Réviser ces n questions »: the ids
 * of the questions to review. The revision page reads it from Refonte 5 on (« À revoir »).
 */
export interface ReviewState {
  reviewIds: number[]
  /** Title of the exam: the revision then loads that title's questions, whatever the chosen title (absent = chosen title) */
  title?: TitleKey
}

type Filter = 'mistakes' | 'all'

interface Reviewed {
  answer: AnswerRecord
  number: number
  question: Question
}

// « À revoir » is coral when not pressed, as in the revision
const toggleClass = (pressed: boolean, tone: 'surface' | 'coral' = 'surface') =>
  cn(
    'inline-flex min-h-11 items-center rounded-[1.375rem] px-4 py-1.5 text-[0.9375rem] font-bold transition-colors',
    'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid',
    // Forced colours (Windows high contrast) drop the backgrounds: the pressed filter shows as the system highlight
    pressed
      ? 'bg-primary text-primary-foreground forced-colors:bg-[Highlight] forced-colors:text-[HighlightText] forced-colors:[forced-color-adjust:none]'
      : tone === 'coral'
        ? 'bg-coral text-coral-foreground hover:bg-coral/85 forced-colors:border forced-colors:border-[ButtonText]'
        : 'bg-card text-card-foreground hover:bg-muted forced-colors:border forced-colors:border-[ButtonText]',
  )

function QuestionReview({ answer, number, question }: Reviewed) {
  // The answer offered in the exam wins when the current data still accepts it; otherwise
  // (old exam, answer removed since) one answer stays as is, several are all listed.
  const proposed = typeof answer.answer === 'string' && question.answers.includes(answer.answer) ? answer.answer : null
  const several = proposed === null && question.answers.length > 1
  return (
    <li className="flex flex-col gap-2.5 rounded-2xl bg-card p-4 text-card-foreground">
      <p className="text-[0.8125rem] font-bold tracking-[0.06em] uppercase dark:text-muted-foreground">
        Question {number} · {themeLabel(question.theme)}
      </p>
      <h3 className="text-lg leading-[1.35] font-bold">{question.question}</h3>
      {answer.correct ? (
        <AnswerBox tone="right" label="Bonne réponse, la vôtre">{answer.chosen ?? question.answers[0]}</AnswerBox>
      ) : (
        <>
          {answer.chosen === null ? (
            <AnswerBox tone="none" label="Votre réponse">Sans réponse (temps écoulé)</AnswerBox>
          ) : (
            <AnswerBox tone="wrong" label="Votre réponse">{answer.chosen}</AnswerBox>
          )}
          <AnswerBox tone="right" label={several ? 'Bonnes réponses acceptées' : 'Bonne réponse'}>
            {several ? (
              // One answer per line: some answers contain commas. role="list" keeps the list for screen readers without bullets.
              <ul role="list" className="flex flex-col gap-1">
                {question.answers.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            ) : (
              (proposed ?? question.answers[0])
            )}
          </AnswerBox>
        </>
      )}
      <p className="text-[0.9375rem] leading-normal">{question.explanation}</p>
      <SourceLink source={question.source} />
    </li>
  )
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

/**
 * Detail of a past exam: mistakes first, score per theme (maquette Pa7). The questions come
 * from the pack of the title of THAT exam (which may differ from the chosen title; an exam
 * stored without a title counts for the multi-year permit), loaded on demand.
 */
export default function ExamenDetail() {
  useDocumentTitle("Détail de l'examen")
  const { id } = useParams<{ id: string }>()
  const record = id ? findExamRecord(id) : null
  const pack = useQuestionPack(record ? titleOf(record) : null)
  if (record && pack.status !== 'ready') {
    return (
      <PageFrame>
        <div className="mx-auto flex w-full max-w-[30rem] flex-col gap-6 px-5 pt-0 pb-7">
          <BackLink />
          {/* Same title as once loaded (it needs no question) */}
          <div className="flex flex-col gap-0.5">
            <h1 className="text-[1.875rem] leading-none font-bold tracking-[-0.03em] tabular-nums">
              <span className="sr-only">Examen du {formatDate(record.date)} : </span>
              <Fraction value={record.score} total={record.total} />
            </h1>
            <p className="text-[0.9375rem]">{formatDate(record.date)}</p>
          </div>
          <QuestionPackStatus pack={pack} />
        </div>
      </PageFrame>
    )
  }
  return <ExamenDetailContent record={record} questions={pack.status === 'ready' ? pack.questions : []} />
}

function ExamenDetailContent({ record, questions }: { record: ExamRecord | null; questions: Question[] }) {
  const byId = new Map(questions.map((q) => [q.id, q]))

  // Exam order is kept; the number is the place of the question in the exam.
  // Questions removed from the data since the exam are skipped.
  const reviewed: Reviewed[] = (record?.answers ?? []).flatMap((answer, i) => {
    const question = byId.get(answer.questionId)
    return question ? [{ answer, number: i + 1, question }] : []
  })
  const errors = reviewed.filter((r) => !r.answer.correct)

  const [filter, setFilter] = useState<Filter>(errors.length > 0 ? 'mistakes' : 'all')
  const themesId = useId()
  const questionsId = useId()
  const wide = useWideScreen()

  if (!record) {
    return (
      <PageFrame>
        <div className="mx-auto flex w-full max-w-[30rem] flex-col gap-4 px-5 pt-0 pb-7 md:max-w-[36rem] md:px-8 md:pb-10">
          <BackLink />
          <h1 className="mt-4 text-[1.875rem] leading-none font-bold tracking-[-0.03em] md:text-[2.5rem]">Examen introuvable</h1>
          <p className="text-base">
            Cet examen n'est pas dans l'historique de ce navigateur, ou son détail n'a pas été enregistré.
          </p>
          <PillLink to="/" size="lg" className="justify-center text-center">
            Retour à mon parcours
          </PillLink>
        </div>
      </PageFrame>
    )
  }

  const shown = filter === 'mistakes' ? errors : reviewed
  const scores = themeScores(
    reviewed.map((r) => r.answer),
    (qid) => byId.get(qid)?.theme,
  )
  const weakest = new Set(weakestThemes(scores))
  const dateStr = formatDate(record.date)
  const reviewState: ReviewState = { reviewIds: errors.map((r) => r.answer.questionId), title: titleOf(record) }

  // Same link and same state at the bottom of the page and, on a phone or tablet, under the verdict
  const reviewLink = (className?: string) => errors.length > 0 && (
    <PillLink to="/revision" state={reviewState} size="lg" className={cn('justify-center text-center', className)}>
      {errors.length === 1 ? 'Réviser cette question' : `Réviser ces ${errors.length} questions`}
    </PillLink>
  )

  // Under the questions on a phone or tablet, at the bottom of the side column from 1024 px
  const actions = (
    <div className="mt-auto flex flex-col gap-2 pt-2 lg:mt-0">
      {reviewLink()}
      <PillLink to="/" tone="surface" className="justify-center text-center">
        Retour à mon parcours
      </PillLink>
    </div>
  )

  return (
    <PageFrame>
      <div className="mx-auto flex w-full max-w-[30rem] grow flex-col gap-3.5 px-5 pt-0 pb-7 md:max-w-[36rem] md:px-8 lg:grid lg:max-w-[62rem] lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start lg:gap-x-14 lg:px-10">
        {/* From 1024 px: score, filters, scores per theme and actions in a sticky side column (side padding: room for the focus rings) */}
        <div className="flex flex-col gap-3.5 lg:sticky lg:top-0 lg:-mx-2 lg:max-h-svh lg:overflow-y-auto lg:px-2 lg:py-8">
          <BackLink />

          <div className="flex flex-col items-start gap-2 lg:mt-4">
            <div className="flex flex-col gap-0.5">
              <h1
                className="text-[1.875rem] leading-none font-bold tracking-[-0.03em] tabular-nums md:text-[3rem]"
              >
                <span className="sr-only">Examen du {dateStr} : </span>
                <Fraction value={record.score} total={record.total} />
              </h1>
              <p className="text-[0.9375rem]">{dateStr}</p>
            </div>
            <ExamVerdict score={record.score} total={record.total} variant="compact" />
          </div>

          {/* Under the verdict on a phone or tablet: no need to scroll through every question to reach it */}
          {!wide && reviewLink('self-start')}

          {errors.length > 0 ? (
            <div role="group" aria-label="Questions affichées" className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={filter === 'mistakes'}
                onClick={() => setFilter('mistakes')}
                className={toggleClass(filter === 'mistakes', 'coral')}
              >
                À revoir ({errors.length})
              </button>
              <button
                type="button"
                aria-pressed={filter === 'all'}
                onClick={() => setFilter('all')}
                className={toggleClass(filter === 'all')}
              >
                Toutes ({reviewed.length})
              </button>
            </div>
          ) : (
            <p className="text-base font-bold">Aucune erreur sur cet examen, bravo.</p>
          )}

          {scores.length > 0 && (
            <section
              aria-labelledby={themesId}
              className="flex flex-col gap-2 rounded-2xl bg-card px-4 py-3.5 text-card-foreground"
            >
              <h2 id={themesId} className="text-base font-bold">Par thème</h2>
              <ul className="flex flex-col gap-2">
                {scores.map((s) => {
                  const weak = weakest.has(s.theme)
                  return (
                    <li
                      key={s.theme}
                      // Wraps as a whole: the score goes under a long theme name instead of cutting a word
                      className={cn('flex flex-wrap items-start justify-between gap-x-3 text-[0.9375rem]', weak && 'font-bold')}
                    >
                      <span>
                        {themeLabel(s.theme)}
                        {weak && <span className="sr-only"> (thème le plus faible)</span>}
                      </span>
                      <span
                        className={cn('shrink-0 rounded-full px-2 tabular-nums', weak && 'bg-coral text-coral-foreground')}
                      >
                        <Fraction value={s.correct} total={s.total} />
                      </span>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          {wide && actions}
        </div>

        <section aria-labelledby={questionsId} className="lg:max-w-[40rem] lg:pt-[5.5rem]">
          <h2 id={questionsId} className="sr-only">
            {filter === 'mistakes' ? 'Questions à revoir' : 'Toutes les questions'}
          </h2>
          <ol className="flex flex-col gap-3.5">
            {shown.map((r) => (
              <QuestionReview key={r.answer.questionId} {...r} />
            ))}
          </ol>
        </section>

        {!wide && actions}
      </div>
    </PageFrame>
  )
}
