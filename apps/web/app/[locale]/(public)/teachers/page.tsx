import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'
import { teachers } from '@/lib/api/public'
import { PageSkeleton } from '@/components/ui/display'
import { Kicker, Section, Watermark } from '@/components/kit/sections'
import { TeacherGrid } from '@/features/catalog/teacher-grid'

export async function generateMetadata() {
  const t = await getTranslations('teachers')
  return { title: t('title') }
}

async function List() {
  return <TeacherGrid teachers={await teachers()} />
}

/** W1-06 Teachers board (light + dark): watermark hero, subject chips, mentor cards. */
export default async function TeachersPage() {
  const t = await getTranslations('teachers')
  return (
    <Section className="relative pt-9! sm:pt-16!">
      <Watermark className="top-10 text-center sm:top-[30px]">{t('watermark')}</Watermark>
      <div className="relative flex flex-col items-center gap-3.5 text-center">
        <p className="text-sm font-semibold tracking-[.08em] text-body uppercase dark:hidden [:lang(bn)_&]:tracking-normal">
          {t('kicker')}
        </p>
        <Kicker darkOnly className="self-center!">
          {t('kickerDark')}
        </Kicker>
        <h1 className="text-[30px] sm:text-[48px]">
          {t('titleA')} <span className="dark:text-highlight">{t('titleB')}</span>
        </h1>
        <p className="text-base text-body">{t('sub')}</p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <List />
      </Suspense>
    </Section>
  )
}
