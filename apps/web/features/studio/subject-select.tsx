'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { adminSubjects } from '@/lib/api/endpoints/admin'
import { studioSubjects } from '@/lib/api/endpoints/studio'
import type { Id } from '@/lib/api/types'
import { useCan } from '@/lib/auth/use-can'
import { SelectField } from '@/components/ui/form'

/** The shown subjects, one request for the whole page. A course says only the id of its own. */
export function useSubjects() {
  const q = useQuery({ queryKey: ['studio', 'subjects'], queryFn: studioSubjects })
  return {
    query: q,
    /** null without one, or while it is hidden: as on the public pages. */
    subjectOf: (id: Id | null) => q.data?.find((s) => s.id === id) ?? null,
  }
}

/** Subject of a course: any shown one, or the hidden one it already has (`current`). */
export function SubjectSelect({
  current,
  value,
  onChange,
  refused,
}: {
  current: Id | null
  value: Id | null
  onChange: (id: Id | null) => void
  /** The API did not take it: hidden since the list was loaded. */
  refused?: boolean
}) {
  const t = useTranslations('studio.subject')
  const { query } = useSubjects()
  const shown = query.data ?? []
  const other = !!current && !shown.some((s) => s.id === current)
  // The name of a hidden subject is only in the admin list.
  const all = useQuery({
    queryKey: ['admin', 'subjects'],
    queryFn: adminSubjects,
    enabled: useCan().can('admin.subjects.view') && other && query.isSuccess,
  })
  const name = all.data?.find((s) => s.id === current)?.name
  const currentLabel = !query.isSuccess
    ? t('current')
    : name
      ? t('hidden', { name })
      : t('hiddenUnnamed')
  return (
    <SelectField
      label={t('label')}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value || null)}
      error={query.isError ? t('notLoaded') : refused ? t('invalid') : null}
      options={[
        ['', t('none')],
        ...shown.map((s) => [s.id, s.name] as const),
        ...(other ? [[current, currentLabel] as const] : []),
      ]}
    />
  )
}
