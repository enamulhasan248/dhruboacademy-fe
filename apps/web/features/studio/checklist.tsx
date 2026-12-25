'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { courseNodes, type StudioCourse } from '@/lib/api/endpoints/studio'
import { plainText } from '@/components/kit/rich-text'
import { Card } from '@/components/ui/display'
import { Icon } from '@/components/ui/icon'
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
      <h2 className="text-lg">{t('title')}</h2>
      <CheckRows items={items} />
    </Card>
  )
}

/** Done = a tick, still to do = an empty ring. */
export function CheckRows({ items }: { items: { ok: boolean; label: string }[] }) {
  const t = useTranslations('studio.check')
  return items.map((i) => (
    <div key={i.label} className="flex items-start gap-2.5 text-[15px]">
      <span
        className={`mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full ${i.ok ? 'bg-ok text-white' : 'border-2 border-accent'}`}
        aria-hidden
      >
        {i.ok && <Icon name="check" size={11} />}
      </span>
      <span>
        {i.label}
        <span className="sr-only">, {i.ok ? t('done') : t('todo')}</span>
      </span>
    </div>
  ))
}
