'use client'

import { useTranslations } from 'next-intl'
import { Suspense, type ReactNode } from 'react'
import { ButtonLink } from '@/components/ui/button'
import { Footer, PublicHeader } from '@/components/shells/public-header'

/** W1-30: one friendly line, home + catalog links. Studio/admin addresses show this same 404 (D-011). */
export function ErrorPage({
  code,
  title,
  body,
  action,
}: {
  code: string
  title: string
  body: string
  action?: ReactNode
}) {
  const t = useTranslations('common')
  return (
    <>
      <Suspense fallback={null}>
        <PublicHeader />
      </Suspense>
      <main
        id="main"
        className="flex flex-1 flex-col items-start gap-4 px-4 py-14 sm:px-8 sm:py-24"
      >
        <div className="mx-auto flex w-full max-w-[700px] flex-col items-start gap-4">
          <div
            className="animate-fade-in bg-[linear-gradient(135deg,#7dd3fc,#1e1b4b)] bg-clip-text text-[90px] leading-none font-bold tracking-[-.04em] text-transparent sm:text-[160px]"
            aria-hidden
          >
            {code}
          </div>
          <h1 className="text-2xl sm:text-[30px]">{title}</h1>
          <p className="max-w-xl text-body">{body}</p>
          <div className="flex flex-wrap gap-2.5">
            {action}
            <ButtonLink href="/" variant="primary">
              {t('goHome')}
            </ButtonLink>
            <ButtonLink href="/courses">{t('browseCourses')}</ButtonLink>
          </div>
        </div>
      </main>
      <Footer />
    </>
  )
}

export function NotFoundPage() {
  const t = useTranslations('common')
  return <ErrorPage code="404" title={t('notFoundTitle')} body={t('notFoundBody')} />
}
