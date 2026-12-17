'use client'

import { useTranslations } from 'next-intl'
import { useState, type ReactNode } from 'react'
import type { ProgressNode } from '@/lib/api/endpoints/learning'
import { Link } from '@/i18n/navigation'
import { Icon } from '@/components/ui/icon'
import { OutlineTree } from '@/components/kit/outline-tree'
import { PageTransition } from '@/components/kit/motion'
import { ProgressBar } from '@/components/ui/display'
import { LogoMark } from '@/components/kit/course-bits'
import { ThemeToggle } from '@/components/kit/theme-toggle'

/** Prototype `E.sh.learn`: glass top bar, collapsible glass outline sidebar (drawer on phone), scrolling content. */
export function LearnShell({
  title,
  slug,
  tree,
  currentId,
  percent,
  mode,
  backHref,
  backLabel,
  banner,
  onLocked,
  children,
}: {
  title: string
  slug: string
  tree: ProgressNode[]
  currentId?: string
  percent?: number
  /** learn = enrolled student or teacher preview; preview = visitor free preview (locked rows). */
  mode: 'learn' | 'preview'
  backHref: string
  backLabel: string
  banner?: ReactNode
  onLocked?: () => void
  children: ReactNode
}) {
  const t = useTranslations('learn')
  const [open, setOpen] = useState(true)
  const [drawer, setDrawer] = useState(false)
  const outline = (
    <nav aria-label={t('outline')} className="max-h-[calc(100dvh-150px)] overflow-y-auto p-2.5">
      <OutlineTree nodes={tree} mode={mode} slug={slug} currentId={currentId} onLocked={onLocked} />
    </nav>
  )
  return (
    <div className="flex min-h-dvh flex-col">
      {banner}
      <div className="p-2.5 sm:p-4">
        <header className="flex items-center gap-4 glass px-4 py-2.5">
          <Link
            href={backHref}
            className="flex items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap text-body hover:text-cta"
          >
            <Icon name="back" size={16} />
            <span className="hidden sm:inline">{backLabel}</span>
          </Link>
          <div className="h-5 w-px bg-ink/10" aria-hidden />
          <LogoMark size={22} />
          <div className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</div>
          {percent != null && (
            <div className="hidden w-[220px] sm:block">
              <ProgressBar percent={percent} />
            </div>
          )}
          <ThemeToggle className="max-sm:hidden" />
        </header>
      </div>
      <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
        <aside
          className={`mx-2.5 mb-2.5 flex shrink-0 flex-col self-start overflow-hidden glass transition-[width] duration-300 ease-out-soft max-sm:w-[calc(100%-20px)] sm:sticky sm:top-4 sm:mx-0 sm:mb-4 sm:ml-4 ${open ? 'sm:w-[310px]' : 'sm:w-14'}`}
        >
          <button
            type="button"
            aria-expanded={open}
            className="hidden w-full items-center gap-2.5 border-b border-line px-4 py-3.5 text-sm font-semibold whitespace-nowrap sm:flex"
            onClick={() => setOpen((o) => !o)}
          >
            <Icon name="menu" />
            {open && t('outline')}
          </button>
          <button
            type="button"
            aria-expanded={drawer}
            className="flex w-full items-center gap-2.5 border-b border-line px-4 py-3.5 text-sm font-semibold sm:hidden"
            onClick={() => setDrawer((o) => !o)}
          >
            <Icon name="menu" />
            {drawer ? t('hideOutline') : t('showOutline')}
          </button>
          {/* Phone: drawer; desktop: collapses with the width. Both ease open and shut. */}
          <div
            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out-soft sm:hidden ${drawer ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
          >
            <div className="min-h-0 overflow-hidden">{drawer && outline}</div>
          </div>
          <div
            className={`hidden transition-opacity duration-300 sm:block ${open ? 'opacity-100' : 'pointer-events-none h-0 opacity-0'}`}
            inert={!open}
          >
            {outline}
          </div>
        </aside>
        <main id="main" className="min-w-0 flex-1">
          <PageTransition>{children}</PageTransition>
        </main>
      </div>
    </div>
  )
}
