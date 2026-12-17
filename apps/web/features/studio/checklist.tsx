'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { courseNodes, type StudioCourse } from '@/lib/api/endpoints/studio'
import { plainText } from '@/components/kit/rich-text'
import { Card } from '@/components/ui/display'
import { flatten } from './tree-rules'

/** Publish checklist (W2-05 / W2-16). Only the first item blocks (COURSE_HAS_NO_PUBLISHED_LESSONS). */
export function usePublishChecklist(course: StudioCourse) {
  const t = useTranslations('studio.check')
  const tree = useQuery({
    queryKey: ['studio', 'nodes', course.id],
    queryFn: () => courseNodes(course.id),
  })
  const flat = flatten(tree.data ?? [])
  const items: { ok: boolean; label: string; blocking?: boolean }[] = [
    {
      ok: flat.some((n) => n.nodeType === 'LESSON' && n.hasLive && n.status === 'PUBLISHED'),
      label: t('lesson'),
      blocking: true,
    },
    { ok: !!plainText(course.overview), label: t('overview') },
    { ok: !!course.thumbnailMediaId, label: t('thumbnail') },
    { ok: true, label: Number(course.price) ? t('pricePaid') : t('priceFree') },
  ]
  return {
    items,
    ready: items.every((i) => !i.blocking || i.ok),
    counts: flat,
    loading: tree.isPending,
  }
}

export function Checklist({ items }: { items: { ok: boolean; label: string }[] }) {
  const t = useTranslations('studio.check')
  return (
    <Card>
      <h2 className="text-base">{t('title')}</h2>
      {items.map((i) => (
        <div key={i.label} className="flex items-start gap-2 text-[13px]">
          <span
            className={`mt-0.5 size-4 shrink-0 rounded-[5px] border border-glass-edge ${i.ok ? 'bg-mint' : 'bg-yellow'}`}
            aria-hidden
          />
          <span>
            {i.label}
            <span className="sr-only"> — {i.ok ? t('done') : t('todo')}</span>
          </span>
        </div>
      ))}
    </Card>
  )
}
