'use client'

import { Can } from '@/components/auth/can'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { setSetting, settings, type Setting } from '@/lib/api/endpoints/admin'
import { ApiError } from '@/lib/api/errors'
import { useFormat } from '@/lib/format/use-format'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/display'
import { ConfirmDialog } from '@/components/ui/dialog'
import { TextField } from '@/components/ui/form'
import { DataTable } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'

/** W3-22 (NEW): refund window, order TTL, gateway min/max, attempts, lockout — each change needs a reason (audited). */
export default function SettingsPage() {
  const t = useTranslations('admin.settings')
  const f = useFormat()
  const qc = useQueryClient()
  const [edit, setEdit] = useState<Setting | null>(null)
  const [value, setValue] = useState('')
  const q = useQuery({ queryKey: ['admin', 'settings'], queryFn: settings })
  const label = (key: string) =>
    t.has(`keys.${key}` as 'keys.order_ttl_minutes')
      ? t(`keys.${key}` as 'keys.order_ttl_minutes')
      : key
  return (
    <>
      <PageHeader title={t('title')} sub={t('sub')} />
      <QueryView query={q}>
        {(rows) => (
          <DataTable
            rows={rows}
            rowKey={(s) => s.key}
            columns={[
              {
                key: 'k',
                header: t('setting'),
                cell: (s) => (
                  <span className="flex flex-col">
                    <b>{label(s.key)}</b>
                    <span className="font-mono text-xs text-muted">{s.key}</span>
                  </span>
                ),
              },
              {
                key: 'v',
                header: t('value'),
                numeric: true,
                cell: (s) => <b>{String(s.value)}</b>,
              },
              {
                key: 'b',
                header: t('allowed'),
                cell: (s) => (s.bounds ? `${s.bounds.min}–${s.bounds.max}` : '—'),
              },
              { key: 'u', header: t('updated'), cell: (s) => f.dateTime(s.updatedAt) },
              {
                key: 'a',
                header: '',
                cell: (s) =>
                  s.editable && (
                    <Can perm="admin.settings.update">
                      <Button size="sm" onClick={() => (setEdit(s), setValue(String(s.value)))}>
                        {t('change')}
                      </Button>
                    </Can>
                  ),
              },
            ]}
          />
        )}
      </QueryView>
      <ConfirmDialog
        open={!!edit}
        reason
        onClose={() => setEdit(null)}
        title={edit ? label(edit.key) : ''}
        body={edit?.description ?? undefined}
        onConfirm={async (reason) => {
          // Number('') is 0. Same answer as the API's; the field says what is wrong.
          if (!value) throw new ApiError(422, { code: 'VALIDATION_FAILED', message: '' })
          await setSetting(edit!.key, Number(value), reason)
          await qc.invalidateQueries({ queryKey: ['admin', 'settings'] })
        }}
      >
        <TextField
          type="number"
          label={t('newValue')}
          min={edit?.bounds?.min}
          max={edit?.bounds?.max}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          error={value ? null : t('valueMissing')}
        />
      </ConfirmDialog>
    </>
  )
}
