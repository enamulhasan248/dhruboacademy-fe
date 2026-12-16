'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { TextField } from '@/components/ui/form'

const BAR = ['bg-[#fda4af]', 'bg-[#fdba74]', 'bg-[#7dd3fc]', 'bg-cta']

/** Prototype strength meter. Advisory only: the API decides (≥ 10 chars, not a common password). */
export function strength(pw: string) {
  return Math.min(
    4,
    (pw.length >= 10 ? 1 : 0) +
      (/[A-Z]/.test(pw) ? 1 : 0) +
      (/\d/.test(pw) ? 1 : 0) +
      (/[^\w\s]/.test(pw) ? 1 : 0),
  )
}

export function PasswordField({
  name = 'password',
  label,
  error,
  meter = true,
  autoComplete = 'new-password',
}: {
  name?: string
  label: string
  error?: string | null
  meter?: boolean
  autoComplete?: string
}) {
  const t = useTranslations('auth')
  const [value, setValue] = useState('')
  const [show, setShow] = useState(false)
  const score = strength(value)
  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <TextField
          name={name}
          type={show ? 'text' : 'password'}
          label={label}
          required
          minLength={10}
          maxLength={128}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          error={error}
          className="pr-16"
        />
        <button
          type="button"
          aria-pressed={show}
          aria-label={t('showPassword')}
          onClick={() => setShow((x) => !x)}
          className="absolute right-2 bottom-[7px] rounded-md px-1.5 py-1 text-xs font-semibold text-muted hover:text-cta"
        >
          {show ? t('hide') : t('show')}
        </button>
      </div>
      {meter && (
        // Slides open once typing starts (prototype SignC).
        <div
          className={`grid transition-[grid-template-rows] duration-300 ease-out-soft ${value ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
        >
          <div className="flex min-h-0 flex-col gap-1.5 overflow-hidden">
            <div className="flex gap-1 pt-0.5" aria-hidden>
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={`h-[5px] flex-1 rounded-full transition-colors duration-300 ${i < score ? BAR[score - 1] : 'bg-[#e2e8f0]'}`}
                />
              ))}
            </div>
            <p className="text-xs text-muted" aria-live="polite">
              {t(`strength.${score as 0 | 1 | 2 | 3 | 4}`)} · {t('passwordRule')}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

/** API field code → message (TOO_SHORT, TOO_LONG, TOO_COMMON; INVALID = same as the current password). */
export function usePasswordError() {
  const t = useTranslations('auth.passwordErrors')
  return (code: string | undefined) =>
    !code
      ? null
      : code === 'TOO_COMMON' || code === 'TOO_LONG' || code === 'INVALID'
        ? t(code)
        : t('TOO_SHORT')
}
