import { currentMotion } from '@/lib/motion'

/**
 * Page transitions (View Transitions API, variant B: the content slides, the
 * background shapes cross-fade in place, the header stays put).
 *
 * Depth of a page in the journey: -1 = welcome of the first visit, 0 = title choice (`/titre`), 1 = home,
 * 2 = side pages (revision, rules, legal notice), 3 = exam and exam detail.
 * Going deeper slides the old page to the left; going up, the other way round.
 */
export type TransitionDirection = 'forward' | 'back'

/**
 * What the transition compares: the path, except for the two screens of the first visit,
 * which share `/titre` and are told apart by the `step` of the history entry
 * (`/titre:welcome`, `/titre:choice`).
 */
export function screenOf(location: { pathname: string; state?: unknown }): string {
  if (location.pathname !== '/titre') return location.pathname
  const step = (location.state as { step?: unknown } | null)?.step
  return step === 'welcome' || step === 'choice' ? `/titre:${step}` : '/titre'
}

/**
 * An entry of the first visit reached when it is over (a title is saved, e.g. the browser's back
 * from the home page): the page redirects to the home page, so it is never shown nor animated.
 */
export function isStaleFirstVisitEntry(location: { pathname: string; state?: unknown }, firstVisit: boolean): boolean {
  return !firstVisit && screenOf(location).startsWith('/titre:')
}

export function pageDepth(pathname: string): number {
  if (pathname === '/titre:welcome') return -1
  if (pathname === '/titre' || pathname === '/titre:choice') return 0
  if (pathname === '/') return 1
  if (pathname === '/examen' || pathname.startsWith('/examen/')) return 3
  return 2
}

/** Same depth: a push goes forward, a browser back/forward (POP) goes back. */
export function transitionDirection(
  from: string,
  to: string,
  navigationType: 'PUSH' | 'POP' | 'REPLACE',
): TransitionDirection {
  const a = pageDepth(from)
  const b = pageDepth(to)
  return b < a || (b === a && navigationType === 'POP') ? 'back' : 'forward'
}

/** iPhone / iPad Safari (iPadOS reports itself as a Mac with touch points). */
function isIosWebKit(): boolean {
  if (typeof navigator === 'undefined') return false
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

let inAppBack = false

/**
 * Call right before the app itself goes back (`navigate(-1)` from a "Retour" button):
 * that POP is not the browser's back gesture, so it must animate even on iOS.
 * The mark is consumed by the next navigation decision.
 */
export function markInAppBack(): void {
  inAppBack = true
}

/**
 * Whether a change of location gets a transition: only to another path (not between
 * two exam questions), with animations on, with the API available, and never on a
 * browser back/forward on iOS (unless the app marked it with `markInAppBack`), where the swipe-back gesture already animates.
 */
export function shouldAnimateNavigation(
  from: string,
  to: string,
  navigationType: 'PUSH' | 'POP' | 'REPLACE',
): boolean {
  const markedBack = inAppBack
  inAppBack = false
  if (from === to) return false
  // Replacing an entry without changing page (the welcome's step, the kept selection): no transition
  if (navigationType === 'REPLACE' && from.split(':')[0] === to.split(':')[0]) return false
  if (currentMotion() === 'off') return false
  if (typeof document.startViewTransition !== 'function') return false
  if (navigationType === 'POP' && !markedBack && isIosWebKit()) return false
  return true
}
