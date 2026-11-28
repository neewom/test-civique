import { ArrowRight, Check, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { isPassed } from '@/lib/exam'
import type { HistoryEntry } from '@/lib/history'
import { Fraction } from '@/components/Fraction'
import { cn } from '@/lib/utils'

export function RecentExam({ entry }: { entry: HistoryEntry }) {
  const passed = isPassed(entry.score, entry.total)
  const d = new Date(entry.date)
  const dateLabel = d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
  const timeLabel = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

  const content = (
    <>
      <span className="flex min-w-0 flex-col">
        <span className="font-bold">
          {dateLabel}
          <span className="font-normal text-muted-foreground"> · {timeLabel}</span>
        </span>
        <span className="flex flex-wrap items-center gap-x-2 text-[0.9375rem]">
          <span className="font-bold tabular-nums">
            <Fraction value={entry.score} total={entry.total} />
          </span>
          <span className="inline-flex items-center gap-1">
            <span
              aria-hidden="true"
              className={cn(
                'flex size-5 shrink-0 items-center justify-center rounded-full',
                passed ? 'bg-action text-action-foreground' : 'bg-muted text-foreground',
              )}
            >
              {passed ? (
                <Check className="size-3" strokeWidth={3} />
              ) : (
                <ArrowRight className="size-3" strokeWidth={3} />
              )}
            </span>
            {passed ? 'Réussi' : 'Pas encore réussi'}
          </span>
        </span>
      </span>
      {entry.id && <ChevronRight aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.4} />}
    </>
  )

  const boxClass = 'flex min-h-16 items-center justify-between gap-3 rounded-xl bg-card px-4 py-3 text-card-foreground'

  return (
    <li>
      {entry.id ? (
        <Link to={`/examen/${entry.id}`} className={cn(boxClass, 'no-underline transition-colors hover:bg-muted')}>
          {content}
        </Link>
      ) : (
        <div className={boxClass}>{content}</div>
      )}
    </li>
  )
}
