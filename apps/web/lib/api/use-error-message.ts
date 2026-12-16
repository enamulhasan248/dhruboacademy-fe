'use client'

import { useTranslations } from 'next-intl'
import { useCallback } from 'react'
import { isApiError } from './errors'

/** Turns any thrown value into a friendly, translated message; unknown codes get the generic text + reference. */
export function useErrorMessage() {
  const t = useTranslations('errors')
  return useCallback(
    (e: unknown): string => {
      if (!isApiError(e)) return t('generic')
      const key = e.code as Parameters<typeof t>[0]
      if (t.has(key)) return t(key)
      return e.requestId ? `${t('generic')} ${t('reference', { id: e.requestId })}` : t('generic')
    },
    [t],
  )
}
