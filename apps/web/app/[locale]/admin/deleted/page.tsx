'use client'

import { Can } from '@/components/auth/can'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { adminCourses, adminDeleted, declineRestore, restoreNode } from '@/lib/api/endpoints/admin'
import type { DeletedBatch } from '@/lib/api/endpoints/studio'
import { useFormat } from '@/lib/format/use-format'
import { Button } from '@/components/ui/button'
import { PageHeader, StatusBadge, Tag } from '@/components/ui/display'
import { ConfirmDialog } from '@/components/ui/dialog'
import { Checkbox } from '@/components/ui/form'
import { DataTable } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'

/** W3-07: deleted batches across courses; Restore (reason) or decline a teacher's request (Brief Q13). */
export default function AdminDeletedPage() {
  const t = useTranslations('admin.deleted')
  const st = useTranslations('studio.deleted')
  const c = useTranslations('common')
  const f = useFormat()
  const qc = useQueryClient()
  const [onlyRequests, setOnlyRequests] = useState(false)
  const [restore, setRestore] = useState<DeletedBatch | null>(null)
  const [decline, setDecline] = useState<DeletedBatch | null>(null)
  const list = useQuery({ queryKey: ['admin', 'deleted'], queryFn: () => adminDeleted() })
  const courses = useQuery({
    queryKey: ['admin', 'courses', 'titles'],
    queryFn: () => adminCourses({ pageSize: 100 }),
  })
  const title = (id: string) => courses.data?.items.find((x) => x.id === id)?.title ?? '…'
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'deleted'] })
  return (
    <>
      <PageHeader title={t('title')} sub={t('sub')} />
      <Checkbox
        label={t('onlyRequests')}
        checked={onlyRequests}
        onChange={(e) => setOnlyRequests(e.target.checked)}
      />
      <QueryView query={list}>
        {(rows) => (
          <DataTable
            rows={rows.filter((r) => !onlyRequests || r.restoreRequest?.status === 'REQUESTED')}
            rowKey={(r) => r.id}
            empty={<p className="text-sm text-muted">{st('none')}</p>}
            columns={[
              { key: 'i', header: st('item'), cell: (r) => <b>{r.title}</b> },
              { key: 'c', header: t('course'), cell: (r) => title(r.courseId) },
              { key: 'ty', header: st('type'), cell: (r) => st(`types.${r.nodeType}`) },
              { key: 'by', header: st('deletedBy'), cell: (r) => r.deletedByName ?? c('none') },
              { key: 'w', header: st('when'), cell: (r) => f.date(r.deletedAt) },
              {
                key: 'n',
                header: st('cameWith'),
                numeric: true,
                cell: (r) => r.count - 1 || c('none'),
              },
              {
                key: 's',
                header: st('status'),
                cell: (r) =>
                  r.restoreRequest ? (
                    <span className="flex flex-col gap-1">
                      <StatusBadge status={r.restoreRequest.status} />
                      <span className="text-xs text-muted">
                        {r.restoreRequest.requestedBy}
                        {r.restoreRequest.reason ? `: ${r.restoreRequest.reason}` : ''}
                      </span>
                    </span>
                  ) : (
                    <Tag>{c('none')}</Tag>
                  ),
              },
              {
                key: 'a',
                header: '',
                cell: (r) => (
                  <span className="flex gap-1.5">
                    <Can perm="admin.deleted.restore">
                      <Button size="sm" variant="primary" onClick={() => setRestore(r)}>
                        {t('restore')}
                      </Button>
                    </Can>
                    {r.restoreRequest?.status === 'REQUESTED' && (
                      <Can perm="admin.deleted.decline">
                        <Button size="sm" onClick={() => setDecline(r)}>
                          {t('decline')}
                        </Button>
                      </Can>
                    )}
                  </span>
                ),
              },
            ]}
          />
        )}
      </QueryView>
      <ConfirmDialog
        open={!!restore}
        reason
        onClose={() => setRestore(null)}
        title={t('restoreTitle', { title: restore?.title ?? '' })}
        body={t('restoreBody')}
        confirmLabel={t('restore')}
        onConfirm={async (reason) => (await restoreNode(restore!.id, reason), refresh())}
      />
      <ConfirmDialog
        open={!!decline}
        reason
        onClose={() => setDecline(null)}
        title={t('declineTitle', { title: decline?.title ?? '' })}
        confirmLabel={t('decline')}
        onConfirm={async (reason) => (
          await declineRestore(decline!.restoreRequest!.id, reason),
          refresh()
        )}
      />
    </>
  )
}
