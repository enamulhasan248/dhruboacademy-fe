'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/form'
import { Icon } from '@/components/ui/icon'
import { COLOUR } from '@/components/kit/subject-art'
import {
  NO_FILTERS,
  type Filters,
  type Has,
  type Option,
  type Options,
  type Price,
  type Subject,
} from './course-filters'

type Change = (patch: Partial<Filters>) => void
interface Props {
  filters: Filters
  options: Options
  onChange: Change
}

/** Choices a long group (mentors, topics) shows before “Show more”. */
const FEW = 6
const TYPING_MS = 250

function useNames(options: Options) {
  const t = useTranslations('catalog')
  return {
    subject: (v: Subject) => options.subject.find((x) => x.value === v)?.name ?? t('other'),
    price: (v: Price | null) => (v ? t(v) : t('allPrices')),
    /** A shared link can name a mentor who has no courses now. */
    teacher: (id: string) => options.teacher.find((x) => x.value === id)?.name ?? t('mentor'),
    has: (v: Has) => t(v),
    tag: (v: string) => `#${v}`,
  }
}

/** Reports what is typed a moment after the last key, or at once on Enter. */
export function SearchBox({ value, onChange }: { value: string; onChange: (q: string) => void }) {
  const t = useTranslations('catalog')
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const stop = () => {
    clearTimeout(timer.current)
    timer.current = undefined
  }
  useEffect(() => stop, [])
  // A value this box did not send comes from elsewhere (a hashtag, “Clear all”, Back) and replaces the text.
  const sent = useRef(value)
  useEffect(() => {
    if (value === sent.current) return
    stop()
    sent.current = value
    input.current!.value = value
  }, [value])
  const send = () => {
    stop()
    sent.current = input.current!.value.trim()
    onChange(sent.current)
  }
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        send()
      }}
      className="flex w-full items-center gap-2 rounded-full bg-chip px-4 has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-ring"
    >
      <Icon name="search" size={18} className="shrink-0 text-muted" />
      <label htmlFor={id} className="sr-only">
        {t('searchLabel')}
      </label>
      <input
        ref={input}
        id={id}
        type="search"
        defaultValue={value}
        maxLength={100}
        placeholder={t('searchPlaceholder')}
        onChange={() => {
          stop()
          timer.current = setTimeout(send, TYPING_MS)
        }}
        className="min-w-0 flex-1 bg-transparent py-3 text-base text-ink outline-none placeholder:text-muted focus-visible:shadow-none!"
      />
    </form>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="mb-3 text-base font-bold text-ink">{title}</legend>
      {children}
    </fieldset>
  )
}

/** A choice and how many courses it gives; one that gives none is dim but can still be used. */
function Row({ name, count, tint }: { name: string; count: number; tint?: string }) {
  return (
    <span className={`flex justify-between gap-3 text-base ${count ? '' : 'text-muted'}`}>
      <span className="min-w-0 wrap-anywhere" style={{ color: tint }}>
        {name}
      </span>{' '}
      <span className="text-muted tabular-nums">{count}</span>
    </span>
  )
}

function Ticks<T extends string>({
  title,
  options,
  ticked,
  name,
  tint,
  onChange,
}: {
  title: string
  options: Option<T>[]
  ticked: T[]
  name: (v: T) => string
  tint?: (v: T) => string | undefined
  onChange: (ticked: T[]) => void
}) {
  const t = useTranslations('catalog')
  const [all, setAll] = useState(false)
  if (!options.length) return null
  return (
    <Group title={title}>
      {options
        .filter((o, i) => all || i < FEW || ticked.includes(o.value))
        .map((o) => {
          const on = ticked.includes(o.value)
          return (
            <Checkbox
              key={o.value}
              checked={on}
              onChange={() =>
                onChange(on ? ticked.filter((v) => v !== o.value) : [...ticked, o.value])
              }
              label={
                <Row name={name(o.value)} count={o.count} tint={on ? tint?.(o.value) : undefined} />
              }
            />
          )
        })}
      {options.length > FEW && (
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className="self-start"
        >
          {all ? t('showFewer') : t('showMore')}
        </Button>
      )}
    </Group>
  )
}

/** The filter groups of the courses page: beside the courses on wide screens, in a sheet on phones. */
export function FilterPanel({ filters: f, options, onChange }: Props) {
  const t = useTranslations('catalog')
  const names = useNames(options)
  const price = useId()
  return (
    <div className="flex flex-col gap-7">
      <Ticks
        title={t('subject')}
        options={options.subject}
        ticked={f.subject}
        name={names.subject}
        tint={(v) => {
          const colour = options.subject.find((x) => x.value === v)?.colour
          return colour && COLOUR[colour]
        }}
        onChange={(subject) => onChange({ subject })}
      />
      <Group title={t('price')}>
        {options.price.map((o) => (
          <Checkbox
            key={o.value ?? 'all'}
            type="radio"
            name={price}
            checked={f.price === o.value}
            onChange={() => onChange({ price: o.value })}
            label={<Row name={names.price(o.value)} count={o.count} />}
          />
        ))}
      </Group>
      <Ticks
        title={t('mentor')}
        options={options.teacher}
        ticked={f.teacher}
        name={names.teacher}
        onChange={(teacher) => onChange({ teacher })}
      />
      <Ticks
        title={t('includes')}
        options={options.has}
        ticked={f.has}
        name={names.has}
        onChange={(has) => onChange({ has })}
      />
      <Ticks
        title={t('topics')}
        options={options.tag}
        ticked={f.tag}
        name={names.tag}
        onChange={(tag) => onChange({ tag })}
      />
    </div>
  )
}

/** Every active filter as a button that removes it. */
export function FilterChips({ filters: f, options, onChange }: Props) {
  const t = useTranslations('catalog')
  const names = useNames(options)
  const without = <T,>(list: T[], v: T) => list.filter((x) => x !== v)
  const chip = (key: string, name: string, patch: Partial<Filters>) => ({ key, name, patch })
  const chips = [
    ...(f.q ? [chip('q', `“${f.q}”`, { q: '' })] : []),
    ...f.subject.map((v) =>
      chip(`subject-${v}`, names.subject(v), { subject: without(f.subject, v) }),
    ),
    ...(f.price ? [chip('price', names.price(f.price), { price: null })] : []),
    ...f.teacher.map((v) =>
      chip(`teacher-${v}`, names.teacher(v), { teacher: without(f.teacher, v) }),
    ),
    ...f.has.map((v) => chip(`has-${v}`, names.has(v), { has: without(f.has, v) })),
    ...f.tag.map((v) => chip(`tag-${v}`, names.tag(v), { tag: without(f.tag, v) })),
  ]
  if (!chips.length) return null
  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map(({ key, name, patch }) => (
        <button
          key={key}
          type="button"
          aria-label={t('removeFilter', { name })}
          onClick={() => onChange(patch)}
          className="flex max-w-full items-center gap-1.5 rounded-full bg-chip py-1.5 pr-2.5 pl-3.5 text-sm font-medium text-body hover:bg-glow hover:text-ink"
        >
          <span className="truncate">{name}</span>
          <Icon name="x" size={14} className="shrink-0" />
        </button>
      ))}
      <Button variant="ghost" size="sm" onClick={() => onChange(NO_FILTERS)}>
        {t('clearAll')}
      </Button>
    </div>
  )
}
