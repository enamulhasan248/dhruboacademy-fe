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
              className="text-[30px] leading-none font-bold tracking-tight text-[#94a3b8]"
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
    <div className="flex animate-fade-in flex-wrap items-center justify-between gap-4 glass bg-[linear-gradient(100deg,rgb(255_255_255/.72),rgb(186_230_253/.5))]! p-[18px] sm:pl-[26px]">
      <div className="text-lg font-semibold tracking-[-.01em] sm:text-[22px]">{title}</div>
      {action}
    </div>
  )
}
