'use client'

import { useTranslations } from 'next-intl'
import { useState, type ReactNode } from 'react'
import type { ProgressNode } from '@/lib/api/endpoints/learning'
import { ButtonLink } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { OutlineTree } from '@/components/kit/outline-tree'
import { PageTransition } from '@/components/kit/motion'
import { LogoMark } from '@/components/kit/course-bits'

/** Player: a bar with the course's progress along its edge, the outline down the left side, the lesson beside it. */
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
    <nav
      aria-label={t('outline')}
      className="overflow-y-auto overscroll-contain px-2.5 pb-4 max-sm:max-h-[60dvh] sm:max-h-[calc(100dvh-124px)]"
    >
      <OutlineTree nodes={tree} mode={mode} slug={slug} currentId={currentId} onLocked={onLocked} />
    </nav>
  )
  return (
    <div className="flex min-h-dvh flex-col">
      {banner}
      <header className="sticky top-0 z-20 bg-bg">
        <div className="flex h-16 items-center gap-3 px-3 sm:gap-5 sm:px-5">
          <ButtonLink href={backHref} size="sm" icon="back" aria-label={backLabel}>
            <span className="max-sm:hidden">{backLabel}</span>
          </ButtonLink>
          <div className="min-w-0 flex-1 truncate text-[17px] font-semibold">{title}</div>
          <LogoMark size={26} />
        </div>
        {percent == null ? (
          <div className="h-1 bg-chip" />
        ) : (
          <div
            role="progressbar"
            aria-label={t('progress', { n: Math.round(percent) })}
            aria-valuenow={Math.round(percent)}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-1 bg-chip"
          >
            <div
              className="h-full origin-left bg-cta transition-transform duration-700 ease-out-soft"
              style={{ transform: `scaleX(${percent / 100})` }}
            />
          </div>
        )}
      </header>
      <div className="flex flex-1 flex-col sm:flex-row">
        <aside
          className={`shrink-0 overflow-hidden bg-glass sm:sticky sm:top-[68px] sm:h-[calc(100dvh-68px)] sm:transition-[width] sm:duration-300 sm:ease-out-soft ${open ? 'sm:w-[340px]' : 'sm:w-14'}`}
        >
          <button
            type="button"
            aria-expanded={open}
            aria-label={open ? undefined : t('outline')}
            className="hidden h-14 w-full items-center gap-3 px-[18px] text-[15px] font-semibold whitespace-nowrap hover:bg-hover sm:flex"
            onClick={() => setOpen((o) => !o)}
          >
            <Icon name="menu" />
            {open && t('outline')}
            {open && percent != null && (
              <span className="ml-auto text-[13px] font-medium text-muted">
                {t('progress', { n: Math.round(percent) })}
              </span>
            )}
          </button>
          <button
            type="button"
            aria-expanded={drawer}
            className="flex h-13 w-full items-center gap-3 px-4 text-[15px] font-semibold sm:hidden"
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
            className={`hidden w-[340px] transition-opacity duration-300 sm:block ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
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
