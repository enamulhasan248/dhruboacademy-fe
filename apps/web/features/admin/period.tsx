'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import type { Period } from '@/lib/api/endpoints/admin'
import { Segmented, TextField } from '@/components/ui/form'

/** YYYY-MM-DD of a date in Asia/Dhaka (the API's reporting days). */
export const dhakaDay = (d: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(d)
const daysAgo = (n: number) => dhakaDay(new Date(Date.now() - n * 86400_000))

type Range = 'today' | '7' | '30' | '90' | 'custom'

/** W3-01 date range: today, 7, 30, 90 days, or custom. */
export function usePeriod(initial: Range = '30') {
  const [range, setRange] = useState<Range>(initial)
  const [from, setFrom] = useState(daysAgo(29))
  const [to, setTo] = useState(daysAgo(0))
  const period: Period =
    range === 'custom'
      ? { from, to }
      : range === 'today'
        ? { from: daysAgo(0), to: daysAgo(0) }
        : { from: daysAgo(Number(range) - 1), to: daysAgo(0) }
  return { period, range, setRange, from, setFrom, to, setTo }
}

export function PeriodPicker({ p }: { p: ReturnType<typeof usePeriod> }) {
  const t = useTranslations('admin.period')
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Segmented
        label={t('label')}
        value={p.range}
        onChange={p.setRange}
        options={[
          ['today', t('today')],
          ['7', t('days', { n: 7 })],
          ['30', t('days', { n: 30 })],
          ['90', t('days', { n: 90 })],
          ['custom', t('custom')],
        ]}
      />
      {p.range === 'custom' && (
        <>
          <TextField
            wrap="w-40"
            type="date"
            label={t('from')}
            value={p.from}
            max={p.to}
            onChange={(e) => p.setFrom(e.target.value)}
          />
          <TextField
            wrap="w-40"
            type="date"
            label={t('to')}
            value={p.to}
            min={p.from}
            onChange={(e) => p.setTo(e.target.value)}
          />
        </>
      )}
    </div>
  )
}

/** % change vs the previous period; null when there was nothing before. */
export const delta = (now: number, before: number) =>
  before ? ((now - before) / before) * 100 : null
