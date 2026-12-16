import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'
import { teachers } from '@/lib/api/public'
import { PageSkeleton } from '@/components/ui/display'
import { ButtonLink } from '@/components/ui/button'
import { CtaBar, Section } from '@/components/kit/sections'
import { TeacherGrid } from '@/features/catalog/teacher-grid'

export async function generateMetadata() {
  const t = await getTranslations('teachers')
  return { title: t('title') }
}

async function List() {
  const t = await getTranslations('teachers')
  return (
    <TeacherGrid
      teachers={await teachers()}
      title={
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl sm:text-[30px]">{t('title')}</h1>
          <p className="text-sm text-muted">{t('sub')}</p>
        </div>
      }
    />
  )
}

/** W1-06 (glass redesign): directory cards and the sign-up strip. */
export default async function TeachersPage() {
  const t = await getTranslations('home')
  return (
    <Section className="sm:pt-12!">
      <Suspense fallback={<PageSkeleton />}>
        <List />
      </Suspense>
      <CtaBar
        title={t('ctaBar')}
        action={
          <ButtonLink href="/register" variant="primary">
            {t('signupNow')}
          </ButtonLink>
        }
      />
    </Section>
  )
}
