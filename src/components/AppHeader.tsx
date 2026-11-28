import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { SlidersHorizontal } from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'
import { saveMotion } from '@/lib/motion'
import { useMotion } from '@/lib/use-motion'
import { useTheme } from '@/lib/theme-context'
import { isFirstVisit } from '@/lib/first-visit'
import { DEFAULT_TITLE, loadTargetTitle, TARGET_TITLE_LABELS, type TitleKey } from '@/lib/target-title'
import { cn } from '@/lib/utils'

/** Two-choice setting: a label and two pills (the pressed one is the current choice). */
function Setting({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: [string, string]
  value: 0 | 1
  onChange: (v: 0 | 1) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1.5">
      <p className="text-[0.8125rem] font-bold text-muted-foreground" aria-hidden="true">
        {label}
      </p>
      <div className="flex flex-wrap gap-1 rounded-[1.375rem] bg-muted p-1">
        {options.map((option, i) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === i}
            onClick={() => onChange(i as 0 | 1)}
            className={cn(
              'min-h-11 flex-auto rounded-full px-3 text-[0.9375rem] font-bold whitespace-nowrap transition-colors',
              value === i
                ? // Forced colours (Windows high contrast) drop the background: the choice stays visible
                  'bg-earth text-earth-foreground forced-colors:bg-[Highlight] forced-colors:text-[HighlightText] forced-colors:[forced-color-adjust:none]'
                : 'text-muted-foreground hover:text-foreground forced-colors:border forced-colors:border-[ButtonText]',
            )}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Content of the « Réglages » panel: target title, theme and animations. */
function DisplaySettings({ withTitle }: { withTitle: boolean }) {
  const { theme, toggle } = useTheme()
  const motion = useMotion()
  // Effective title, as on the home page; none on a first visit. Not offered during the exam (thin
  // header): « Changer » would leave the exam without asking.
  const [title] = useState<TitleKey | null>(() =>
    !withTitle || isFirstVisit() ? null : (loadTargetTitle() ?? DEFAULT_TITLE),
  )
  return (
    <>
      <p className="text-[1.0625rem] font-bold">Réglages</p>
      {title && (
        <div className="flex flex-col gap-1.5">
          <p className="text-[0.8125rem] font-bold text-muted-foreground">Titre visé</p>
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <span className="min-w-0 grow basis-32 leading-snug font-bold">{TARGET_TITLE_LABELS[title]}</span>
            <Link
              to="/titre"
              className="inline-flex min-h-11 shrink-0 items-center rounded-sm px-1 text-[0.9375rem] font-bold underline underline-offset-4"
            >
              Changer
            </Link>
          </div>
        </div>
      )}
      <Setting
        label="Thème"
        options={['Clair', 'Sombre']}
        value={theme === 'dark' ? 1 : 0}
        onChange={(v) => (v === 1) !== (theme === 'dark') && toggle()}
      />
      <Setting
        label="Animations"
        options={['Activées', 'Désactivées']}
        value={motion === 'on' ? 0 : 1}
        onChange={(v) => saveMotion(v === 0 ? 'on' : 'off')}
      />
    </>
  )
}

/** « Réglages » button and its small panel. */
function DisplayMenu({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()

  useEffect(() => {
    if (!open) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    function onPointerDown(e: PointerEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    // Focus lands on the first setting
    wrapRef.current?.querySelector<HTMLButtonElement>('[role=group] button')?.focus()
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open])

  return (
    <div
      ref={wrapRef}
      className="relative"
      onBlur={(e) => {
        // Keyboard focus left the button and the panel: close it (a hidden focus is a trap)
        const next = e.relatedTarget as Node | null
        if (open && next && !e.currentTarget.contains(next)) setOpen(false)
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label="Réglages"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'flex shrink-0 items-center justify-center rounded-full text-card-foreground transition-colors hover:bg-muted',
          // Compact (exam): 36 px drawn, the touch area stays 44 px through the pseudo-element
          compact ? "relative size-9 after:absolute after:-inset-1 after:content-['']" : 'size-11',
          open ? 'bg-muted' : 'bg-card',
        )}
      >
        <SlidersHorizontal aria-hidden="true" className={compact ? 'size-4' : 'size-5'} strokeWidth={2.2} />
      </button>
      {open && (
        <div
          id={panelId}
          role="group"
          aria-label="Réglages"
          className="absolute top-[calc(100%+0.5rem)] right-0 z-50 flex w-[min(17.5rem,calc(100vw-2.75rem))] flex-col gap-4 rounded-[1.5rem] bg-card p-4 text-card-foreground shadow-[0_6px_28px_rgba(44,46,42,0.18)] ring-1 ring-border dark:shadow-[0_6px_28px_rgba(0,0,0,0.5)] forced-colors:border forced-colors:border-[CanvasText]"
        >
          <DisplaySettings withTitle={!compact} />
        </div>
      )}
    </div>
  )
}

interface AppHeaderProps {
  /** Thin variant (exam): smaller logo and tighter spacing, the question keeps the room */
  thin?: boolean
  /** Hides the logo and name (first visit: the page shows them large); only « Réglages » stays */
  hideBrand?: boolean
  /** The logo asks for confirmation instead of leaving (exam in progress) */
  onLogoClick?: () => void
}

/**
 * Permanent header, on every page, rendered by `PageFrame` before <main> (outside the page's
 * column): same maximum width, gutters and position everywhere, whatever the page grid, so the
 * logo and the « Réglages » button never move from one page to the next. Holds the
 * logo (a link to the home page) and the « Réglages » button (target title, theme, animations).
 */
export function AppHeader({ thin = false, hideBrand = false, onLogoClick }: AppHeaderProps) {
  const logoClass = cn(
    'inline-flex min-h-11 min-w-0 items-center rounded-sm font-bold no-underline',
    thin ? 'text-base' : 'text-xl',
  )
  return (
    <div
      className={cn(
        'relative z-40 mx-auto w-full max-w-[62rem] px-[22px] md:px-8 lg:px-10',
        thin ? 'pt-1' : 'pt-3 pb-3 md:pt-4',
      )}
    >
      <header
        data-app-header
        className={cn('flex w-full items-center gap-3', hideBrand ? 'justify-end' : 'justify-between')}
      >
        {hideBrand ? null : onLogoClick ? (
          <button
            type="button"
            onClick={onLogoClick}
            aria-label="Futur Citoyen, retour à l'accueil"
            className={logoClass}
          >
            <BrandLogo />
          </button>
        ) : (
          <Link to="/" className={logoClass}>
            <BrandLogo />
          </Link>
        )}
        <DisplayMenu compact={thin} />
      </header>
    </div>
  )
}
