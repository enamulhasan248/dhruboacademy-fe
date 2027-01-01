import type { AppLocale } from '@/i18n/routing'

export const TIME_ZONE = 'Asia/Dhaka'

// Western digits and en-US grouping (Brief Q11 default; prototype `M()`). English only since 2026-12-18;
// `locale` stays in the signatures so a language can come back without touching every caller.
const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

/** API money is a DECIMAL string ("1500.00"); show "BDT 1,500". */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function formatMoney(amount: string | number, locale: AppLocale): string {
  const value = typeof amount === 'string' ? Number(amount) : amount
  if (!Number.isFinite(value)) throw new RangeError(`Invalid money amount: ${amount}`)
  const sign = value < 0 ? '-' : ''
  return `${sign}BDT ${numberFormat.format(Math.abs(value))}`
}

export function formatNumber(value: number): string {
  return numberFormat.format(value)
}

export function formatPercent(value: number): string {
  return `${numberFormat.format(Math.round(value * 10) / 10)}%`
}

type DateStyle = 'date' | 'dateTime' | 'time'
const DATE_OPTIONS: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  date: { dateStyle: 'medium' },
  dateTime: { dateStyle: 'medium', timeStyle: 'short' },
  time: { timeStyle: 'short' },
}

/** API datetimes are UTC ISO strings; always shown in Asia/Dhaka. */
export function formatDate(
  iso: string | Date,
  locale: AppLocale,
  style: DateStyle = 'date',
): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso
  if (Number.isNaN(date.getTime())) throw new RangeError(`Invalid date: ${iso}`)
  return new Intl.DateTimeFormat('en-GB', {
    ...DATE_OPTIONS[style],
    timeZone: TIME_ZONE,
  }).format(date)
}

/** "12:05" / "1:02:03" for video durations and resume points. */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}
