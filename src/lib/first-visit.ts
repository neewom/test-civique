import { hasProgress } from '@/lib/exam-types'
import { loadHistory } from '@/lib/history'
import { loadTargetTitle } from '@/lib/target-title'

/** Nothing is known about the visitor: no title chosen, no history, no exam in progress. */
export function isFirstVisit(): boolean {
  return loadTargetTitle() === null && loadHistory().length === 0 && !hasProgress()
}
