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

export async function generateMetadata() {
  const t = await getTranslations('home')
  return { title: { absolute: t('metaTitle') }, description: t('heroBody') }
}

/** W1-01 Home: the hero carousel, then the sections built on W3-36, all under the turning sky of the layout. */
export default function Home() {
  return (
    <>
      <ContinueBar />
      <Hero />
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

function Hero() {
  const t = useTranslations('home')
  return (
    <section className="hero">
      <h1>
        <span>
          <span>{t('heroTitle1')}</span>
        </span>{' '}
        <span>
          <span>{t('heroTitle2')}</span>
        </span>
      </h1>
      <div className="hero-offer">
        <p className="clear">{t('heroBody')}</p>
        <div className="relative flex shrink-0 justify-center gap-3">
          <Goo>
            <ButtonLink href="/courses" variant="primary" className="text-[17px]!">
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
            <div className="h-10" />
          </div>
        }
      >
        <LiveCarousel />
      </Suspense>
    </section>
  )
}

function FreePreview({ href }: { href: string }) {
  const t = useTranslations('home')
  return (
    <ButtonLink href={href} className="text-[17px]!">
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

/** The last thing on the page: the trails close into circles, and the name is explained. */
function Close() {
  const t = useTranslations('home')
  return (
    <section className="open close">
      <h2 className="title">{t('sky.title')}</h2>
      <p className="clear max-w-[46ch] text-[18px] leading-snug text-balance text-body sm:text-[21px]">
        {t('sky.body')}
      </p>
      <ButtonLink href="/courses" variant="primary" className="text-[17px]!">
        {t('browse')}
      </ButtonLink>
    </section>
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
  const last = content.sections.filter((s) => s.on && s.type !== 'footer').at(-1)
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
      {/* An admin's own closing call to action takes its place. */}
      {last?.type !== 'cta' && <Close />}
    </>
  )
}
