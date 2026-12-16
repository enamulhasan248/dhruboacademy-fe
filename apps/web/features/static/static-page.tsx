import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { Section } from '@/components/kit/sections'

/** W1-27…29 template: title, lead, numbered sections from messages (`static.<page>`). */
export function StaticPage({
  page,
  children,
}: {
  page: 'about' | 'terms' | 'privacy' | 'refund'
  children?: ReactNode
}) {
  const t = useTranslations(`static.${page}`)
  const s = useTranslations('static')
  const sections = (t.raw('sections') as [string, string][]) ?? []
  return (
    <Section narrow>
      <h1 className="text-[32px] sm:text-[44px]">{t('title')}</h1>
      <p className="text-lg">{t('lead')}</p>
      {page !== 'about' && <p className="text-xs text-muted">{s('updated')}</p>}
      {sections.map(([heading, body], i) => (
        <section key={heading} className="flex flex-col gap-2">
          <h2 className="text-lg">{page === 'about' ? heading : `${i + 1}. ${heading}`}</h2>
          <p className="leading-relaxed">{body}</p>
        </section>
      ))}
      {children}
    </Section>
  )
}
