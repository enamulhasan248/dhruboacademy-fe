'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import type { TeacherProfile } from '@/lib/api/types'
import { subjectOf } from '@/lib/subjects'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/display'
import { SubjectChips, type SubjectFilter } from './subject-chips'
import { MentorCard } from './teacher-card'

/** W1-06: subject chips over two-column mentor cards (launch has a handful of teachers, filtered here). */
export function TeacherGrid({ teachers }: { teachers: TeacherProfile[] }) {
  const t = useTranslations('teachers')
  const [f, setF] = useState<SubjectFilter>('all')
  const shown = teachers.filter((x) => f === 'all' || subjectOf(x.headline) === f)
  return (
    <div className="flex flex-col gap-6">
      <SubjectChips value={f} onChange={setF} icons omit={['ict']} />
      {shown.length ? (
        <ul className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {shown.map((x, i) => (
            <li
              key={`${f}-${x.id}`}
              className="animate-fade-in"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <MentorCard teacher={x} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title={t('noSubject')}
          action={
            <Button size="sm" onClick={() => setF('all')}>
              {t('showAll')}
            </Button>
          }
        />
      )}
    </div>
  )
}
