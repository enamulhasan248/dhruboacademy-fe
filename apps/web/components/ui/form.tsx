'use client'

import { useId, type ComponentProps, type ReactNode } from 'react'

// Prototype `inp`/`field`/`sel`/`chk`/`sw`/`seg`. Native controls; labels always visible.
export const inputClass = (error?: boolean) =>
  `w-full rounded-[10px] border bg-white/85 px-3.5 py-[11px] text-sm text-ink placeholder:text-muted disabled:opacity-60 ${error ? 'border-[#fda4af]' : 'border-[#cbd5e1]'}`

interface FieldBits {
  label?: ReactNode
  error?: string | null
  hint?: ReactNode
  /** Extra class on the wrapper (e.g. flex-1). */
  wrap?: string
}

function FieldWrap({
  id,
  label,
  error,
  hint,
  wrap,
  children,
}: FieldBits & { id: string; children: ReactNode }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${wrap ?? ''}`}>
      {label && (
        <label htmlFor={id} className="text-[13px] font-semibold">
          {label}
        </label>
      )}
      {children}
      {error && (
        <p id={`${id}-err`} className="animate-fade-in text-xs font-semibold text-error">
          {error}
        </p>
      )}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  )
}

function describedBy(id: string, { error, hint }: FieldBits) {
  return [error && `${id}-err`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined
}

export function TextField({
  label,
  error,
  hint,
  wrap,
  className,
  ...rest
}: FieldBits & ComponentProps<'input'>) {
  const auto = useId()
  const id = rest.id ?? auto
  return (
    <FieldWrap id={id} label={label} error={error} hint={hint} wrap={wrap}>
      <input
        id={id}
        aria-invalid={!!error || undefined}
        aria-describedby={describedBy(id, { error, hint })}
        className={`${inputClass(!!error)} ${className ?? ''}`}
        {...rest}
      />
    </FieldWrap>
  )
}

export function TextArea({
  label,
  error,
  hint,
  wrap,
  className,
  rows = 4,
  ...rest
}: FieldBits & ComponentProps<'textarea'>) {
  const auto = useId()
  const id = rest.id ?? auto
  return (
    <FieldWrap id={id} label={label} error={error} hint={hint} wrap={wrap}>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={!!error || undefined}
        aria-describedby={describedBy(id, { error, hint })}
        className={`${inputClass(!!error)} ${className ?? ''}`}
        {...rest}
      />
    </FieldWrap>
  )
}

export function SelectField({
  label,
  error,
  hint,
  wrap,
  className,
  options,
  ...rest
}: FieldBits &
  ComponentProps<'select'> & { options: readonly (readonly [value: string, label: ReactNode])[] }) {
  const auto = useId()
  const id = rest.id ?? auto
  return (
    <FieldWrap id={id} label={label} error={error} hint={hint} wrap={wrap}>
      <select
        id={id}
        aria-invalid={!!error || undefined}
        aria-describedby={describedBy(id, { error, hint })}
        className={`${inputClass(!!error)} ${className ?? ''}`}
        {...rest}
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </FieldWrap>
  )
}

export function Checkbox({
  label,
  type = 'checkbox',
  ...rest
}: { label: ReactNode } & ComponentProps<'input'>) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-sm text-body">
      <input type={type} className="mt-[3px] size-4 shrink-0 accent-cta" {...rest} />
      <span>{label}</span>
    </label>
  )
}

/** Prototype `sw`: a real switch (button role=switch), mint when on. */
export function Switch({
  label,
  sub,
  checked,
  onChange,
  disabled,
}: {
  label: ReactNode
  sub?: ReactNode
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
}) {
  const id = useId()
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-[42px] shrink-0 rounded-full transition-colors duration-300 ${checked ? 'bg-cta' : 'bg-[#cbd5e1]'}`}
      >
        <span
          className={`absolute top-[3px] size-[18px] rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/0.2)] transition-[left] duration-300 ease-out-soft ${checked ? 'left-[21px]' : 'left-[3px]'}`}
        />
      </button>
      <div>
        <div id={id} className="text-sm font-semibold">
          {label}
        </div>
        {sub && <div className="text-xs text-muted">{sub}</div>}
      </div>
    </div>
  )
}

/** Prototype `seg`: a radio group drawn as joined buttons. */
export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: T
  onChange: (v: T) => void
  options: readonly (readonly [T, ReactNode])[]
}) {
  const name = useId()
  return (
    <fieldset className="inline-flex flex-wrap gap-1 rounded-full border border-white/80 bg-white/65 p-1 backdrop-blur-xl">
      <legend className="sr-only">{label}</legend>
      {options.map(([v, l]) => (
        <label
          key={v}
          className={`cursor-pointer rounded-full px-4 py-[7px] text-[13px] font-semibold transition-colors duration-200 has-focus-visible:outline-3 has-focus-visible:outline-[#7dd3fc] ${value === v ? 'bg-cta text-white' : 'text-body hover:bg-white'}`}
        >
          <input
            type="radio"
            name={name}
            value={v}
            checked={value === v}
            onChange={() => onChange(v)}
            className="sr-only"
          />
          {l}
        </label>
      ))}
    </fieldset>
  )
}

/** Reads a submitted form as strings (native forms, no form library: D-045). */
export function formValues(e: { currentTarget: HTMLFormElement }) {
  return Object.fromEntries(
    [...new FormData(e.currentTarget)].map(([k, v]) => [k, typeof v === 'string' ? v : '']),
  ) as Record<string, string>
}
