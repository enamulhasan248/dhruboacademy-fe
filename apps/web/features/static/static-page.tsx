import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { Section } from '@/components/kit/sections'

/** W1-29 template (terms, privacy, refund): title, lead, numbered sections from messages (`static.<page>`). */
export function StaticPage({
  page,
  children,
}: {
  page: 'terms' | 'privacy' | 'refund'
  children?: ReactNode
}) {
  const t = useTranslations(`static.${page}`)
  const s = useTranslations('static')
  const sections = (t.raw('sections') as [string, string][]) ?? []
  return (
    <Section narrow>
      <h1 className="page-title page-head pt-4 sm:pt-10">{t('title')}</h1>
      <p className="text-[20px] text-body">{t('lead')}</p>
      <p className="text-[15px] text-muted">{s('updated')}</p>
      {sections.map(([heading, body], i) => (
        <section key={heading} className="flex flex-col gap-2 pt-4">
          <h2 className="text-[24px]">{`${i + 1}. ${heading}`}</h2>
          <p className="max-w-[68ch] text-[17px] leading-relaxed text-body">{body}</p>
        </section>
      ))}
      {children}
    </Section>
  )
}
