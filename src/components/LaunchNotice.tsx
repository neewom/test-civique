import { GiftSymbol } from '@/components/BrandLogo'
import { LAUNCH_FREE_DETAIL, LAUNCH_FREE_HEADLINE } from '@/lib/launch-message'
import { cn } from '@/lib/utils'

/** The « free during the launch » message: gift symbol, headline and detail on two lines (home, above the legal link). */
export function LaunchNotice({ className }: { className?: string }) {
  return (
    <p
      data-testid="launch-notice"
      className={cn('flex max-w-[24rem] items-start gap-2 text-[0.8125rem] leading-snug', className)}
    >
      <GiftSymbol className="mt-px size-4 shrink-0" />
      <span>
        <strong className="block font-bold">{LAUNCH_FREE_HEADLINE}</strong>{' '}
        <span className="block">{LAUNCH_FREE_DETAIL}</span>
      </span>
    </p>
  )
}
