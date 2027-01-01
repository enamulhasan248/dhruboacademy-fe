'use client'

import { Can } from '@/components/auth/can'
import { useTranslations } from 'next-intl'
import { ButtonLink } from '@/components/ui/button'
import { Card, Kpi } from '@/components/ui/display'
import { Checklist, usePublishChecklist } from '@/features/studio/checklist'
import { useWorkspace } from '@/features/studio/use-workspace'

/** W2-05 landing: counts, publish checklist, quick links. */
export default function WorkspaceOverview() {
  const t = useTranslations('studio.ws')
  const { course, id } = useWorkspace()
  const check = usePublishChecklist(course!)
  const count = (type: string) => check.counts.filter((n) => n.nodeType === type).length
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-4">
        <Kpi label={t('chapters')} value={count('CHAPTER')} />
        <Kpi label={t('lessons')} value={count('LESSON')} />
        <Kpi label={t('quizzes')} value={count('QUIZ')} />
      </div>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <Checklist items={check.items} />
        <Card>
          <h2 className="text-base">{t('quickLinks')}</h2>
          <Can open="/studio/courses/x/content">
            <ButtonLink trailing="arrow" href={`/studio/courses/${id}/content`}>
              {t('openOutline')}
            </ButtonLink>
          </Can>
          <ButtonLink trailing="arrow" href={`/studio/courses/${id}/details`}>
            {t('details')}
          </ButtonLink>
          <Can open="/studio/courses/x/students">
            <ButtonLink trailing="arrow" href={`/studio/courses/${id}/students`}>
              {t('students')}
            </ButtonLink>
          </Can>
        </Card>
      </div>
    </div>
  )
}
