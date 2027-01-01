import { getTranslations } from 'next-intl/server'
import { cacheLife, cacheTag } from 'next/cache'
import { Suspense } from 'react'
import { listReviews } from '@/lib/api/endpoints/community'
import { catalog, course as loadCourse, homePage } from '@/lib/api/public'
import { redirect } from '@/i18n/navigation'
import type { AppLocale } from '@/i18n/routing'
import { PageSkeleton } from '@/components/ui/display'
import { PageBody } from '@/components/kit/sections'
import { CourseView } from '@/features/catalog/course-view'
import { OwnerCourse } from '@/features/catalog/owner-course'
import { faqOf } from '@/features/site/home-page'
import { plainText } from '@/components/kit/rich-text'

export async function generateMetadata({ params }: PageProps<'/[locale]/courses/[slug]'>) {
  const { slug } = await params
  const data = await loadCourse(slug)
  if (!data) return { robots: { index: false } }
  const t = await getTranslations('common')
  const { title, thumbnailUrl } = data.course
  return {
    title,
    description: data.course.subtitle ?? plainText(data.course.overview).slice(0, 160),
    // Shared links show the course's own picture; without one, the site's (root layout).
    ...(thumbnailUrl && {
      openGraph: { type: 'website', siteName: t('brand'), images: [thumbnailUrl] },
    }),
  }
}

async function reviewsOf(courseId: string) {
  'use cache'
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 })
  cacheTag(`course:${courseId}`)
  return (await listReviews({ courseId, pageSize: 6 })).items
}

async function Course({ params }: PageProps<'/[locale]/courses/[slug]'>) {
  const { slug, locale } = await params
  const [data, home] = await Promise.all([loadCourse(slug), homePage()])
  const faq = faqOf(home?.content)
  // Not public: owners, admins and enrolled students may still see it (fetched with their token).
  if (!data) return <OwnerCourse slug={slug} faq={faq} />
  if (data.course.slug !== slug)
    redirect({ href: `/courses/${data.course.slug}`, locale: locale as AppLocale })
  const [reviews, all] = await Promise.all([reviewsOf(data.course.id), catalog()])
  const related = all.filter((c) => c.id !== data.course.id).slice(0, 3)
  return (
    <CourseView
      course={data.course}
      outline={data.outline}
      reviews={reviews}
      related={related}
      faq={faq}
    />
  )
}

export default function CoursePage(props: PageProps<'/[locale]/courses/[slug]'>) {
  return (
    <Suspense
      fallback={
        <PageBody>
          <PageSkeleton />
        </PageBody>
      }
    >
      <Course {...props} />
    </Suspense>
  )
}
