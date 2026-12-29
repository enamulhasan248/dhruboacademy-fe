'use client'

import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { Section } from '@/components/kit/sections'
import { useFacts } from '@/lib/facts'

/** W1-29 template (terms, privacy, refund): title, lead, numbered sections from messages (`static.<page>`); the refund period is a setting. */
export function StaticPage({
  page,
  children,
}: {
  page: 'terms' | 'privacy' | 'refund'
  children?: ReactNode
}) {
  const t = useTranslations(`static.${page}`)
  const s = useTranslations('static')
  const c = useTranslations('common')
  const facts = useFacts()
  const days = page === 'refund' ? facts?.refundDays : undefined
  const lead = days ? c('refundWithin', { days }) : days === 0 ? s('refund.none') : t('lead')
  const sections = days === 0 ? [] : (t.raw('sections') as [string, string][])
  return (
    <Section narrow>
      <h1 className="page-title page-head pt-4 sm:pt-10">{t('title')}</h1>
      <p className="text-xl text-body">{lead}</p>
      <p className="text-base text-muted">{s('updated')}</p>
      {sections.map(([heading, body], i) => (
        <section key={heading} className="flex flex-col gap-2 pt-4">
          <h2 className="text-2xl">{`${i + 1}. ${heading}`}</h2>
          <p className="max-w-[68ch] text-lg leading-relaxed text-body">{body}</p>
        </section>
      ))}
      {children}
    </Section>
  )
}
