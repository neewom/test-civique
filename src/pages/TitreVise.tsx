import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, CircleAlert, WifiOff } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AppHeader } from '@/components/AppHeader'
import { PageFrame } from '@/components/PageFrame'
import { BrandSymbol } from '@/components/BrandLogo'
import { BackLink } from '@/components/BackLink'
import { OrganicBackground } from '@/components/OrganicBackground'
import { PillButton } from '@/components/PillButton'
import { ficheUrl, FICHE_LABELS } from '@/lib/fiches'
import { EXAM_MINUTES, EXAM_SIZE } from '@/lib/exam'
import { hasProgress } from '@/lib/exam-types'
import { loadHistory } from '@/lib/history'
import { loadTargetTitle, saveTargetTitle, TARGET_TITLE_LABELS, TARGET_TITLES, type TargetTitle, type TitleKey } from '@/lib/target-title'
import { TITLE_COUNTS } from '@/lib/title-counts'
import { useDocumentTitle } from '@/lib/use-document-title'
import { useTitleAvailability } from '@/lib/use-title-availability'
import { cn } from '@/lib/utils'

// Official (non situational) questions of each title's list
const officialCount = (t: TargetTitle) => TITLE_COUNTS[t].official

// Own link under each option (a separate target: it never changes the selection)
function MoreLink({ title }: { title: TitleKey }) {
  return (
    <Link
      to={ficheUrl(title)}
      className="inline-flex min-h-11 items-center gap-1 self-start rounded-sm px-5 text-[0.9375rem] font-bold underline underline-offset-4"
    >
      En savoir plus<span className="sr-only"> sur : {FICHE_LABELS[title]}</span>
      <ArrowRight aria-hidden="true" className="size-[1em]" strokeWidth={2.6} />
    </Link>
  )
}

const optionClass =
  'flex min-h-16 w-full items-center justify-between gap-3 rounded-[2rem] py-2 pr-2.5 pl-5 text-left'

export const OFFLINE_NOTICE = 'Vous êtes hors ligne : seul le titre dont les questions sont sur cet appareil peut être choisi.'
export const OFFLINE_NONE_NOTICE = 'Vous êtes hors ligne : reconnectez-vous pour choisir votre titre.'
export const OFFLINE_TITLE_NOTE = 'Disponible avec une connexion Internet'

// Under the intro (maquettes Hl1 / Hl2). The live region is always there and the sentence is put
// in it only offline, so that screen readers announce it. Empty, it cancels the gap it would add
export function OfflineNotice({ offline, none = false, emptyClass }: { offline: boolean; none?: boolean; emptyClass: string }) {
  return (
    <div role="status" className={offline ? undefined : emptyClass}>
      {offline && (
        <p className="flex max-w-[19rem] items-start gap-2.5 text-base leading-snug font-bold md:max-w-none">
          <WifiOff aria-hidden="true" className="mt-0.5 size-5 shrink-0" strokeWidth={2.4} />
          {/* (when no title at all is on the device, there is nothing to choose: the sentence says so) */}
          {none ? OFFLINE_NONE_NOTICE : OFFLINE_NOTICE}
        </p>
      )}
    </div>
  )
}

/**
 * The titles to pick from (first visit and change of title share them), each with its
 * question count.
 */
function TitleChoices({
  selected,
  onSelect,
  firstVisit,
  groupRef,
}: {
  selected: TargetTitle | null
  onSelect: (t: TargetTitle) => void
  firstVisit: boolean
  groupRef?: React.RefObject<HTMLDivElement | null>
}) {
  const { isAvailable } = useTitleAvailability()
  return (
    <div
      ref={groupRef}
      role="group"
      aria-label="Titre visé"
      className={cn('flex flex-col', firstVisit ? 'gap-2.5' : 'mt-[clamp(2rem,16svh,8.75rem)] gap-3 md:mt-8')}
    >
      {TARGET_TITLES.map((key) => {
        const on = selected === key
        // Offline, a title whose questions are not on the device cannot be chosen
        const unavailable = !isAvailable(key)
        return (
          <div key={key} className="flex flex-col">
            <button
              type="button"
              aria-pressed={on && !unavailable}
              aria-disabled={unavailable || undefined}
              onClick={() => {
                if (!unavailable) onSelect(key)
              }}
              className={cn(
                optionClass,
                unavailable
                  ? 'bg-card/50 text-muted-foreground'
                  : on
                  ? firstVisit
                    ? 'bg-earth text-earth-foreground'
                    : 'bg-primary text-primary-foreground'
                  : 'bg-card text-card-foreground',
              )}
            >
              <span className="flex min-w-0 flex-col hyphens-auto">
                <span className="text-[1.0625rem] leading-snug font-bold">{TARGET_TITLE_LABELS[key]}</span>
                {unavailable ? (
                  <span className="flex items-start gap-1.5 text-[0.8125rem] font-bold">
                    <WifiOff aria-hidden="true" className="mt-px size-4 shrink-0" strokeWidth={2.4} />
                    {OFFLINE_TITLE_NOTE}
                  </span>
                ) : (
                  <span className={cn('text-[0.8125rem]', on ? (firstVisit ? '' : 'opacity-90') : 'text-muted-foreground')}>
                    {officialCount(key)} questions officielles
                  </span>
                )}
              </span>
              {unavailable ? null : firstVisit ? (
                // Same round mark on every option: a ring at rest, the check once chosen
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex size-10 shrink-0 items-center justify-center rounded-full',
                    on
                      ? 'bg-primary text-primary-mark'
                      : 'border-[3px] border-muted-foreground/70',
                  )}
                >
                  {on && <Check className="size-[1.125em]" strokeWidth={2.8} />}
                </span>
              ) : (
                on && (
                  <span
                    aria-hidden="true"
                    className="flex size-10 shrink-0 items-center justify-center rounded-full bg-earth text-foreground dark:bg-action dark:text-action-foreground"
                  >
                    <Check className="size-[1.125em]" strokeWidth={2.8} />
                  </span>
                )
              )}
            </button>
            {!firstVisit && <MoreLink title={key} />}
          </div>
        )
      })}
    </div>
  )
}

// Fine contour lines of the meadow, anchored to the right edge. The yellow is a line,
// never a fill: the one yellow fill of the screen is « Continuer ».
function MeadowLines() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 390 420"
      preserveAspectRatio="xMaxYMid meet"
      className="pointer-events-none absolute inset-0 size-full"
    >
      <path
        d="M410 150 C 340 170, 322 240, 346 300 C 356 326, 380 340, 410 340"
        fill="none"
        className="stroke-meadow-line"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M410 110 C 320 130, 296 230, 326 306 C 340 340, 372 362, 410 366"
        fill="none"
        className="stroke-earth-foreground/25 dark:stroke-earth-foreground/20"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

/**
 * First visit, step 1 (maquettes « Accueil épuré », écran 1): a welcome on a full green field, one
 * button. The field fills the page down to the sticky bar, which is green too.
 * No name in the header (the page shows the logo large).
 */
function Welcome({ onStart, returned }: { onStart: () => void; returned: boolean }) {
  const startRef = useRef<HTMLButtonElement>(null)
  // Back from the title choice: the focus goes to « Commencer » (on the first load nothing is focused)
  useEffect(() => {
    if (returned) startRef.current?.focus({ preventScroll: true })
  }, [returned])
  // The frame clips (overflow-clip) rather than hides: hidden would make it the scroll container and break the sticky bar.
  // The header comes before <main> (landmark), the green field starts at the very top of the page: it is
  // pulled up behind the header (negative margin = the header's height, 4.25rem, 4.5rem from 768 px) and given the same padding back
  return (
    <PageFrame
      className="relative overflow-clip [&_a]:scroll-mb-36 [&_button]:scroll-mb-36"
      header={<AppHeader hideBrand />}
    >
      <div className="relative -mt-[4.25rem] flex grow flex-col bg-earth pt-[4.25rem] text-earth-foreground md:-mt-[4.5rem] md:pt-[4.5rem]">
        <MeadowLines />
        <div className="relative mx-auto flex w-full max-w-[30rem] grow flex-col items-start justify-center gap-4 px-[22px] pb-16 md:max-w-[34rem] md:px-8">
          <BrandSymbol large className="size-[5rem] shrink-0" />
          <h1
            className="max-w-[19rem] text-[2.5rem] leading-[0.98] font-bold tracking-[-0.04em] text-balance md:max-w-[24rem] md:text-[3.25rem]"
          >
            Bienvenue sur Futur Citoyen
          </h1>
          <p className="max-w-[16rem] text-[1.0625rem] leading-[1.4] md:max-w-[24rem]">
            Préparez l'examen civique, gratuitement.
          </p>
          <p className="max-w-[16rem] text-[0.9375rem] leading-snug font-bold text-balance">
            {/* non-breaking space before each dot: a line never starts with a dot */}
            {EXAM_SIZE} questions&nbsp;· {EXAM_MINUTES} minutes&nbsp;· réponses expliquées
          </p>
        </div>
      </div>
      <div
        data-testid="continue-bar"
        className="sticky bottom-0 z-10 bg-earth pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="mx-auto flex w-full max-w-[30rem] flex-col gap-2 px-[22px] md:max-w-[34rem] md:px-8">
          <PillButton ref={startRef} size="lg" onClick={onStart} className="w-full justify-center text-center">
            Commencer
          </PillButton>
          <p className="text-center text-xs text-earth-foreground/80">Site indépendant, non officiel</p>
        </div>
      </div>
    </PageFrame>
  )
}

/** First visit, step 2: the title choice, lightened (no sheet links, no big logo). */
function FirstVisitChoice({ selected, onSelect, onContinue, showError, groupRef, offline, none, onBack }: ChoiceProps & { onBack: () => void }) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  // The focus goes to the heading when this screen is shown (it mounts after the welcome)
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
  }, [])
  return (
    <PageFrame className="relative overflow-clip [&_a]:scroll-mb-36 [&_button]:scroll-mb-36" header={<AppHeader hideBrand />}>
      <div className="mx-auto flex w-full max-w-[30rem] grow flex-col gap-3 px-[22px] pt-0 pb-6 md:max-w-[34rem] md:px-8">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-sm text-[0.9375rem] font-bold hover:underline hover:underline-offset-4"
        >
          <ArrowLeft aria-hidden="true" className="size-[1.1em] shrink-0" strokeWidth={2.4} />
          Retour
        </button>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-[2rem] leading-none font-bold tracking-[-0.04em] text-balance outline-none md:text-[2.5rem]"
        >
          Quel titre préparez-vous ?
        </h1>
        <OfflineNotice offline={offline} none={none} emptyClass="-mt-3" />
        <TitleChoices selected={selected} onSelect={onSelect} firstVisit groupRef={groupRef} />
        <p className="text-sm text-muted-foreground">Vous pourrez changer plus tard.</p>
      </div>
      {/* Action bar: « Continuer » stays on screen whatever the height (maquettes Lp1 / Lp2) */}
      <div
        data-testid="continue-bar"
        className="sticky bottom-0 z-10 border-t border-border bg-background pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="mx-auto w-full max-w-[30rem] px-[22px] md:max-w-[34rem] md:px-8">
          <div role="alert">
            {showError && (
              <p className="mb-2.5 flex items-start gap-2 text-[0.9375rem] leading-snug font-bold text-destructive">
                <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" strokeWidth={2.4} />
                Choisissez d'abord le titre que vous préparez.
              </p>
            )}
          </div>
          <PillButton size="lg" onClick={onContinue} className="w-full justify-center text-center">
            Continuer
          </PillButton>
        </div>
      </div>
    </PageFrame>
  )
}

interface ChoiceProps {
  selected: TargetTitle | null
  onSelect: (t: TargetTitle) => void
  onContinue: () => void
  showError: boolean
  groupRef: React.RefObject<HTMLDivElement | null>
  offline: boolean
  none: boolean
}

/**
 * « Quel titre préparez-vous ? »: the first-visit page when nothing is known about
 * the visitor (no title, no exam, no history), whatever way they arrive; otherwise
 * the change of title, opened from the home page, with « Retour ».
 */
export default function TitreVise() {
  // Same rule as the home page's: nothing chosen, no history, no exam in progress
  const [firstVisit] = useState(() => loadTargetTitle() === null && loadHistory().length === 0 && !hasProgress())
  const navigate = useNavigate()
  const location = useLocation()
  // The unsaved selection is kept in the history entry, so a round trip to a sheet
  // (« En savoir plus », then back) does not lose it
  // First visit: nothing is preselected, the visitor chooses
  const [selected, setSelected] = useState<TargetTitle | null>(() => {
    const kept = (location.state as { selected?: unknown } | null)?.selected
    if (typeof kept === 'string' && (TARGET_TITLES as readonly string[]).includes(kept)) return kept as TargetTitle
    return firstVisit ? null : (loadTargetTitle() ?? 'pluriannuelle')
  })
  const [showError, setShowError] = useState(false)
  // First visit has two screens, told apart by the history entry (so that the phone's back button
  // goes from the choice to the welcome, and a reload on the choice stays on the choice)
  const stateStep = (location.state as { step?: unknown } | null)?.step
  const step: 'welcome' | 'choice' = stateStep === 'choice' ? 'choice' : 'welcome'
  // Every entry of the first visit carries its step: the welcome gets its own at mount
  useEffect(() => {
    if (firstVisit && stateStep === undefined) {
      navigate('.', { replace: true, state: { ...(location.state as object | null), step: 'welcome' } })
    }
  }, [firstVisit, stateStep, navigate, location.state])
  // « Commencer » pressed twice before the page changes must push one entry only
  const started = useRef(false)
  useEffect(() => {
    started.current = false
  }, [step])
  useDocumentTitle(firstVisit && step === 'welcome' ? "Préparez l'examen civique" : 'Quel titre préparez-vous ?')
  // Back on the welcome from the choice (button or back key): the welcome puts the focus on « Commencer »
  const [seen, setSeen] = useState({ step, returned: false })
  if (seen.step !== step) setSeen({ step, returned: seen.step === 'choice' && step === 'welcome' })
  const returned = seen.returned
  const { offline, isAvailable } = useTitleAvailability()
  const none = TARGET_TITLES.every((t) => !isAvailable(t))
  const groupRef = useRef<HTMLDivElement>(null)
  function handleSelect(t: TargetTitle) {
    setShowError(false)
    setSelected(t)
    navigate('.', { replace: true, state: { selected: t, step: firstVisit ? step : undefined } })
  }

  function handleContinue() {
    // Offline, a title chosen while online whose questions are not on the device counts as no choice
    // (the one already saved is kept: it is the one the app already works with)
    const chosen = selected !== null && selected !== loadTargetTitle() && !isAvailable(selected) ? null : selected
    if (chosen === null) {
      // Nothing chosen: say so, stay here, and put the focus on the first title that can be chosen
      setShowError(true)
      groupRef.current?.querySelector<HTMLButtonElement>('button:not([aria-disabled])')?.focus()
      return
    }
    saveTargetTitle(chosen)
    // The first visit is not a page to come back to
    navigate('/', { replace: firstVisit })
  }

  function handleStart() {
    if (started.current) return
    started.current = true
    // A new history entry: the phone's back button comes back to the welcome
    navigate('/titre', { state: { step: 'choice', selected } })
  }

  function handleBack() {
    // Same as the back button when there is an entry to go back to (this page was reached by « Commencer »)
    if (typeof window.history.state?.idx === 'number' && window.history.state.idx > 0) navigate(-1)
    else navigate('/titre', { replace: true, state: { selected } })
  }

  // An entry of the first visit (welcome or choice) reached once a title is saved, e.g. by the back
  // button from the home page: not the change of title, straight to the home page
  if (!firstVisit && (stateStep === 'welcome' || stateStep === 'choice')) return <Navigate to="/" replace />

  if (firstVisit && step === 'welcome') return <Welcome onStart={handleStart} returned={returned} />
  if (firstVisit) {
    return (
      <FirstVisitChoice
        selected={selected}
        onSelect={handleSelect}
        onContinue={handleContinue}
        showError={showError}
        groupRef={groupRef}
        offline={offline}
        none={none}
        onBack={handleBack}
      />
    )
  }

  return (
    <PageFrame className="relative overflow-hidden" background={<OrganicBackground shape="goal" />}>
      <div className="relative mx-auto flex grow w-full max-w-[30rem] flex-col gap-3.5 px-[22px] pt-0 pb-6 md:max-w-[34rem] md:px-8 md:pb-10">
        <BackLink />
        <h1 className="mt-[3.75rem] max-w-[16.25rem] text-[2.25rem] leading-none font-bold tracking-[-0.04em] text-balance md:max-w-none md:text-[3rem]">
          Quel titre préparez-vous ?
        </h1>
        <p className="max-w-[19rem] text-base leading-[1.45] md:max-w-none md:text-[1.0625rem]">
          Les questions officielles ne sont pas les mêmes selon le titre. Vous pourrez changer plus tard.
        </p>
        <OfflineNotice offline={offline} none={none} emptyClass="-mt-3.5" />
        <TitleChoices selected={selected} onSelect={handleSelect} firstVisit={false} groupRef={groupRef} />
        {showError && (
          // Rendered only once the error is there (this page has no alert before): same message as the first visit
          <div role="alert" className="mt-auto">
            <p className="flex items-start gap-2 text-[0.9375rem] leading-snug font-bold text-destructive">
              <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" strokeWidth={2.4} />
              Choisissez d'abord le titre que vous préparez.
            </p>
          </div>
        )}
        <PillButton size="lg" onClick={handleContinue} className={cn('w-full justify-center text-center', !showError && 'mt-auto')}>
          Continuer
        </PillButton>
      </div>
    </PageFrame>
  )
}
