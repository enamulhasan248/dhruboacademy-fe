import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { teacher } from '@/lib/api/public'
import { Avatar, PageSkeleton, Tag } from '@/components/ui/display'
import { Breadcrumb } from '@/components/kit/breadcrumb'
import { CardGrid, CourseCard } from '@/components/kit/course-bits'
import { Section } from '@/components/kit/sections'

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
      <div className="flex animate-fade-in flex-col items-start gap-7 glass p-[22px] sm:flex-row sm:items-center sm:p-8">
        <Avatar name={x.fullName} url={x.avatarUrl} size={136} />
        <div className="flex flex-col gap-2.5">
          <h1 className="text-3xl sm:text-[40px]">{x.fullName}</h1>
          {x.headline && (
            <div>
              <Tag color="bg-glow/60">{x.headline}</Tag>
            </div>
          )}
          {x.bio && <p className="max-w-[620px] whitespace-pre-line text-body">{x.bio}</p>}
        </div>
      </div>
      <h2 className="text-2xl sm:text-[30px]">{t('coursesTaught')}</h2>
      <CardGrid>
        {data.courses.map((c, i) => (
          <div
            key={c.id}
            className="flex animate-fade-in"
            style={{ animationDelay: `${i * 80}ms` }}
          >
            <CourseCard course={c} />
          </div>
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
