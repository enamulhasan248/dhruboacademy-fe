'use client'

import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { ErrorPage } from '@/features/static/error-page'

/** W1-30 500: anything a page did not handle itself. */
export default function ErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const t = useTranslations('common')
  return (
    <ErrorPage
      code="500"
      title={t('serverErrorTitle')}
      body={t('serverErrorBody')}
      action={<Button onClick={reset}>{t('retry')}</Button>}
    />
  )
}
