import { useTranslations } from 'next-intl'
import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'
import { catalog, homeCarousel, homePage, homeReviews, teachers } from '@/lib/api/public'
import { ButtonLink } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/display'
import { Icon } from '@/components/ui/icon'
import { CardGrid } from '@/components/kit/course-bits'
import { Equations } from '@/components/kit/motion'
import { Kicker, Section } from '@/components/kit/sections'
import { ContinueBar } from '@/features/learn/continue-bar'
import { HeroCarousel } from '@/features/site/hero-carousel'
import { DEFAULT_HOME } from '@/features/site/home-page'
import { HomeSections } from '@/features/site/home-sections'

export async function generateMetadata() {
  const t = await getTranslations('home')
  return { title: { absolute: t('metaTitle') }, description: t('heroBody') }
}

/** W1-01 Home board (light + dark): hero carousel, then the sections built on W3-36 (popular courses, mentors, reviews…). */
export default function Home() {
  return (
    <>
      <ContinueBar />
      {/* A carousel-sized blank frame while it loads, so the old hero never flashes first. */}
      <Suspense fallback={<CarouselFrame />}>
        <HomeHero />
      </Suspense>
      <Suspense fallback={<GridFallback />}>
        <HomeBody />
      </Suspense>
    </>
  )
}

/** Staggered entrance for grid items (prototype `rv`). */
const stagger = (i: number, step = 90) => ({ animationDelay: `${i * step}ms` })

const EQUATIONS = [
  ['E = mc²', 'left-[12%] top-[14%] text-[20px]'],
  ['F = ma', 'left-[8%] top-[34%] text-xl'],
  ['v = u + at', 'left-[10%] top-[62%] text-xl'],
  ['a² + b² = c²', 'left-[80%] top-[30%] text-xl'],
  ['∫ f(x)dx', 'left-[83%] top-[52%] text-[20px]'],
  ['π', 'left-[74%] top-[46%] text-[32px]'],
] as const

/** The admin's carousel (W3-31), same width as the navbar; the built-in hero until one is published. */
async function HomeHero() {
  const c = await homeCarousel()
  if (!c) return <Hero />
  return (
    <CarouselFrame>
      <HeroCarousel slides={c.slides} interval={c.interval} />
    </CarouselFrame>
  )
}

function CarouselFrame({ children }: { children?: React.ReactNode }) {
  return (
    <div className="relative z-10 px-2.5 pt-4 sm:px-7 sm:pt-5">
      <div className="mx-auto max-w-page">
        {children ?? (
          <div
            aria-hidden
            className="aspect-video w-full animate-pulse rounded-[18px] bg-surface sm:rounded-3xl"
          />
        )}
      </div>
    </div>
  )
}

function Hero() {
  const t = useTranslations('home')
  return (
    <section className="relative px-4 pt-10 pb-10 sm:px-8 sm:pt-[76px] dark:pb-2.5">
      <div className="dark:hidden">
        <Equations items={EQUATIONS} />
        <div
          aria-hidden
          className="absolute top-[60%] right-[3%] hidden animate-float flex-col gap-1.5 glass rounded-[14px]! p-2 lg:flex"
        >
          {(
            [
              ['bolt', t('chipMcq')],
              ['file', t('chipNotes')],
            ] as const
          ).map(([icon, label]) => (
            <span
              key={icon}
              className="flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[10.5px] text-ink"
            >
              <Icon name={icon} size={12} />
              {label}
            </span>
          ))}
        </div>
      </div>
      <div className="relative z-10 mx-auto flex max-w-page flex-col items-center gap-5 text-center">
        <span className="inline-flex animate-fade-in items-center gap-2 rounded-full border border-glass-edge bg-white px-4 py-[7px] text-xs font-medium tracking-[.04em] text-ink shadow-[0_2px_8px_rgb(15_23_42/0.06)] uppercase dark:hidden [:lang(bn)_&]:tracking-normal">
          <span className="size-[9px] rounded-full bg-body" aria-hidden />
          {t('kicker')}
        </span>
        <Kicker darkOnly className="self-center!">
          {t('kicker')}
        </Kicker>
        <h1
          className="animate-fade-in text-[32px] leading-[1.08] sm:text-[54px]"
          style={stagger(1, 70)}
        >
          {t('heroTitle1')}
          <br />
          <span className="dark:text-[#22d39a] dark:[text-shadow:0_0_30px_rgb(16_185_129/0.35)]">
            {t('heroTitle2')}
          </span>
        </h1>
        <p
          className="max-w-[520px] animate-fade-in text-[16px] text-ink/85 dark:text-body"
          style={stagger(2, 70)}
        >
          {t('heroBody')}
        </p>
        <div className="flex animate-fade-in flex-wrap justify-center gap-3" style={stagger(3, 70)}>
          <ButtonLink
            href="/courses"
            variant="primary"
            trailing="arrow"
            className="rounded-full! px-[22px] py-[13px]"
          >
            {t('browse')}
          </ButtonLink>
          <Suspense fallback={<FreePreview href="/courses" />}>
            <FirstCoursePreview />
          </Suspense>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- decorative static art */}
        <img
          src="/art/hero-graph-dark.jpg"
          alt=""
          className="mt-2.5 hidden w-full max-w-[720px] animate-fade-in [mask-image:radial-gradient(ellipse_70%_65%_at_50%_50%,#000_55%,transparent_100%)] dark:block"
          style={stagger(4, 65)}
        />
      </div>
    </section>
  )
}

function FreePreview({ href }: { href: string }) {
  const t = useTranslations('home')
  return (
    <ButtonLink href={href} className="rounded-full! px-[22px] py-[13px]">
      <Icon name="play" size={16} className="hidden dark:inline" />
      {t('freePreview')}
    </ButtonLink>
  )
}

/** “Free Preview” opens the newest course page, where its preview lessons are listed. */
async function FirstCoursePreview() {
  const first = (await catalog())[0]
  return <FreePreview href={first ? `/courses/${first.slug}` : '/courses'} />
}

function GridFallback() {
  return (
    <Section top>
      <CardGrid>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} lines={6} />
        ))}
      </CardGrid>
    </Section>
  )
}

/** W3-36: everything below the carousel as an admin built it; the built-in layout until first publish. */
async function HomeBody() {
  const [live, catalogList, teacherList, autoReviews] = await Promise.all([
    homePage(),
    catalog(),
    teachers(),
    homeReviews(),
  ])
  return (
    <HomeSections
      content={live?.content ?? DEFAULT_HOME}
      data={{
        catalog: catalogList,
        teachers: teacherList,
        reviews: live?.reviews ?? {},
        autoReviews,
      }}
    />
  )
}
