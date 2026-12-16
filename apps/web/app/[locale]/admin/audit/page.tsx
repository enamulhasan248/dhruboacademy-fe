'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { audit } from '@/lib/api/endpoints/admin'
import { PageHeader } from '@/components/ui/display'
import { SelectField, TextField } from '@/components/ui/form'
import { Pager } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { AuditList } from '@/features/studio/audit-list'

/** W3-23: the whole audit log; DB_DIRECT rows (console edits outside the app) are shown in red. */
export default function AuditPage() {
  const t = useTranslations('admin.audit')
  const c = useTranslations('common')
  const [table, setTable] = useState('')
  const [actorType, setActorType] = useState('')
  const [action, setAction] = useState('')
  const [from, setFrom] = useState('')
  const [page, setPage] = useState(1)
  const q = useQuery({
    queryKey: ['admin', 'audit', { table, actorType, action, from, page }],
    queryFn: () =>
      audit({
        page,
        pageSize: 25,
        table: table || undefined,
        actorType: actorType || undefined,
        action: action.trim().toUpperCase() || undefined,
        from: from ? new Date(`${from}T00:00:00+06:00`).toISOString() : undefined,
      }),
    placeholderData: keepPreviousData,
  })
  const set = (fn: (v: string) => void) => (v: string) => (fn(v), setPage(1))
  return (
    <>
      <PageHeader title={t('title')} />
      <div className="flex flex-wrap items-end gap-3">
        <TextField
          wrap="w-48"
          label={t('table')}
          placeholder="orders"
          value={table}
          onChange={(e) => set(setTable)(e.target.value)}
        />
        <TextField
          wrap="w-56"
          label={t('action')}
          placeholder="COURSE_PUBLISHED"
          value={action}
          onChange={(e) => set(setAction)(e.target.value)}
        />
        <SelectField
          wrap="w-44"
          label={t('who')}
          value={actorType}
          onChange={(e) => set(setActorType)(e.target.value)}
          options={[
            ['', c('all')],
            ['USER', t('user')],
            ['SYSTEM', t('system')],
            ['DB_DIRECT', t('dbDirect')],
          ]}
        />
        <TextField
          wrap="w-44"
          type="date"
          label={t('from')}
          value={from}
          onChange={(e) => set(setFrom)(e.target.value)}
        />
      </div>
      <QueryView query={q}>
        {(p) => (
          <>
            <AuditList rows={p.items} />
            <Pager page={p.page} pageSize={p.pageSize} total={p.total} onPage={setPage} />
          </>
        )}
      </QueryView>
    </>
  )
}
