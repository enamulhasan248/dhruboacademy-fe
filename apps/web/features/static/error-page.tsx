'use client'

import { useTranslations } from 'next-intl'
import { Suspense, type ReactNode } from 'react'
import { ButtonLink } from '@/components/ui/button'
import { Sky } from '@/features/site/sky'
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
      <Sky>
        <main
          id="main"
          className="page-head flex flex-1 flex-col items-center justify-center gap-5 px-5 py-16 text-center"
        >
          <div
            className="text-[34vw] leading-[.8] font-bold tracking-[-.05em] text-accent sm:text-[240px]"
            aria-hidden
          >
            {code}
          </div>
          <h1 className="text-[32px] text-balance sm:text-[48px]">{title}</h1>
          <p className="clear max-w-[46ch] text-[17px] text-body sm:text-[20px]">{body}</p>
          <div className="mt-2 flex flex-wrap justify-center gap-3">
            {action}
            <ButtonLink href="/" variant="primary">
              {t('goHome')}
            </ButtonLink>
            <ButtonLink href="/courses">{t('browseCourses')}</ButtonLink>
          </div>
        </main>
      </Sky>
      <Footer />
    </>
  )
}

export function NotFoundPage() {
  const t = useTranslations('common')
  return <ErrorPage code="404" title={t('notFoundTitle')} body={t('notFoundBody')} />
}
