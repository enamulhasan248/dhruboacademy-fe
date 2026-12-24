'use client'

import { useTranslations } from 'next-intl'
import type { AuditRow } from '@/lib/api/endpoints/studio'
import { useFormat } from '@/lib/format/use-format'
import { Card, Tag } from '@/components/ui/display'
import { useAuditLabel } from './studio-bits'

const show = (v: unknown) =>
  v == null ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v)

/** Timeline of audit rows: who, when, what, before → after (W2-17, W3-03 History, W3-23). */
export function AuditList({ rows }: { rows: AuditRow[] }) {
  const t = useTranslations('audit')
  const f = useFormat()
  const label = useAuditLabel()
  if (!rows.length) return <p className="text-sm text-muted">{t('none')}</p>
  return (
    <ol className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.id}>
          <Card className={r.actorType === 'DB_DIRECT' ? '!border-error !bg-red' : ''}>
            <div className="flex flex-wrap justify-between gap-2">
              <b>{label(r)}</b>
              <span className="text-[12px] text-muted">
                {r.actorType === 'DB_DIRECT'
                  ? t('dbDirect', { user: r.dbUser ?? '?' })
                  : (r.actorName ?? t('system'))}{' '}
                · {f.dateTime(r.occurredAt)}
              </span>
            </div>
            {r.reason && <p className="text-[12px]">{t('reason', { reason: r.reason })}</p>}
            {(r.changedColumns ?? [])
              .filter((col) => col !== 'body')
              .slice(0, 6)
              .map((col) => (
                <div key={col} className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono text-muted">{col}</span>
                  {r.oldValues?.[col] != null && (
                    <Tag color="bg-red" className="break-all whitespace-normal!">
                      {show(r.oldValues[col]).slice(0, 60)}
                    </Tag>
                  )}
                  {r.oldValues?.[col] != null && <span aria-hidden>→</span>}
                  <Tag color="bg-mint" className="break-all whitespace-normal!">
                    {show(r.newValues?.[col]).slice(0, 60)}
                  </Tag>
                </div>
              ))}
          </Card>
        </li>
      ))}
    </ol>
  )
}
