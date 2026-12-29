'use client'

import { useTranslations } from 'next-intl'
import { publicImage, type AuditRow, type StudioCourse } from '@/lib/api/endpoints/studio'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { StatusBadge, Tag } from '@/components/ui/display'
import { Thumb } from '@/components/kit/course-bits'
import { useSubjects } from './subject-select'

/** Prototype `courseCard(c, {studio})`: status, students, last edited; opens the workspace. */
export function StudioCourseCard({ course }: { course: StudioCourse }) {
  const t = useTranslations('studio')
  const f = useFormat()
  const { subjectOf } = useSubjects()
  return (
    <article className="course group relative flex min-w-0 flex-col overflow-hidden glass lift">
      <Thumb
        course={{
          id: course.id,
          subject: subjectOf(course.subjectId),
          thumbnailUrl: publicImage(course.thumbnailMediaId),
        }}
        className="rounded-none!"
      />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap gap-1.5">
          <StatusBadge status={course.status} />
          {course.myRole === 'COURSE_ADMIN' && (
            <Tag color="bg-yellow">{t('nav.role.COURSE_ADMIN')}</Tag>
          )}
        </div>
        <h3 className="text-xl leading-tight">
          <Link href={`/studio/courses/${course.id}`} className="after:absolute after:inset-0">
            {course.title}
          </Link>
        </h3>
        <div className="flex-1" />
        <div className="flex justify-between text-sm text-muted">
          <span>{t('studentCount', { n: course.students ?? 0 })}</span>
          <span>{t('edited', { date: f.date(course.updatedAt) })}</span>
        </div>
      </div>
    </article>
  )
}

/** One line of the audit trail in plain words: "Nusrat · COURSE_PRICE_CHANGED". */
export function useAuditLabel() {
  const t = useTranslations('audit')
  return (r: AuditRow) => {
    const key = (r.action ?? `${r.table}.${r.operation}`) as Parameters<typeof t>[0]
    if (t.has(key)) return t(key)
    const table = `tables.${r.table}` as Parameters<typeof t>[0]
    return `${t.has(table) ? t(table) : r.table} · ${t(`op.${r.operation}`)}`
  }
}

/** "Saved" / "Saving…" / "Not saved" chip for autosaving editors. */
export function SaveState({ state }: { state: 'saved' | 'saving' | 'dirty' | 'error' }) {
  const t = useTranslations('common')
  const s = useTranslations('studio')
  return (
    <span
      className={`text-xs ${state === 'error' ? 'font-bold text-error' : 'text-muted'}`}
      aria-live="polite"
    >
      {state === 'saving'
        ? t('saving')
        : state === 'saved'
          ? `✓ ${t('saved')}`
          : state === 'error'
            ? s('saveFailed')
            : s('unsaved')}
    </span>
  )
}
