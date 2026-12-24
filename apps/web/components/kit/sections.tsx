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
      <div className={`mx-auto flex flex-col gap-6 ${narrow ? 'max-w-[820px]' : 'max-w-page'}`}>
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

/** Opening of a public page: a large centred title under the Pole Star, a line of text, then the page's own controls. */
export function PageHead({
  title,
  sub,
  children,
}: {
  title: ReactNode
  sub?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="page-head flex flex-col items-center gap-5 pt-4 pb-4 text-center sm:pt-10 sm:pb-8">
      <h1 className="page-title">{title}</h1>
      {sub && (
        <p className="clear max-w-[52ch] text-[17px] text-balance text-body sm:text-[20px]">
          {sub}
        </p>
      )}
      {children}
    </div>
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
          <div className="pb-4 text-[14px] text-body">{a}</div>
        </details>
      ))}
    </div>
  )
}
