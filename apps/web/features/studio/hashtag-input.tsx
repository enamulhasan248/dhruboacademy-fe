'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useId, useState } from 'react'
import { listHashtags } from '@/lib/api/endpoints/catalog'
import { inputClass } from '@/components/ui/form'
import { Icon } from '@/components/ui/icon'

/** Same rules as the API (courses.dto HASHTAG / HASHTAG_MAX). */
export const HASHTAG = /^[a-z0-9_]{2,30}$/
export const HASHTAG_MAX = 10
export type TagError = 'CHARS' | 'TOO_SHORT' | 'TOO_LONG' | 'DUPLICATE' | 'TOO_MANY'

/** '#Physics' -> 'physics', or why it can't be added. */
export function checkTag(raw: string, tags: string[]): { tag: string } | { error: TagError } {
  const tag = raw.trim().replace(/^#/, '').toLowerCase()
  if (tags.length >= HASHTAG_MAX) return { error: 'TOO_MANY' }
  if (!/^[a-z0-9_]*$/.test(tag)) return { error: 'CHARS' }
  if (tag.length < 2) return { error: 'TOO_SHORT' }
  if (tag.length > 30) return { error: 'TOO_LONG' }
  if (tags.includes(tag)) return { error: 'DUPLICATE' }
  return { tag }
}

/** W2-04 / W2-06 hashtags: Enter, space or comma adds; suggestions come from tags already in use. */
export function HashtagInput({
  value,
  onChange,
}: {
  value: string[]
  onChange: (tags: string[]) => void
}) {
  const t = useTranslations('studio.hashtags')
  const id = useId()
  const [text, setText] = useState('')
  const [error, setError] = useState<TagError | null>(null)
  const used = useQuery({
    queryKey: ['catalog', 'hashtags'],
    queryFn: listHashtags,
    staleTime: 300_000,
  })
  const q = text.trim().replace(/^#/, '').toLowerCase()
  const suggestions = (used.data ?? [])
    .map((x) => x.tag)
    .filter((x) => !value.includes(x) && (!q || x.startsWith(q)))
    .slice(0, 8)

  const add = (raw: string) => {
    if (!raw.trim()) return
    const r = checkTag(raw, value)
    if ('error' in r) return setError(r.error)
    onChange([...value, r.tag])
    setText('')
    setError(null)
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-[13px] font-bold">
          {t('label')}
        </label>
        <span className="text-xs text-muted">
          {value.length} / {HASHTAG_MAX}
        </span>
      </div>
      <div className={`${inputClass(!!error)} flex flex-wrap items-center gap-1.5`}>
        {value.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-full bg-chip px-2.5 py-0.5 text-xs font-semibold text-accent"
          >
            #{tag}
            <button
              type="button"
              aria-label={t('remove', { tag })}
              onClick={() => onChange(value.filter((x) => x !== tag))}
              className="text-muted hover:text-ink"
            >
              <Icon name="x" size={12} />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={text}
          disabled={value.length >= HASHTAG_MAX}
          aria-invalid={!!error}
          aria-describedby={`${id}-hint`}
          placeholder={value.length ? '' : t('placeholder')}
          onChange={(e) => {
            setError(null)
            const v = e.target.value
            if (/[\s,]$/.test(v)) add(v.slice(0, -1))
            else setText(v)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add(text)
            } else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1))
          }}
          onBlur={() => text.trim() && add(text)}
          className="min-w-[140px] flex-1 bg-transparent py-0.5 text-sm outline-none focus-visible:shadow-none!"
        />
      </div>
      {suggestions.length > 0 && value.length < HASHTAG_MAX && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted">{q ? t('matching') : t('used')}</span>
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => add(s)}
              className="rounded-full border border-line bg-chip px-2.5 py-0.5 text-xs font-semibold text-accent hover:bg-hover"
            >
              #{s}
            </button>
          ))}
        </div>
      )}
      <span
        id={`${id}-hint`}
        role={error ? 'alert' : undefined}
        className={`text-xs ${error ? 'text-error' : 'text-muted'}`}
      >
        {error ? t(`err.${error}`) : t('hint')}
      </span>
    </div>
  )
}
