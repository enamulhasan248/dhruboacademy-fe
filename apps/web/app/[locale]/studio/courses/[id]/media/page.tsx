'use client'

import { Can } from '@/components/auth/can'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { courseMedia, deleteMedia, type MediaAsset } from '@/lib/api/endpoints/studio'
import { useFormat } from '@/lib/format/use-format'
import type { MediaKind } from '@/lib/api/types'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/display'
import { ConfirmDialog } from '@/components/ui/dialog'
import { SelectField, TextField } from '@/components/ui/form'
import { DataTable } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { MediaUpload } from '@/features/studio/media-upload'
import { useWorkspace } from '@/features/studio/use-workspace'

const size = (b: number | null) =>
  b == null
    ? '—'
    : b > 1024 * 1024
      ? `${(b / 1024 / 1024).toFixed(1)} MB`
      : `${Math.ceil(b / 1024)} KB`

/** W2-10 (NEW): files of this course, where they are used; deleting a used file is refused (MEDIA_IN_USE). */
export default function MediaPage() {
  const t = useTranslations('studio.media')
  const c = useTranslations('common')
  const f = useFormat()
  const { id } = useWorkspace()
  const qc = useQueryClient()
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('')
  const [upKind, setUpKind] = useState<MediaKind>('VIDEO')
  const [del, setDel] = useState<MediaAsset | null>(null)
  const list = useQuery({ queryKey: ['studio', 'media', id], queryFn: () => courseMedia(id) })
  const usage = (a: MediaAsset) => {
    const u = a.usedBy ?? []
    const live = u.filter((x) => x.revision === 'PUBLISHED').length
    const drafts = u.filter((x) => x.revision === 'DRAFT').length
    const parts = [
      live && t('usedLive', { n: live }),
      drafts && t('usedDraft', { n: drafts }),
      u.some((x) => x.as === 'THUMBNAIL') && t('usedThumb'),
    ].filter(Boolean)
    return parts.length ? parts.join(' · ') : c('none')
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <SelectField
          wrap="w-36"
          label={t('uploadKind')}
          value={upKind}
          onChange={(e) => setUpKind(e.target.value as MediaKind)}
          options={(['VIDEO', 'PDF', 'IMAGE', 'FILE'] as const).map(
            (k) => [k, t(`kind.${k}`)] as const,
          )}
        />
        <div className="min-w-72 flex-1">
          <Can perm="studio.media.upload">
            <MediaUpload
              key={upKind}
              compact
              courseId={id}
              kind={upKind}
              onDone={() => qc.invalidateQueries({ queryKey: ['studio', 'media', id] })}
            />
          </Can>
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <TextField
          wrap="flex-[1_1_220px]"
          type="search"
          label={t('search')}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <SelectField
          wrap="w-36"
          label={t('type')}
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          options={[
            ['', c('all')],
            ...(['VIDEO', 'PDF', 'IMAGE', 'FILE'] as const).map(
              (k) => [k, t(`kind.${k}`)] as const,
            ),
          ]}
        />
      </div>
      <QueryView query={list}>
        {(items) => (
          <DataTable
            rows={items.filter(
              (a) =>
                (!kind || a.kind === kind) &&
                a.originalFilename.toLowerCase().includes(q.toLowerCase()),
            )}
            rowKey={(a) => a.id}
            empty={<p className="text-sm text-muted">{t('none')}</p>}
            columns={[
              {
                key: 'name',
                header: t('file'),
                cell: (a) => <b className="break-all">{a.originalFilename}</b>,
              },
              { key: 'type', header: t('type'), cell: (a) => t(`kind.${a.kind}`) },
              { key: 'size', header: t('size'), numeric: true, cell: (a) => size(a.sizeBytes) },
              {
                key: 'status',
                header: t('status'),
                cell: (a) => <StatusBadge status={a.status} />,
              },
              { key: 'used', header: t('usedIn'), cell: usage },
              { key: 'date', header: t('date'), cell: (a) => f.date(a.createdAt) },
              {
                key: 'act',
                header: '',
                cell: (a) => (
                  <Can perm="studio.media.delete">
                    <Button size="sm" variant="ghost" icon="trash" onClick={() => setDel(a)}>
                      {c('delete')}
                    </Button>
                  </Can>
                ),
              },
            ]}
          />
        )}
      </QueryView>
      <ConfirmDialog
        open={!!del}
        danger
        onClose={() => setDel(null)}
        title={t('deleteTitle', { name: del?.originalFilename ?? '' })}
        body={del?.usedBy?.length ? t('deleteUsed', { where: usage(del) }) : t('deleteBody')}
        confirmLabel={c('delete')}
        onConfirm={async () => {
          await deleteMedia(del!.id)
          await qc.invalidateQueries({ queryKey: ['studio', 'media', id] })
        }}
      />
    </div>
  )
}
