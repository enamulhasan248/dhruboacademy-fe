'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import { publishNodes, type StudioNode } from '@/lib/api/endpoints/studio'
import type { Id } from '@/lib/api/types'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Dialog } from '@/components/ui/dialog'
import { flatten, publishPlan, tickOf } from './tree-rules'

/** "Publish all" and "Select": everything that can go live does, the rest is listed with its reason. */
export function BulkPublish({
  courseId,
  nodes,
  selected,
  setSelected,
  refresh,
}: {
  courseId: Id
  nodes: StudioNode[]
  /** Ticked items; null = not selecting. */
  selected: Set<Id> | null
  setSelected: (s: Set<Id> | null) => void
  refresh: () => Promise<unknown>
}) {
  const t = useTranslations('studio.tree')
  const tError = useTranslations('errors')
  const [confirm, setConfirm] = useState<Set<Id> | null>(null)
  const [skipped, setSkipped] = useState<{ id: Id; title: string; code: string }[]>([])

  const flat = flatten(nodes)
  const everything = new Set(flat.map((n) => n.id))
  const count = publishPlan(nodes, selected ?? everything).items.length

  const plan = publishPlan(nodes, confirm ?? new Set())
  const edits = plan.items.filter((n) => n.status === 'PUBLISHED').length
  const hidden = plan.items.filter((n) => n.status === 'UNPUBLISHED').length
  const fresh = plan.items.length - edits - hidden
  const opensParents = !!confirm && plan.items.some((n) => tickOf(n, confirm) === 'mixed')

  const reason = (code: string) => {
    if (code === 'LESSON_NOT_PUBLISHABLE') return t('bulk.noContent')
    if (code === 'QUIZ_INVALID') return t('bulk.quizInvalid')
    const key = code as Parameters<typeof tError>[0]
    return tError.has(key) ? tError(key) : tError('generic')
  }

  async function publish() {
    try {
      const r = await publishNodes(courseId, plan.ids)
      if (r.published) toast.success(t('bulk.done', { n: r.published }))
      setSkipped(
        r.skipped.map((s) => ({ ...s, title: flat.find((n) => n.id === s.id)?.title ?? '' })),
      )
      setSelected(null)
    } finally {
      await refresh() // a failed request may have published some items already
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        size="sm"
        variant="primary"
        disabled={!count}
        onClick={() => setConfirm(selected ?? everything)}
      >
        {t(selected ? 'bulk.publishSelected' : 'bulk.publishAll', { n: count })}
      </Button>
      <Button size="sm" onClick={() => setSelected(selected ? null : new Set())}>
        {selected ? t('cancel') : t('bulk.select')}
      </Button>
      {selected && <p className="text-xs text-muted">{t('bulk.selectHint')}</p>}

      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={t('bulk.confirmTitle', { n: plan.items.length })}
        confirmLabel={t('publish')}
        onConfirm={publish}
        done={false}
      >
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
          {fresh > 0 && <li>{t('bulk.fresh', { n: fresh })}</li>}
          {edits > 0 && <li>{t('bulk.edits', { n: edits })}</li>}
          {hidden > 0 && <li>{t('bulk.hidden', { n: hidden })}</li>}
        </ul>
        {opensParents && <p className="text-sm">{t('bulk.parents')}</p>}
        <p className="text-sm text-muted">{t('bulk.skipNote')}</p>
      </ConfirmDialog>

      <Dialog
        open={skipped.length > 0}
        onClose={() => setSkipped([])}
        title={t('bulk.skippedTitle', { n: skipped.length })}
        actions={
          <Button size="sm" onClick={() => setSkipped([])}>
            {t('bulk.close')}
          </Button>
        }
      >
        <ul className="flex max-h-[50vh] flex-col gap-2 overflow-y-auto text-sm">
          {skipped.map((s) => (
            <li key={s.id}>
              <b className="break-words">{s.title}</b>
              <br />
              {reason(s.code)}
            </li>
          ))}
        </ul>
      </Dialog>
    </div>
  )
}
