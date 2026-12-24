import { useTranslations } from 'next-intl'
import type { CSSProperties, ReactNode } from 'react'
import type { Review } from '@/lib/api/endpoints/community'
import type { CourseSummary, TeacherProfile } from '@/lib/api/types'
import { Link } from '@/i18n/navigation'
import { ButtonLink, buttonClass } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/display'
import { Icon } from '@/components/ui/icon'
import { CourseCard } from '@/components/kit/course-bits'
import { groundOf, SubjectArt } from '@/components/kit/subject-art'
import { Faq } from '@/components/kit/sections'
import { PopularCourses } from '@/features/catalog/popular-courses'
import { Constellation } from './constellation'
import {
  coursesFor,
  DEFAULT_HOME,
  HOME,
  hrefOf,
  INK,
  toneFor,
  type BodySection,
  type HomeButton,
  type HomePageContent,
  type HomeReviews,
  type Pair,
} from './home-page'
import { MentorOrbit, Portrait } from './orbit'
import { Quotes } from './quotes'

/** What the sections show besides their own content: the published catalog, mentors and reviews. */
export interface HomeData {
  catalog: CourseSummary[]
  teachers: TeacherProfile[]
  /** Hand-picked reviews, by id. */
  reviews: HomeReviews
  /** Newest 4–5 star reviews (sections set to automatic). */
  autoReviews: Pick<Review, 'id' | 'rating' | 'body' | 'author' | 'course'>[]
}

/** Space above and below: a section's own setting moved one step by the page's “space between sections”. */
const PADS = ['py-4', 'py-8', 'py-14 @3xl:py-20', 'py-20 @3xl:py-32', 'py-28 @3xl:py-44']
const WIDTH = { narrow: 'max-w-[820px]', normal: 'max-w-[1240px]', wide: 'max-w-page' }
const COLS = {
  2: '@3xl:grid-cols-2',
  3: '@3xl:grid-cols-3',
  4: '@3xl:grid-cols-2 @5xl:grid-cols-4',
}

/**
 * W1-01 below the hero, as built on W3-36. Server-safe (no hooks of its own) so the public page renders it on the
 * server and the builder renders it in its preview (`all`: also the sections with nothing to show yet); `hl` outlines
 * one section.
 */
export function HomeSections({
  content,
  data,
  all,
  hl,
}: {
  content: HomePageContent
  data: HomeData
  all?: boolean
  hl?: string | null
}) {
  const pg = content.page
  const gap = { s: -1, m: 0, l: 1 }[pg.gap]
  const shown = content.sections.filter(
    // A lone heading reads as a mistake; the builder still shows it.
    (s): s is BodySection => s.type !== 'footer' && s.on && (!!all || !isEmpty(s, data)),
  )
  return (
    <div
      className="@container"
      style={
        // The old theme's near-black, saved with the page before the redesign, is not a colour anyone picked for this one.
        pg.bg === 'solid' && pg.dark.toLowerCase() !== DEFAULT_HOME.page.dark
          ? ({ '--veil': pg.dark } as CSSProperties)
          : undefined
      }
    >
      {shown.map((s) => (
        <section
          key={s.id}
          data-sec-id={s.id}
          // The mentors and a closing call to action stand in the open sky; the rest on a veil, so text stays easy to read.
          className={`${isOrbit(s, data) || s.type === 'cta' ? 'open' : 'veil'} ${hl === s.id ? 'outline-2 -outline-offset-4 outline-sky outline-dashed' : ''}`}
        >
          {isOrbit(s, data) ? (
            <MentorOrbit teachers={mentorsOf(s, data)}>
              <Head s={s} />
            </MentorOrbit>
          ) : (
            <Frame s={s} pad={PADS[{ s: 1, m: 2, l: 3 }[s.style.pad] + gap]}>
              <Body s={s} data={data} />
            </Frame>
          )}
        </section>
      ))}
    </div>
  )
}

const mentorsOf = (s: BodySection & { type: 'mentors' | 'reviews' }, data: HomeData) =>
  s.mode === 'manual'
    ? s.ids.flatMap((id) => data.teachers.filter((x) => x.id === id))
    : data.teachers.slice(0, HOME.mentors)
const reviewsOf = (s: BodySection & { type: 'mentors' | 'reviews' }, data: HomeData) =>
  s.mode === 'manual'
    ? s.ids.flatMap((id) => (data.reviews[id] ? [data.reviews[id]] : []))
    : data.autoReviews
/** Fewer than three mentors would only chase each other round the star. */
const isOrbit = (s: BodySection, data: HomeData): s is BodySection & { type: 'mentors' } =>
  s.type === 'mentors' && mentorsOf(s, data).length > 2
const isEmpty = (s: BodySection, data: HomeData) =>
  (s.type === 'mentors' && !mentorsOf(s, data).length) ||
  (s.type === 'reviews' && !reviewsOf(s, data).length)

/** One section with its own width, padding and optional panel. */
function Frame({ s, pad, children }: { s: BodySection; pad?: string; children: ReactNode }) {
  const y = s.style
  const panel = {
    page: '',
    glass: 'rounded-[28px] bg-(--raised) px-5 py-10 @3xl:p-14',
    tint: 'rounded-[28px] bg-(--raised)/60 px-5 py-10 @3xl:p-14',
    color: 'rounded-[28px] bg-(--s) px-5 py-10 text-ink @3xl:p-14',
  }[y.bg]
  const ink = INK[toneFor(y, 'dark')]
  const vars =
    y.bg === 'color'
      ? ({
          '--s': y.dark,
          '--color-ink': ink.ink,
          '--color-body': ink.body,
          '--color-muted': ink.muted,
        } as CSSProperties)
      : undefined
  return (
    <div className={`px-5 @3xl:px-10 ${pad}`}>
      <div
        className={`mx-auto flex w-full flex-col gap-10 @3xl:gap-14 ${WIDTH[y.width]} ${panel}`}
        style={vars}
      >
        {children}
      </div>
    </div>
  )
}

function Head({ s, left = s.style.align === 'left' }: { s: BodySection; left?: boolean }) {
  const kicker = s.kShow !== 'none' && s.kicker !== s.title ? s.kicker : ''
  if (!s.title && !s.sub && !kicker) return null
  return (
    <div
      className={`flex flex-col gap-4 ${left ? 'items-start text-left' : 'items-center text-center'}`}
    >
      {kicker && <p className="text-[17px] font-semibold text-link">{kicker}</p>}
      {s.title && <h2 className="title">{s.title}</h2>}
      {s.sub && (
        <p className="max-w-[46ch] text-[18px] leading-snug text-pretty text-body @3xl:text-[21px]">
          {s.sub}
        </p>
      )}
    </div>
  )
}

const paras = (t: string) =>
  t
    .split(/\n\s*\n/)
    .filter((x) => x.trim())
    .map((x, i) => (
      <p key={i} className="max-w-[60ch] text-[18px] leading-relaxed text-body">
        {x.trim()}
      </p>
    ))

/** The dark picture, else the light one. The built-in art is neon on black: here only its light is kept. */
function Picture({ img, alt, className }: { img: Pair; alt: string; className?: string }) {
  const src = img.dark || img.light
  const art = src.startsWith('/art/') ? 'mix-blend-screen contrast-125 grayscale' : ''
  return (
    // eslint-disable-next-line @next/next/no-img-element -- admin-chosen art and uploads
    <img src={src} alt={alt} loading="lazy" className={`${art} ${className ?? ''}`} />
  )
}

function Btn({
  b,
  catalog,
  className,
}: {
  b: HomeButton
  catalog: CourseSummary[]
  className?: string
}) {
  const href = b.label ? hrefOf(b.link, catalog) : null
  if (!href) return null
  const cls = `${buttonClass({ variant: 'primary' })} text-[17px]! ${className ?? ''}`
  return b.link.kind === 'url' ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
      {b.label}
      <Icon name="ne" size={15} />
    </a>
  ) : (
    <Link href={href} className={cls}>
      {b.label}
    </Link>
  )
}

function Body({ s, data }: { s: BodySection; data: HomeData }) {
  const t = useTranslations('home')
  const { catalog } = data
  switch (s.type) {
    case 'popular': {
      const list = coursesFor(s, catalog)
      if (!catalog.some((c) => c.status === 'PUBLISHED'))
        return (
          <>
            <Head s={s} />
            <EmptyState
              title={t('emptyTitle')}
              body={t('emptyBody')}
              action={
                <ButtonLink href="/courses" size="sm">
                  {t('browse')}
                </ButtonLink>
              }
            />
          </>
        )
      return (
        <>
          <Head s={s} />
          {list.length ? (
            <PopularCourses
              key={list.map((c) => c.id).join()}
              courses={list}
              chips={s.chips}
              label={s.title || t('popularTitle')}
            />
          ) : (
            <p className="text-center text-sm text-muted">{t('noneMatch')}</p>
          )}
        </>
      )
    }
    case 'courses': {
      const list = coursesFor(s, catalog)
      return (
        <>
          <Head s={s} />
          {list.length ? (
            <ul
              className={`grid grid-cols-1 gap-x-7 gap-y-12 @md:grid-cols-2 ${s.count === 4 ? '@5xl:grid-cols-4' : '@4xl:grid-cols-3'}`}
            >
              {list.map((c) => (
                <li key={c.id} className="flex">
                  <CourseCard brief course={c} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-center text-sm text-muted">{t('noneMatch')}</p>
          )}
        </>
      )
    }
    case 'mentors':
      return (
        <>
          <Head s={s} />
          <ul className="flex flex-wrap justify-center gap-10">
            {mentorsOf(s, data).map((x, i) => (
              <li key={x.id} className="flex w-[240px] flex-col gap-4 text-center">
                <span className="h-[320px]">
                  <Portrait teacher={x} tint={i} />
                </span>
                <b className="text-[22px] leading-tight">{x.fullName}</b>
              </li>
            ))}
          </ul>
        </>
      )
    case 'reviews': {
      const list = reviewsOf(s, data)
      return (
        <>
          <Head s={s} />
          {list.length > 0 && <Quotes reviews={list} />}
        </>
      )
    }
    case 'features': {
      const item = (x: (typeof s.items)[number]) => (
        <>
          <h3 className="text-[27px] leading-[1.08] text-balance @3xl:text-[40px]">{x.t}</h3>
          {x.s && <p className="mt-2 text-[17px] text-body @3xl:text-[19px]">{x.s}</p>}
        </>
      )
      // Two columns: one either side of the line that joins them. More: a plain grid.
      if (s.cols === 2)
        return (
          <>
            <Head s={s} />
            <div className="relative">
              {s.side.dark && (s.img.dark || s.img.light) && (
                <Picture img={s.img} alt="" className="backdrop" />
              )}
              <Constellation items={s.items.map((x, key) => ({ key, body: item(x) }))} />
            </div>
          </>
        )
      return (
        <>
          <Head s={s} />
          <ul className={`grid grid-cols-1 gap-x-12 gap-y-12 @md:grid-cols-2 ${COLS[s.cols]}`}>
            {s.items.map((x, i) => (
              <li key={i}>
                <Icon name={x.icon} size={34} className="mb-4 text-link" />
                {item(x)}
              </li>
            ))}
          </ul>
        </>
      )
    }
    case 'text': {
      const left = s.style.align === 'left'
      return (
        <div
          className={`flex flex-col gap-3.5 ${left ? 'items-start text-left' : 'items-center text-center'}`}
        >
          <Head s={s} />
          {paras(s.body)}
          <Btn b={s.btn} catalog={catalog} />
        </div>
      )
    }
    case 'imageText': {
      const pic = (
        <div className="overflow-hidden rounded-[20px]">
          <Picture img={s.img} alt={s.alt} className="aspect-video w-full object-cover" />
        </div>
      )
      const text = (
        <div className="flex flex-col justify-center gap-3.5">
          <Head s={s} left />
          {paras(s.body)}
          <Btn b={s.btn} catalog={catalog} className="self-start" />
        </div>
      )
      return (
        <div className="grid grid-cols-1 items-center gap-8 @3xl:grid-cols-2 @3xl:gap-16">
          {s.side === 'left'
            ? [<div key="p">{pic}</div>, <div key="t">{text}</div>]
            : [
                <div key="t" className="order-2 @3xl:order-1">
                  {text}
                </div>,
                <div key="p" className="order-1 @3xl:order-2">
                  {pic}
                </div>,
              ]}
        </div>
      )
    }
    case 'stats':
      return (
        <>
          <Head s={s} />
          <ul
            className={`grid grid-cols-2 gap-x-6 gap-y-12 ${s.items.length > 2 ? '@3xl:grid-cols-4' : ''}`}
          >
            {s.items.map((x, i) => (
              <li key={i} className="flex flex-col items-center gap-2 text-center">
                <b className="text-[46px] leading-none font-bold tracking-[-.04em] text-ink @3xl:text-[88px]">
                  {x.v}
                </b>
                <span className="text-[17px] text-body">{x.l}</span>
              </li>
            ))}
          </ul>
        </>
      )
    case 'cta':
      return (
        <div className="flex flex-col items-center gap-7 text-center">
          <Head s={s} left={false} />
          <Btn b={s.btn} catalog={catalog} />
        </div>
      )
    case 'faq':
      return (
        <>
          <Head s={s} />
          <Faq
            items={s.items.map((x) => [
              x.q,
              <p key={x.q} className="text-[17px] text-body">
                {x.a}
              </p>,
            ])}
          />
        </>
      )
    case 'cards':
      return (
        <>
          <Head s={s} />
          <ul className={`grid grid-cols-1 gap-5 @md:grid-cols-2 ${COLS[s.cols]}`}>
            {s.items.map((x, i) => {
              const href = hrefOf(x.link, catalog)
              const title = <h3 className="text-[24px]">{x.t}</h3>
              return (
                <li key={i} className="course group relative flex flex-col gap-4">
                  {x.img.startsWith('/art/course-') ? (
                    <span
                      className="poster aspect-video w-full rounded-[20px]"
                      style={{ background: groundOf(x.t) }}
                    >
                      <SubjectArt
                        title={x.t}
                        className="absolute top-1/2 left-1/2 h-[104%] -translate-1/2"
                      />
                    </span>
                  ) : (
                    x.img && (
                      // eslint-disable-next-line @next/next/no-img-element -- admin-chosen art and uploads
                      <img
                        src={x.img}
                        alt=""
                        loading="lazy"
                        className="aspect-video w-full rounded-[20px] object-cover"
                      />
                    )
                  )}
                  <div className="flex flex-col gap-1.5">
                    {href && x.link.kind === 'url' ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="after:absolute after:inset-0"
                      >
                        {title}
                      </a>
                    ) : href ? (
                      <Link href={href} className="after:absolute after:inset-0">
                        {title}
                      </Link>
                    ) : (
                      title
                    )}
                    {x.s && <p className="text-[16px] text-body">{x.s}</p>}
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )
  }
}
