'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useState, type ReactNode } from 'react'
import { Button } from './button'
import { Icon } from './icon'

// Avatar grounds and chart bars: the star colours of the subjects.
export const PALETTE = ['bg-amber', 'bg-azure', 'bg-leaf', 'bg-coral', 'bg-cream'] as const
const hash = (s: string) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0)
export const paletteFor = (s: string) => PALETTE[hash(s) % PALETTE.length]

/** Small quiet label over a value. */
export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={`text-[13px] font-medium text-muted ${className ?? ''}`}>{children}</div>
}

/** Prototype `tag`. */
export function Tag({
  children,
  color,
  className,
}: {
  children: ReactNode
  color?: string
  className?: string
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-[3px] text-xs leading-snug font-semibold whitespace-nowrap text-ink ${color ?? 'bg-surface'} ${className ?? ''}`}
    >
      {children}
    </span>
  )
}

// Prototype `SC`: mint = done/good, yellow = waiting, orange = attention, red = failed, blue = neutral info.
const STATUS_COLOR: Record<string, string> = {}
const put = (color: string, keys: string) =>
  keys.split(' ').forEach((k) => (STATUS_COLOR[k] = color))
put(
  'bg-mint',
  'PAID PUBLISHED READY ACTIVE VALIDATED COMPLETED VERIFIED RESTORED LIVE TEACHER VISIBLE PASSED OK',
)
put(
  'bg-yellow',
  'PENDING PROCESSING INITIATED PENDING_UPLOAD ON_HOLD REQUESTED IN_PROGRESS PLATFORM_ADMIN COURSE_ADMIN WAITING DELAYED PAUSED NEW',
)
put(
  'bg-orange',
  'PARTIALLY_REFUNDED UNPUBLISHED DUPLICATE EXPIRED SUSPENDED REVOKED MANUAL MANUAL_GRANT HAS_DRAFT HIDDEN ABANDONED',
)
put('bg-red', 'FAILED CANCELLED DEACTIVATED REJECTED REFUSED DECLINED NOT_PASSED DELETED')
put('bg-blue', 'REFUNDED DRAFT FREE PURCHASE STUDENT SUBMITTED GATEWAY')

/** Status badge for any DB enum value; label from `status.<VALUE>`. */
export function StatusBadge({ status }: { status: string }) {
  const t = useTranslations('status')
  const key = status as Parameters<typeof t>[0]
  return <Tag color={STATUS_COLOR[status] ?? 'bg-surface'}>{t.has(key) ? t(key) : status}</Tag>
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => [...w][0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

/** Round photo, or initials on a star colour. */
export function Avatar({
  name,
  url,
  size = 40,
}: {
  name: string
  url?: string | null
  size?: number
}) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.38) }
  if (url)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- API image redirect, not a static asset
      <img src={url} alt="" style={style} className="shrink-0 rounded-full object-cover" />
    )
  return (
    <span
      aria-hidden
      style={style}
      className={`flex shrink-0 items-center justify-center rounded-full font-bold text-white ${paletteFor(name)}`}
    >
      {initials(name)}
    </span>
  )
}

/** Prototype `pbar` + `prog`. */
export function ProgressBar({
  percent,
  label,
  color = 'bg-cta',
}: {
  percent: number
  label?: ReactNode
  color?: string
}) {
  const t = useTranslations('learn')
  const p = Math.max(0, Math.min(100, Math.round(percent)))
  // Grows from 0 on first paint (prototype BarC).
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const f = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(f)
  }, [])
  return (
    <div className="flex items-center gap-2.5">
      <div
        role="progressbar"
        aria-label={t('progress', { n: p })}
        aria-valuenow={p}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 min-w-10 flex-1 overflow-hidden rounded-full bg-glow/55"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-1000 ease-out-soft ${color}`}
          style={{ width: `${shown ? p : 0}%` }}
        />
      </div>
      <span className="text-xs font-semibold whitespace-nowrap">
        {p}%{label ? ` · ${label}` : ''}
      </span>
    </div>
  )
}

export function Card({
  children,
  className,
  as: As = 'div',
}: {
  children: ReactNode
  className?: string
  as?: 'div' | 'section' | 'article' | 'li'
}) {
  return (
    <As className={`flex min-w-0 flex-col gap-3 glass p-[22px] ${className ?? ''}`}>{children}</As>
  )
}

type Tone = 'info' | 'warning' | 'error' | 'success' | 'neutral'
const TONES: Record<Tone, string> = {
  info: 'bg-blue text-ink',
  warning: 'bg-yellow text-ink',
  error: 'bg-red text-ink',
  success: 'bg-mint text-ink',
  neutral: 'bg-glass text-ink',
}

/** Prototype `banner`: page-level message with optional actions. */
export function Banner({
  tone = 'warning',
  children,
  actions,
}: {
  tone?: Tone
  children: ReactNode
  actions?: ReactNode
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex animate-fade-in flex-wrap items-center gap-3 rounded-[14px] border border-glass-edge px-4 py-3 text-sm font-medium ${TONES[tone]}`}
    >
      <Icon name={tone === 'error' || tone === 'warning' ? 'alert' : 'check'} />
      <div className="min-w-40 flex-1">{children}</div>
      {actions}
    </div>
  )
}

/** Prototype `skel`. */
export function Skeleton({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={`flex flex-col gap-2.5 ${className ?? ''}`} aria-hidden>
      {Array.from({ length: lines }, (_, i) => (
        <div
          key={i}
          className={`animate-shimmer rounded-lg bg-[linear-gradient(90deg,var(--color-skeleton)_25%,var(--color-glass-hover)_50%,var(--color-skeleton)_75%)] bg-[length:200%_100%] ${i ? 'h-3.5' : 'h-[22px]'} ${i % 3 === 2 ? 'w-3/5' : 'w-full'}`}
        />
      ))}
    </div>
  )
}

export function PageSkeleton() {
  const t = useTranslations('common')
  return (
    <div className="flex flex-col gap-6" role="status" aria-label={t('loading')}>
      <Skeleton lines={2} className="max-w-md" />
      <Skeleton lines={5} />
    </div>
  )
}

/** Prototype `empty`. */
export function EmptyState({
  title,
  body,
  action,
}: {
  title: ReactNode
  body?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex animate-fade-in flex-col items-start gap-3 glass px-7 py-8 sm:px-12 sm:py-12">
      <div
        className="flex size-14 items-center justify-center rounded-2xl bg-surface text-accent"
        aria-hidden
      >
        <Icon name="book" size={26} />
      </div>
      <h3 className="text-lg sm:text-[19px]">{title}</h3>
      {body && <p className="max-w-[420px] text-sm text-muted">{body}</p>}
      {action}
    </div>
  )
}

/** Error + retry (Brief §2.5). Shows the translated message for API errors. */
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const t = useTranslations('common')
  return (
    <div
      className="flex animate-fade-in flex-col items-start gap-3 glass px-7 py-8 sm:px-12"
      role="alert"
    >
      <div
        className="flex size-14 items-center justify-center rounded-2xl bg-red text-error"
        aria-hidden
      >
        <Icon name="alert" size={26} />
      </div>
      <h3 className="text-lg sm:text-[19px]">{t('errorTitle')}</h3>
      <p className="max-w-[420px] text-sm text-muted">{message}</p>
      {onRetry && (
        <Button size="sm" onClick={onRetry}>
          {t('retry')}
        </Button>
      )}
    </div>
  )
}

/** Prototype `sidehead`: page title, optional subtitle, actions on the right. */
export function PageHeader({
  title,
  sub,
  actions,
}: {
  title: ReactNode
  sub?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-[28px] text-balance sm:text-[38px]">{title}</h1>
        {sub && <p className="text-base text-body">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

/** Prototype `kpi` tile. */
export function Kpi({
  label,
  value,
  delta,
  invert,
}: {
  label: ReactNode
  value: ReactNode
  /** Change vs previous period in percent; null hides it. */
  delta?: number | null
  /** Lower is better (e.g. failure rate). */
  invert?: boolean
}) {
  const t = useTranslations('common')
  const bad = delta != null && (invert ? delta > 0 : delta < 0)
  return (
    <div className="flex min-w-0 flex-col justify-between gap-3 glass p-5">
      <Label>{label}</Label>
      <div className="text-[28px] leading-none font-bold tracking-tight sm:text-[38px]">
        {value}
      </div>
      {delta != null && (
        <div className={`text-xs font-bold ${bad ? 'text-error' : 'text-ok'}`}>
          {delta > 0 ? '+' : ''}
          {Math.round(delta * 10) / 10}% {t('vsPrevious')}
        </div>
      )}
    </div>
  )
}
