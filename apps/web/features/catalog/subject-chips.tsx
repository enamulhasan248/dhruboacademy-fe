'use client'

import { useTranslations } from 'next-intl'
import { SUBJECTS, type SubjectId } from '@/lib/subjects'
import { Icon } from '@/components/ui/icon'

export type SubjectFilter = SubjectId | 'all' | 'free'

/** Prototype `subjChips`: one pressed chip at a time. */
export function SubjectChips({
  value,
  onChange,
  allLabel,
  icons,
  free,
  omit = [],
  className,
}: {
  value: SubjectFilter
  onChange: (v: SubjectFilter) => void
  allLabel?: string
  icons?: boolean
  free?: boolean
  omit?: SubjectId[]
  className?: string
}) {
  const t = useTranslations('subjects')
  const c = useTranslations('common')
  const chips: [SubjectFilter, string, Parameters<typeof Icon>[0]['name']][] = [
    ['all', allLabel ?? c('all'), 'grid'],
    ...SUBJECTS.filter((s) => !omit.includes(s.id)).map(
      (s) => [s.id, t(s.id), s.icon] as [SubjectFilter, string, typeof s.icon],
    ),
    ...(free ? [['free', c('free'), 'coin'] as [SubjectFilter, string, 'coin']] : []),
  ]
  return (
    <div role="group" className={`flex flex-wrap justify-center gap-2 ${className ?? ''}`}>
      {chips.map(([id, label, icon]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={`inline-flex items-center gap-[7px] rounded-full border px-4 py-2 text-[12px] font-semibold whitespace-nowrap backdrop-blur-md transition-colors duration-200 hover:shadow-[0_4px_12px_rgb(15_23_42/0.1)] ${value === id ? 'border-transparent bg-cta text-white dark:shadow-[0_0_16px_rgb(25_201_143/0.35)]' : 'border-line bg-chip text-body'}`}
        >
          {icons && <Icon name={icon} size={15} />}
          {label}
        </button>
      ))}
    </div>
  )
}
