'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link, usePathname } from '@/i18n/navigation'

const tabClass = (active: boolean) =>
  `rounded-(--btn) px-[18px] py-2 text-sm font-semibold whitespace-nowrap transition-colors duration-200 ${active ? 'bg-cta text-white' : 'text-body hover:bg-hover'}`

/** Route tabs (each tab is a page): prototype `tabs` look, real links. */
export function LinkTabs({
  label,
  tabs,
  exact,
}: {
  label: string
  /** `match`: extra path prefixes that also select this tab (e.g. editors under Content). */
  tabs: { href: string; label: ReactNode; match?: string[] }[]
  /** Match the pathname exactly (otherwise prefix match, longest wins). */
  exact?: boolean
}) {
  const pathname = usePathname()
  const active = exact
    ? tabs.find((t) => t.href === pathname)?.href
    : tabs
        .flatMap((t) => [t.href, ...(t.match ?? [])].map((p) => ({ p, href: t.href })))
        .filter(({ p }) => pathname === p || pathname.startsWith(`${p}/`))
        .sort((a, b) => b.p.length - a.p.length)[0]?.href
  // On a phone the row scrolls sideways: bring the current tab into view.
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    const row = nav.current
    const tab = row?.querySelector<HTMLElement>('[aria-current]')
    if (row && tab) row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2
  }, [active])
  return (
    <nav
      ref={nav}
      aria-label={label}
      className="relative inline-flex max-w-full gap-1 self-start overflow-x-auto rounded-[calc(var(--btn)+4px)] bg-chip p-1"
    >
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.href === active ? 'page' : undefined}
          className={tabClass(t.href === active)}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  )
}

/** In-page tabs (WAI-ARIA tabs pattern, arrow keys move between tabs). */
export function Tabs({
  label,
  tabs,
  value,
  onChange,
}: {
  label: string
  tabs: { id: string; label: ReactNode; content: () => ReactNode }[]
  value?: string
  onChange?: (id: string) => void
}) {
  const [own, setOwn] = useState(tabs[0]?.id)
  const current = value ?? own
  const set = (id: string) => (onChange ? onChange(id) : setOwn(id))
  const base = useId()
  const active = tabs.find((t) => t.id === current) ?? tabs[0]
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div
        role="tablist"
        aria-label={label}
        className="inline-flex max-w-full gap-1 self-start overflow-x-auto rounded-[calc(var(--btn)+4px)] bg-chip p-1"
        onKeyDown={(e) => {
          if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
          const i = tabs.findIndex((t) => t.id === active.id)
          const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]
          set(next.id)
          document.getElementById(`${base}-${next.id}`)?.focus()
        }}
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            id={`${base}-${t.id}`}
            type="button"
            role="tab"
            aria-selected={t.id === active.id}
            aria-controls={`${base}-${t.id}-panel`}
            tabIndex={t.id === active.id ? 0 : -1}
            onClick={() => set(t.id)}
            className={tabClass(t.id === active.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`${base}-${active.id}-panel`}
        aria-labelledby={`${base}-${active.id}`}
        key={active.id}
        className="min-w-0 animate-fade-in"
      >
        {active.content()}
      </div>
    </div>
  )
}
