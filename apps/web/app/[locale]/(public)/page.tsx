import { useTranslations } from 'next-intl'
import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'
import { catalog, homeCarousel, homePage, homeReviews, teachers } from '@/lib/api/public'
import { ButtonLink } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/display'
import { CardGrid } from '@/components/kit/course-bits'
import { ContinueBar } from '@/features/learn/continue-bar'
import { Goo } from '@/features/site/goo'
import { HeroCarousel } from '@/features/site/hero-carousel'
import { DEFAULT_HOME } from '@/features/site/home-page'
import { HomeSections } from '@/features/site/home-sections'
import { Closing, Headline } from '@/features/site/home-text'

export async function generateMetadata() {
  const t = await getTranslations('home')
  return { title: { absolute: t('metaTitle') }, description: t('heroBody') }
}

/** W1-01 Home: the hero carousel, then the sections built on W3-36, all under the turning sky of the layout. */
export default function Home() {
  return (
    <>
      <ContinueBar />
      {/* The section stands outside Suspense: two boundaries right inside the page transition would share its name. */}
      <section className="hero">
        <Suspense fallback={<div aria-hidden className="min-h-svh" />}>
          <Hero />
        </Suspense>
      </section>
      <Suspense fallback={<SectionsFallback />}>
        <HomeBody />
      </Suspense>
    </>
  )
}

/** The admin's carousel (W3-31). Until one is published the headline stands alone, larger (sky.css). */
async function LiveCarousel() {
  const c = await homeCarousel()
  return c && <HeroCarousel slides={c.slides} interval={c.interval} />
}

async function Hero() {
  const [t, live] = await Promise.all([getTranslations('home'), homePage()])
  const { hero } = live?.content ?? DEFAULT_HOME
  return (
    <>
      <Headline hero={hero} />
      <div className="hero-offer">
        {hero.body && <p className="clear">{hero.body}</p>}
        <div className="relative flex shrink-0 justify-center gap-3">
          <Goo>
            <ButtonLink href="/courses" variant="primary" className="text-lg!">
              {t('browse')}
            </ButtonLink>
          </Goo>
          <Suspense fallback={<FreePreview href="/courses" />}>
            <FirstCoursePreview />
          </Suspense>
        </div>
      </div>
      {/* A blank slide while the carousel loads, so the hero never changes layout. */}
      <Suspense
        fallback={
          <div aria-hidden className="hero-slides">
            <div className="slides">
              <div className="slide-card">
                <div className="aspect-video" />
                <div className="slide-foot" />
              </div>
            </div>
            <div className="h-8" />
          </div>
        }
      >
        <LiveCarousel />
      </Suspense>
    </>
  )
}

function FreePreview({ href }: { href: string }) {
  const t = useTranslations('home')
  return (
    <ButtonLink href={href} className="text-lg!">
      {t('freePreview')}
    </ButtonLink>
  )
}

/** “Free Preview” opens the newest course page, where its preview lessons are listed. */
async function FirstCoursePreview() {
  const first = (await catalog())[0]
  return <FreePreview href={first ? `/courses/${first.slug}` : '/courses'} />
}

function SectionsFallback() {
  return (
    <div className="veil px-5 py-20">
      <div className="mx-auto max-w-page">
        <CardGrid>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} lines={6} />
          ))}
        </CardGrid>
      </div>
    </div>
  )
}

/** W3-36: the sections as an admin built them; the built-in layout until first publish. */
async function HomeBody() {
  const [live, catalogList, teacherList, autoReviews] = await Promise.all([
    homePage(),
    catalog(),
    teachers(),
    homeReviews(),
  ])
  const content = live?.content ?? DEFAULT_HOME
  return (
    <>
      <HomeSections
        content={content}
        data={{
          catalog: catalogList,
          teachers: teacherList,
          reviews: live?.reviews ?? {},
          autoReviews,
        }}
      />
      <Closing content={content} />
    </>
  )
}
