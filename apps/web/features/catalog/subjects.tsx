'use client'

import type { CSSProperties } from 'react'
import type { SubjectRef } from '@/lib/api/types'
import { COLOUR } from '@/components/kit/subject-art'

/** A subject's slug, or `all` (no subject may be called that). */
export type SubjectFilter = string

/** The subjects, set large as one line of text; the chosen one lights up in its colour. */
export function Subjects({
  subjects,
  value,
  onChange,
  label,
}: {
  subjects: SubjectRef[]
  value: SubjectFilter
  onChange: (v: SubjectFilter) => void
  /** The word for “all”, also the name of the group. */
  label: string
}) {
  if (!subjects.length) return null
  const words: [SubjectFilter, string, string?][] = [
    ['all', label],
    ...subjects.map((s): [SubjectFilter, string, string] => [s.slug, s.name, COLOUR[s.colour]]),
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
