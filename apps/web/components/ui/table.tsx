'use client'

import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { useRouter } from '@/i18n/navigation'
import { Button } from './button'
import { EmptyState, Label } from './display'

export interface Column<T> {
  key: string
  header: ReactNode
  cell: (row: T) => ReactNode
  /** Right-align (numbers, money). */
  numeric?: boolean
}

/**
 * Prototype `table`: bordered table on tablet/desktop, one card per row on phones.
 * `href` makes the row open a page (the first cell is a real link for keyboard users).
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  href,
  empty,
  caption,
}: {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  href?: (row: T) => string
  empty?: ReactNode
  caption?: string
}) {
  const router = useRouter()
  if (!rows.length) return <>{empty ?? <EmptyTable />}</>
  return (
    <>
      <ul className="flex flex-col gap-2.5 sm:hidden">
        {rows.map((r) => (
          <li
            key={rowKey(r)}
            className={`flex flex-col gap-1.5 glass p-3.5 ${href ? 'cursor-pointer hover:bg-hover' : ''}`}
            onClick={href ? () => router.push(href(r)) : undefined}
          >
            {columns.map((c) => (
              <div key={c.key} className="flex items-start justify-between gap-3">
                <Label>{c.header}</Label>
                <div className="text-right text-[13px]">{c.cell(r)}</div>
              </div>
            ))}
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto glass sm:block">
        <table className="w-full border-collapse text-[13px]">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr>
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={`border-b border-line bg-surface/60 px-4 py-3 text-[11px] font-semibold tracking-[.06em] whitespace-nowrap text-muted uppercase ${c.numeric ? 'text-right' : 'text-left'}`}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={rowKey(r)}
                className={`transition-colors duration-150 hover:bg-hover ${href ? 'cursor-pointer' : ''}`}
                onClick={
                  href
                    ? (e) => {
                        // Let real links/buttons inside the row do their own thing.
                        if ((e.target as HTMLElement).closest('a,button,input,select')) return
                        router.push(href(r))
                      }
                    : undefined
                }
              >
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={`border-b border-ink/5 px-4 py-3 align-middle ${c.numeric ? 'text-right' : ''}`}
                  >
                    {c.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function EmptyTable() {
  const t = useTranslations('common')
  return <EmptyState title={t('nothingHere')} body={t('nothingHereBody')} />
}

/** Prototype `pager`. */
export function Pager({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number
  pageSize: number
  total: number
  onPage: (p: number) => void
}) {
  const t = useTranslations('common')
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (total <= pageSize) return null
  const from = (page - 1) * pageSize + 1
  return (
    <nav aria-label={t('pagination')} className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-[13px] text-muted">
        {t('range', { from, to: Math.min(total, page * pageSize), total })}
      </p>
      <div className="flex gap-1.5">
        <Button size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          {t('prev')}
        </Button>
        <span
          className="rounded-[9px] bg-cta px-3.5 py-2 text-[13px] font-semibold text-white"
          aria-current="page"
        >
          {page} / {pages}
        </span>
        <Button size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          {t('next')}
        </Button>
      </div>
    </nav>
  )
}
