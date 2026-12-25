'use client'

import { useTranslations } from 'next-intl'
import type { CSSProperties } from 'react'
import { SUBJECTS, type SubjectId } from '@/lib/subjects'
import { GROUND } from '@/components/kit/subject-art'

export type SubjectFilter = SubjectId | 'all' | 'free'

/** The subjects, set large as one line of text; the chosen one lights up in its colour. */
export function Subjects({
  value,
  onChange,
  label,
  free,
  omit = [],
}: {
  value: SubjectFilter
  onChange: (v: SubjectFilter) => void
  /** The word for “all”, also the name of the group. */
  label: string
  free?: boolean
  omit?: SubjectId[]
}) {
  const c = useTranslations('common')
  const s = useTranslations('subjects')
  const words: [SubjectFilter, string, string?][] = [
    ['all', label],
    ...SUBJECTS.filter((x) => !omit.includes(x.id)).map(
      (x) => [x.id, s(x.id), GROUND[x.id]] as [SubjectFilter, string, string],
    ),
    ...(free ? [['free', c('free')] as [SubjectFilter, string]] : []),
  ]
  return (
    <div role="group" aria-label={label} className="subjects">
      {words.map(([id, word, tint]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          style={tint ? ({ '--tint': tint } as CSSProperties) : undefined}
        >
          {word}
        </button>
      ))}
    </div>
  )
}
