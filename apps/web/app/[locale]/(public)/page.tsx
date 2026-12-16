import { useTranslations } from 'next-intl'
import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'
import { catalog, teachers } from '@/lib/api/public'
import type { CourseSummary, TeacherProfile } from '@/lib/api/types'
import { ButtonLink } from '@/components/ui/button'
import { EmptyState, Skeleton } from '@/components/ui/display'
import { CardGrid, LogoMark, PopularCard } from '@/components/kit/course-bits'
import { CtaBar, Section, Steps } from '@/components/kit/sections'
import { ContinueBar } from '@/features/learn/continue-bar'
import { HeroSearch } from '@/features/catalog/hero-search'
import { TeacherCard } from '@/features/catalog/teacher-card'

export async function generateMetadata() {
  const t = await getTranslations('home')
  return { title: { absolute: t('metaTitle') }, description: t('heroBody') }
}

/** W1-01 (glass redesign): hero, popular courses, how it works, teachers, sign-up strip. */
export default function Home() {
  return (
    <>
      <ContinueBar />
      <Hero />
      <Suspense fallback={<GridFallback />}>
        <Courses />
      </Suspense>
      <HowItWorks />
      <Suspense fallback={null}>
        <Teachers />
      </Suspense>
      <SignupStrip />
    </>
  )
}

/** Staggered entrance for grid items (prototype `rv`). */
const stagger = (i: number, step = 90) => ({ animationDelay: `${i * step}ms` })

const TILES = ['Aa', 'S', 'ক', 'Σ'] as const

function Hero() {
  const t = useTranslations('home')
  return (
    <Section className="pt-8! sm:pt-14!">
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,.65fr)]">
        <div className="flex flex-col gap-[18px]">
          <h1 className="animate-fade-in text-4xl leading-[1.08] tracking-[-.03em] sm:text-[52px]">
            {t('heroTitle')}
          </h1>
          <p className="max-w-[520px] animate-fade-in text-[17px] text-body" style={stagger(1, 80)}>
            {t('heroBody')}
          </p>
          <div className="flex animate-fade-in flex-wrap items-center gap-3" style={stagger(2, 80)}>
            <HeroSearch />
            <ButtonLink href="/courses" variant="primary" trailing="arrow" className="py-[13px]">
              {t('browse')}
            </ButtonLink>
          </div>
        </div>
        <div
          aria-hidden
          className="hidden w-full max-w-[300px] grid-cols-2 gap-4 justify-self-start sm:grid lg:justify-self-end"
        >
          {TILES.map((x, i) => (
            <div
              key={x}
              className="flex aspect-square animate-float items-center justify-center glass rounded-[22px]! bg-[linear-gradient(145deg,rgb(255_255_255/.75),rgb(186_230_253/.55))]! font-bold text-cta"
              style={{
                fontSize: x === 'Aa' ? 44 : 52,
                animationDuration: `${5 + i}s`,
                animationDelay: `${i * 0.6}s`,
              }}
            >
              {x === 'S' ? <LogoMark size={62} /> : x}
            </div>
          ))}
        </div>
      </div>
    </Section>
  )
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
  const courses: CourseSummary[] = await catalog()
  return (
    <Section top>
      <h2 className="text-2xl sm:text-[30px]">{t('popularTitle')}</h2>
      {courses.length ? (
        <>
          <CardGrid>
            {courses.slice(0, 3).map((c, i) => (
              <div key={c.id} className="flex animate-fade-in" style={stagger(i)}>
                <PopularCard course={c} />
              </div>
            ))}
          </CardGrid>
          <div className="flex justify-center">
            <ButtonLink href="/courses" trailing="arrow">
              {t('viewAllCourses')}
            </ButtonLink>
          </div>
        </>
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

function HowItWorks() {
  const t = useTranslations('home')
  return (
    <Section top id="how">
      <h2 className="text-2xl sm:text-[30px]">{t('howTitle')}</h2>
      <Steps
        steps={[
          [t('step1'), t('step1Body')],
          [t('step2'), t('step2Body')],
          [t('step3'), t('step3Body')],
        ]}
      />
    </Section>
  )
}

async function Teachers() {
  const t = await getTranslations('home')
  const list: TeacherProfile[] = await teachers()
  if (!list.length) return null
  return (
    <Section top>
      <h2 className="text-2xl sm:text-[30px]">{t('teachersTitle')}</h2>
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

function SignupStrip() {
  const t = useTranslations('home')
  return (
    <Section top className="pb-6!">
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
