'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import type { CourseSummary } from '@/lib/api/types'
import { subjectOf } from '@/lib/subjects'
import { CardGrid, PopularCard } from '@/components/kit/course-bits'
import { SubjectChips, type SubjectFilter } from './subject-chips'

/** Prototype `PopC`: subject chips over three popular cards; an empty subject falls back to all. */
export function PopularCourses({ courses }: { courses: CourseSummary[] }) {
  const t = useTranslations('home')
  const [f, setF] = useState<SubjectFilter>('all')
  const match = courses.filter((c) => f === 'all' || subjectOf(c.title) === f)
  const list = (match.length ? match : courses).slice(0, 3)
  return (
    <>
      <SubjectChips value={f} onChange={setF} allLabel={t('allScience')} />
      <CardGrid>
        {list.map((c, i) => (
          <div
            key={`${f}-${c.id}`}
            className="flex animate-fade-in"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <PopularCard course={c} />
          </div>
        ))}
      </CardGrid>
      {!match.length && <p className="text-center text-sm text-muted">{t('noSubject')}</p>}
    </>
  )
}
