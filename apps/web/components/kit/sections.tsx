import type { ReactNode } from 'react'
import { Icon } from '@/components/ui/icon'

/** Prototype `sec`: full-width band with a centred column; `top` tightens the gap to the band above. */
export function Section({
  children,
  top,
  tone,
  narrow,
  id,
  className,
}: {
  children: ReactNode
  top?: boolean
  tone?: string
  narrow?: boolean
  id?: string
  className?: string
}) {
  return (
    <section
      id={id}
      className={`scroll-mt-24 px-4 py-7 sm:px-8 sm:py-11 ${top ? 'pt-3! sm:pt-3!' : ''} ${tone ?? ''} ${className ?? ''}`}
    >
      <div className={`mx-auto flex flex-col gap-6 ${narrow ? 'max-w-[820px]' : 'max-w-[1080px]'}`}>
        {children}
      </div>
    </section>
  )
}

/** Prototype `pg`: page body inside app shells. */
export function PageBody({ children, narrow }: { children: ReactNode; narrow?: boolean }) {
  return (
    <div
      className={`mx-auto flex w-full flex-col gap-5 px-4 py-5 sm:px-8 sm:py-7 ${narrow ? 'max-w-3xl' : ''}`}
    >
      {children}
    </div>
  )
}

const STEP_ICONS = ['layers', 'cash', 'clock'] as const

/** Prototype `steps`: glass cards with a big number and an icon chip. */
export function Steps({ steps }: { steps: [string, string][] }) {
  return (
    <ol className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {steps.map(([title, body], i) => (
        <li
          key={title}
          className="flex animate-fade-in flex-col gap-2.5 glass p-5 lift"
          style={{ animationDelay: `${i * 90}ms` }}
        >
          <div className="flex items-start justify-between">
            <div
              className="text-[30px] leading-none font-bold tracking-tight text-muted"
              aria-hidden
            >
              0{i + 1}
            </div>
            <span className="flex size-8 items-center justify-center rounded-[9px] bg-surface/90 text-body">
              <Icon name={STEP_ICONS[i % 3]} size={17} />
            </span>
          </div>
          <h3 className="text-[19px]">{title}</h3>
          <p className="text-[13px] text-muted">{body}</p>
        </li>
      ))}
    </ol>
  )
}

/** Prototype `acc` FAQ as native disclosure widgets. */
export function Faq({ items }: { items: [string, ReactNode][] }) {
  return (
    <div className="glass px-5 sm:px-6">
      {items.map(([q, a], i) => (
        <details key={q} open={i === 0} className="group border-b border-line last:border-b-0">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-4 font-semibold [&::-webkit-details-marker]:hidden">
            {q}
            <Icon
              name="down"
              className="transition-transform duration-300 ease-out-soft group-open:rotate-180"
            />
          </summary>
          <div className="pb-4 text-[15px] text-body">{a}</div>
        </details>
      ))}
    </div>
  )
}

/** Prototype `ctaBar`: a wide frosted strip with a line of copy and one action. */
export function CtaBar({ title, action }: { title: ReactNode; action: ReactNode }) {
  return (
    <div className="flex animate-fade-in flex-wrap items-center justify-between gap-4 glass bg-[linear-gradient(100deg,rgb(255_255_255/.72),rgb(186_230_253/.5))]! dark:bg-[linear-gradient(100deg,rgb(14_22_20/.8),rgb(16_185_129/.14))]! p-[18px] sm:pl-[26px]">
      <div className="text-lg font-semibold tracking-[-.01em] sm:text-[22px]">{title}</div>
      {action}
    </div>
  )
}

/** Prototype `kicker`: small pill label above a heading, with a dot (glowing in dark mode). */
export function Kicker({
  children,
  upper = true,
  darkOnly,
  className,
}: {
  children: ReactNode
  upper?: boolean
  /** Shown in dark mode only (the light boards have no kicker there). */
  darkOnly?: boolean
  className?: string
}) {
  return (
    <span
      className={`${darkOnly ? 'hidden dark:inline-flex' : 'inline-flex'} items-center gap-2 self-start rounded-full border border-line bg-chip px-3.5 py-1.5 text-xs font-semibold text-body backdrop-blur-md dark:border-[rgb(52_211_153/0.3)] dark:bg-[rgb(16_185_129/0.08)] dark:text-accent [:lang(bn)_&]:tracking-normal ${upper ? 'tracking-[.06em] uppercase' : ''} ${className ?? ''}`}
    >
      <span
        aria-hidden
        className="size-[7px] rounded-full bg-muted dark:bg-[#34d399] dark:shadow-[0_0_8px_#34d399]"
      />
      {children}
    </span>
  )
}

/** Prototype `secHead`: centred heading with an optional kicker (dark mode only) and a subline. */
export function SectionHead({
  kicker,
  title,
  sub,
}: {
  kicker?: ReactNode
  title: ReactNode
  sub?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-2.5 text-center">
      {kicker && (
        <Kicker darkOnly className="self-center!">
          {kicker}
        </Kicker>
      )}
      <h2 className="text-[26px] sm:text-[34px]">{title}</h2>
      {sub && <p className="text-[15px] text-body">{sub}</p>}
    </div>
  )
}

/** Prototype `wm`: huge faded word behind a page hero (outlined in dark mode). */
export function Watermark({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-x-0 z-0 animate-fade-in overflow-hidden font-[family-name:var(--font-heading)] text-[84px] leading-[.9] font-extrabold tracking-[-.02em] whitespace-nowrap text-ink/[.045] select-none sm:text-[210px] dark:text-transparent dark:[-webkit-text-stroke:2px_rgb(52_211_153/0.26)] ${className ?? ''}`}
    >
      {children}
    </div>
  )
}
