'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import type { TeacherProfile } from '@/lib/api/types'
import { subjectOf } from '@/lib/subjects'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/display'
import { Subjects, type SubjectFilter } from './subjects'
import { MentorCard } from './teacher-card'

/** W1-06: the subjects over a wall of portraits (launch has a handful of teachers, filtered here). */
export function TeacherGrid({ teachers }: { teachers: TeacherProfile[] }) {
  const t = useTranslations('teachers')
  const c = useTranslations('common')
  const [f, setF] = useState<SubjectFilter>('all')
  const shown = teachers
    .map((x, tint) => ({ x, tint }))
    .filter(({ x }) => f === 'all' || subjectOf(x.headline) === f)
  return (
    <div className="flex flex-col gap-12">
      <Subjects label={c('all')} value={f} onChange={setF} omit={['ict']} />
      {shown.length ? (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-7 lg:grid-cols-4 lg:gap-y-12">
          {shown.map(({ x, tint }) => (
            <li key={x.id}>
              <MentorCard teacher={x} tint={tint} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title={t('noSubject')}
          action={<Button onClick={() => setF('all')}>{t('showAll')}</Button>}
        />
      )}
    </div>
  )
}
