import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'
import { teachers } from '@/lib/api/public'
import { PageSkeleton } from '@/components/ui/display'
import { PageHead, Section } from '@/components/kit/sections'
import { TeacherGrid } from '@/features/catalog/teacher-grid'

export async function generateMetadata() {
  const t = await getTranslations('teachers')
  return { title: t('title') }
}

async function List() {
  return <TeacherGrid teachers={await teachers()} />
}

/** W1-06 Mentors: title, subjects, portraits. */
export default async function TeachersPage() {
  const t = await getTranslations('teachers')
  return (
    <Section>
      <PageHead title={`${t('titleA')} ${t('titleB')}`} sub={t('sub')} />
      <Suspense fallback={<PageSkeleton />}>
        <List />
      </Suspense>
    </Section>
  )
}
