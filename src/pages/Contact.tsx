import { useEffect, useRef, useState } from 'react'
import { Copy, ExternalLink, Mail } from 'lucide-react'
import { PageFrame } from '@/components/PageFrame'
import { BackLink } from '@/components/BackLink'
import { OrganicBackground } from '@/components/OrganicBackground'
import { buttonVariants } from '@/components/ui/button'
import {
  CONTACT_ADDRESS_LABEL,
  CONTACT_EMAIL,
  CONTACT_INTRO,
  CONTACT_REPLY,
  CONTACT_TOPICS,
  FILE_QUESTION,
  mailtoFor,
} from '@/lib/contact'
import { useRouteTitle } from '@/lib/use-document-title'
import { cn } from '@/lib/utils'

const cardClass = 'flex flex-col gap-3 rounded-[1.75rem] bg-card p-[1.125rem] text-card-foreground'

/** « Nous contacter » (maquettes Ct1 to Ct4): mailto links by topic, no form, nothing collected. */
export default function Contact() {
  useRouteTitle('/contact')
  const [copied, setCopied] = useState(false)
  const addressRef = useRef<HTMLAnchorElement>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  async function copyAddress() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('no clipboard')
      await navigator.clipboard.writeText(CONTACT_EMAIL)
      setCopied(true)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setCopied(false), 3000)
    } catch {
      // Copy impossible: select the address so that the visitor can copy it by hand
      const node = addressRef.current
      const selection = window.getSelection()
      if (node && selection) {
        const range = document.createRange()
        range.selectNodeContents(node)
        selection.removeAllRanges()
        selection.addRange(range)
      }
    }
  }

  return (
    <PageFrame className="relative overflow-hidden" background={<OrganicBackground shape="info" />}>
      <div className="relative mx-auto flex w-full max-w-[30rem] flex-col gap-3.5 px-[22px] pt-0 pb-8 md:max-w-[36rem] md:px-8 md:pb-10">
        <BackLink>Mon parcours</BackLink>
        <h1 className="mt-4 text-[2.125rem] leading-none font-bold tracking-[-0.04em] text-balance md:text-[3rem]">
          Nous contacter
        </h1>
        <p className="mt-[max(5.5rem,calc(70vw_-_160px))] md:mt-[7rem] text-base leading-snug md:text-[1.0625rem]">{CONTACT_INTRO}</p>

        <ul className="flex flex-col gap-3.5">
          {CONTACT_TOPICS.map((t) => (
            <li key={t.title}>
              <section aria-label={t.title} className={cardClass}>
                <div className="flex flex-col gap-1">
                  <h2 className="text-[1.125rem] leading-tight font-bold">{t.title}</h2>
                  <p className="text-[0.9375rem] leading-snug md:text-base">{t.description}</p>
                </div>
                <a
                  href={mailtoFor(t.subject)}
                  className={cn(buttonVariants({ variant: 'pill-ink', size: 'pill' }), 'justify-between no-underline')}
                >
                  <span className="min-w-0">{t.button}</span>
                  <Mail aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.2} />
                </a>
              </section>
            </li>
          ))}
        </ul>

        <section aria-label={FILE_QUESTION.title} className={cardClass}>
          <div className="flex flex-col gap-1">
            <h2 className="text-[1.125rem] leading-tight font-bold">{FILE_QUESTION.title}</h2>
            <p className="text-[0.9375rem] leading-snug md:text-base">{FILE_QUESTION.description}</p>
          </div>
          <div className="flex flex-col gap-2">
            {FILE_QUESTION.links.map((l) => (
              <a
                key={l.url}
                href={l.url}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ variant: 'pill-ink', size: 'pill' }),
                  'justify-between bg-background text-foreground no-underline hover:bg-muted',
                )}
              >
                <span className="min-w-0">
                  {l.label}
                  <span className="sr-only"> (nouvel onglet)</span>
                </span>
                <ExternalLink aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.2} />
              </a>
            ))}
          </div>
        </section>

        <div className="flex flex-col items-start gap-1 text-[0.9375rem] leading-snug md:text-base">
          <p>{CONTACT_ADDRESS_LABEL}</p>
          <a
            ref={addressRef}
            href={`mailto:${CONTACT_EMAIL}`}
            className="inline-flex min-h-11 items-center rounded-sm text-[1.0625rem] font-bold break-all underline underline-offset-4"
          >
            {CONTACT_EMAIL}
          </a>
          <button
            type="button"
            onClick={copyAddress}
            className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 font-bold"
          >
            <Copy aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.2} />
            {copied ? 'Adresse copiée' : "Copier l'adresse"}
          </button>
          <span role="status" className="sr-only">
            {copied ? 'Adresse copiée' : ''}
          </span>
          <p className="mt-1">{CONTACT_REPLY}</p>
        </div>
      </div>
    </PageFrame>
  )
}
