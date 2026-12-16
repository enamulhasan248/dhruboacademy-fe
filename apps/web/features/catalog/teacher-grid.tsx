'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import type { TeacherProfile } from '@/lib/api/types'
import { EmptyState } from '@/components/ui/display'
import { Icon } from '@/components/ui/icon'
import { inputClass } from '@/components/ui/form'
import { TeacherCard } from './teacher-card'

/** W1-06: title row with a name filter pill, then portrait cards (launch has a handful of teachers, filtered here). */
export function TeacherGrid({
  teachers,
  title,
}: {
  teachers: TeacherProfile[]
  title: React.ReactNode
}) {
  const t = useTranslations('teachers')
  const [q, setQ] = useState('')
  const shown = teachers.filter((x) => x.fullName.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        {title}
        <div className="relative w-full sm:w-[260px]">
          <label htmlFor="teacher-q" className="sr-only">
            {t('searchLabel')}
          </label>
          <input
            id="teacher-q"
            type="search"
            placeholder={t('searchPlaceholder')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className={`${inputClass()} rounded-full! border-white/90! bg-white/70! py-[9px] pl-[38px]`}
          />
          <Icon name="search" size={16} className="absolute top-[11px] left-3.5 text-muted" />
        </div>
      </div>
      {shown.length ? (
        <ul className="grid grid-cols-1 gap-[18px] sm:grid-cols-2 lg:grid-cols-4">
          {shown.map((x, i) => (
            <li key={x.id} className="animate-fade-in" style={{ animationDelay: `${i * 90}ms` }}>
              <TeacherCard teacher={x} large />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title={t('none')} />
      )}
    </div>
  )
}
