import { useLocale } from 'next-intl'
import { useMemo } from 'react'
import { formatDate, formatDuration, formatMoney, formatNumber, formatPercent } from './index'

/** Formatters bound to the current locale (works in server and client components). */
export function useFormat() {
  const locale = useLocale()
  return useMemo(
    () => ({
      money: (v: string | number) => formatMoney(v, locale),
      /** "Free" handled by callers: 0 is a valid price. */
      date: (v: string | Date) => formatDate(v, locale),
      dateTime: (v: string | Date) => formatDate(v, locale, 'dateTime'),
      number: formatNumber,
      percent: formatPercent,
      duration: formatDuration,
    }),
    [locale],
  )
}
