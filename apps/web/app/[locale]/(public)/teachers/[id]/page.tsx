import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { teacher } from '@/lib/api/public'
import { PageSkeleton } from '@/components/ui/display'
import { Breadcrumb } from '@/components/kit/breadcrumb'
import { CardGrid, CourseCard } from '@/components/kit/course-bits'
import { Section } from '@/components/kit/sections'
import { Face } from '@/features/site/mentors'

const UUID = /^[0-9a-f-]{36}$/

export async function generateMetadata({ params }: PageProps<'/[locale]/teachers/[id]'>) {
  const { id } = await params
  const data = UUID.test(id) ? await teacher(id) : null
  return data
    ? { title: data.teacher.fullName, description: data.teacher.headline ?? undefined }
    : {}
}

async function Profile({ params }: PageProps<'/[locale]/teachers/[id]'>) {
  const { id } = await params
  const data = UUID.test(id) ? await teacher(id) : null
  if (!data) notFound()
  const t = await getTranslations('teachers')
  const x = data.teacher
  return (
    <>
      <Breadcrumb items={[{ href: '/teachers', label: t('title') }, { label: x.fullName }]} />
      <div className="page-head grid items-center gap-8 pb-10 sm:grid-cols-[minmax(0,360px)_1fr] sm:gap-14">
        <div className="aspect-[4/5] w-full max-w-[360px]">
          <Face teacher={x} tint={x.fullName.length} />
        </div>
        <div className="flex flex-col gap-5">
          <h1 className="page-title">{x.fullName}</h1>
          {x.headline && <p className="text-[20px] text-accent sm:text-[24px]">{x.headline}</p>}
          {x.bio && (
            <p className="clear max-w-[60ch] text-[17px] leading-relaxed whitespace-pre-line text-body">
              {x.bio}
            </p>
          )}
        </div>
      </div>
      <h2 className="text-[30px] sm:text-[44px]">{t('coursesTaught')}</h2>
      <CardGrid>
        {data.courses.map((c) => (
          <CourseCard key={c.id} course={c} />
        ))}
      </CardGrid>
    </>
  )
}

export default function TeacherPage(props: PageProps<'/[locale]/teachers/[id]'>) {
  return (
    <Section>
      <Suspense fallback={<PageSkeleton />}>
        <Profile {...props} />
      </Suspense>
    </Section>
  )
}
