'use client'

import { Can } from '@/components/auth/can'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { deletedNodes, requestRestore, type DeletedBatch } from '@/lib/api/endpoints/studio'
import { useFormat } from '@/lib/format/use-format'
import { Button } from '@/components/ui/button'
import { Banner, StatusBadge, Tag } from '@/components/ui/display'
import { ConfirmDialog } from '@/components/ui/dialog'
import { TextArea } from '@/components/ui/form'
import { DataTable } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { useWorkspace } from '@/features/studio/use-workspace'

/** W2-13: teachers cannot restore; they ask the platform admin (Brief Q13). */
export default function DeletedPage() {
  const t = useTranslations('studio.deleted')
  const s = useTranslations('status')
  const c = useTranslations('common')
  const f = useFormat()
  const { id } = useWorkspace()
  const qc = useQueryClient()
  const [ask, setAsk] = useState<DeletedBatch | null>(null)
  const [reason, setReason] = useState('')
  const list = useQuery({ queryKey: ['studio', 'deleted', id], queryFn: () => deletedNodes(id) })
  return (
    <div className="flex flex-col gap-4">
      <Banner tone="info">{t('note')}</Banner>
      <QueryView query={list}>
        {(rows) => (
          <DataTable
            rows={rows}
            rowKey={(r) => r.id}
            empty={<p className="text-sm text-muted">{t('none')}</p>}
            columns={[
              { key: 'title', header: t('item'), cell: (r) => <b>{r.title}</b> },
              { key: 'type', header: t('type'), cell: (r) => t(`types.${r.nodeType}`) },
              { key: 'by', header: t('deletedBy'), cell: (r) => r.deletedByName ?? c('none') },
              { key: 'when', header: t('when'), cell: (r) => f.date(r.deletedAt) },
              {
                key: 'count',
                header: t('cameWith'),
                numeric: true,
                cell: (r) => (r.count > 1 ? t('items', { n: r.count - 1 }) : c('none')),
              },
              {
                key: 'status',
                header: t('status'),
                cell: (r) =>
                  r.restoreRequest ? (
                    <StatusBadge status={r.restoreRequest.status} />
                  ) : (
                    <Tag>{s('DELETED')}</Tag>
                  ),
              },
              {
                key: 'act',
                header: '',
                cell: (r) =>
                  r.restoreRequest?.status === 'REQUESTED' ? null : (
                    <Can perm="studio.deleted.request">
                      <Button size="sm" onClick={() => setAsk(r)}>
                        {t('request')}
                      </Button>
                    </Can>
                  ),
              },
            ]}
          />
        )}
      </QueryView>
      <ConfirmDialog
        open={!!ask}
        onClose={() => (setAsk(null), setReason(''))}
        title={t('requestTitle', { title: ask?.title ?? '' })}
        body={t('requestBody')}
        confirmLabel={t('request')}
        done={t('requested')}
        onConfirm={async () => {
          await requestRestore(ask!.id, reason.trim() || undefined)
          await qc.invalidateQueries({ queryKey: ['studio', 'deleted', id] })
        }}
      >
        <TextArea
          label={t('reason')}
          rows={2}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </ConfirmDialog>
    </div>
  )
}
