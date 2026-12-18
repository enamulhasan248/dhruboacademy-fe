import { useTranslations } from 'next-intl'
import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'
import { catalog, homeCarousel, homeReviews, teachers } from '@/lib/api/public'
import type { Review } from '@/lib/api/endpoints/community'
import { ButtonLink } from '@/components/ui/button'
import { Avatar, EmptyState, Skeleton } from '@/components/ui/display'
import { Icon, type IconName } from '@/components/ui/icon'
import { CardGrid } from '@/components/kit/course-bits'
import { Equations } from '@/components/kit/motion'
import { Kicker, Section, SectionHead } from '@/components/kit/sections'
import { ContinueBar } from '@/features/learn/continue-bar'
import { PopularCourses } from '@/features/catalog/popular-courses'
import { TeacherCard } from '@/features/catalog/teacher-card'
import { Stars } from '@/features/reviews/review-card'
import { HeroCarousel } from '@/features/site/hero-carousel'

export async function generateMetadata() {
  const t = await getTranslations('home')
  return { title: { absolute: t('metaTitle') }, description: t('heroBody') }
}

/** W1-01 Home board (light + dark): hero carousel, popular courses, why us, mentors, testimonials. */
export default function Home() {
  return (
    <>
      <ContinueBar />
      {/* A carousel-sized blank frame while it loads, so the old hero never flashes first. */}
      <Suspense fallback={<CarouselFrame />}>
        <HomeHero />
      </Suspense>
      <Suspense fallback={<GridFallback />}>
        <Courses />
      </Suspense>
      <WhyUs />
      <Suspense fallback={null}>
        <Mentors />
      </Suspense>
      <Suspense fallback={null}>
        <Testimonials />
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
      <div className="mx-auto max-w-[1180px]">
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
      <div className="relative z-10 mx-auto flex max-w-[1120px] flex-col items-center gap-5 text-center">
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

async function Courses() {
  const t = await getTranslations('home')
  const courses = await catalog()
  return (
    <Section top>
      <SectionHead
        kicker={t('popularKicker')}
        title={t('popularTitle')}
        sub={<span className="dark:hidden">{t('popularSub')}</span>}
      />
      {courses.length ? (
        <PopularCourses courses={courses} />
      ) : (
        <EmptyState
          title={t('emptyTitle')}
          body={t('emptyBody')}
          action={
            <ButtonLink href="/courses" size="sm">
              {t('browse')}
            </ButtonLink>
          }
        />
      )}
    </Section>
  )
}

const WHY: IconName[] = ['users', 'card', 'file', 'users']

function WhyUs() {
  const t = useTranslations('home')
  const cards = (
    <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
      {WHY.map((icon, i) => (
        <li
          key={i}
          className="flex h-full animate-fade-in items-center gap-3.5 glass p-4 lift dark:border-[rgb(52_211_153/0.3)]!"
          style={stagger(i, 70)}
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-[11px] border border-glass-edge bg-surface text-accent dark:hidden">
            <Icon name={icon} size={20} />
          </span>
          <span className="flex min-w-0 flex-col gap-[3px]">
            <b className="text-[14px] font-semibold">{t(`why${i + 1}` as 'why1')}</b>
            <span className="text-xs text-muted">{t(`why${i + 1}Body` as 'why1Body')}</span>
          </span>
        </li>
      ))}
    </ul>
  )
  return (
    <Section top className="pt-6!">
      {/* Light: centred heading, cards between two faint maps. Dark: text, glowing map, cards in a row. */}
      <div className="flex flex-col gap-[26px] dark:hidden">
        <SectionHead title={t('whyTitle')} sub={t('whySub')} />
        <div className="relative">
          {['-left-[2%]', '-right-[2%]'].map((pos) => (
            // eslint-disable-next-line @next/next/no-img-element -- decorative static art
            <img
              key={pos}
              src="/art/about-map-light.jpg"
              alt=""
              aria-hidden
              className={`absolute -top-[30px] hidden w-[200px] opacity-35 mix-blend-multiply grayscale-[.4] lg:block ${pos}`}
            />
          ))}
          <div className="relative mx-auto max-w-[560px]">{cards}</div>
        </div>
      </div>
      <div className="hidden items-center gap-6 dark:grid lg:grid-cols-[minmax(0,.8fr)_minmax(0,.5fr)_minmax(0,1.2fr)]">
        <div className="flex flex-col gap-3">
          <Kicker>{t('whyKicker')}</Kicker>
          <h2 className="text-[26px]">{t('whyTitle')}</h2>
          <p className="text-body">{t('whyAbout')}</p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- decorative static art */}
        <img
          src="/art/about-map-dark.jpg"
          alt=""
          aria-hidden
          className="hidden max-h-[210px] w-full object-contain lg:block"
        />
        {cards}
      </div>
    </Section>
  )
}

async function Mentors() {
  const t = await getTranslations('home')
  const list = await teachers()
  if (!list.length) return null
  return (
    <Section top className="pt-6!">
      <SectionHead
        kicker={t('mentorsTitle')}
        title={t('mentorsTitle')}
        sub={
          <>
            <span className="dark:hidden">{t('mentorsSub')}</span>
            <span className="hidden dark:inline">{t('mentorsSubDark')}</span>
          </>
        }
      />
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {list.slice(0, 4).map((x, i) => (
          <li key={x.id} className="animate-fade-in" style={stagger(i, 80)}>
            <TeacherCard teacher={x} />
          </li>
        ))}
      </ul>
    </Section>
  )
}

async function Testimonials() {
  const t = await getTranslations('home')
  const list = await homeReviews()
  if (!list.length) return null
  return (
    <Section top className="pt-6! pb-6!">
      <SectionHead kicker={t('reviewsKicker')} title={t('reviewsTitle')} sub={t('reviewsSub')} />
      <ul className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {list.map((r, i) => (
          <li key={r.id} className="animate-fade-in" style={stagger(i, 110)}>
            <Testimonial review={r} />
          </li>
        ))}
      </ul>
    </Section>
  )
}

/** Light: who first, then the quote. Dark: green stars, quote, who at the bottom. */
function Testimonial({ review: r }: { review: Review }) {
  const t = useTranslations('reviews')
  const who = (size: number) => (
    <div className="flex items-center gap-3">
      <Avatar name={r.author.fullName} size={size} />
      <div className="flex min-w-0 flex-col gap-0.5">
        <b className="text-[14px] font-semibold dark:text-[12px]">{r.author.fullName}</b>
        <span className="truncate text-xs text-muted">{r.course.title}</span>
      </div>
    </div>
  )
  return (
    <figure className="flex h-full flex-col gap-3 glass p-[22px] lift">
      <div className="hidden dark:block">
        <Stars value={r.rating} label={t('stars', { n: r.rating })} className="text-[#34d399]" />
      </div>
      <div className="dark:hidden">{who(40)}</div>
      <blockquote className="text-[13.5px] text-ink/85">{r.body}</blockquote>
      <figcaption className="mt-auto hidden dark:block">{who(32)}</figcaption>
    </figure>
  )
}
