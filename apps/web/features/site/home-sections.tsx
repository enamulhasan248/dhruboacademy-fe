import { useTranslations } from 'next-intl'
import type { CSSProperties, ReactNode } from 'react'
import type { Review } from '@/lib/api/endpoints/community'
import type { CourseSummary, TeacherProfile } from '@/lib/api/types'
import { Link } from '@/i18n/navigation'
import { ButtonLink, buttonClass } from '@/components/ui/button'
import { Avatar, EmptyState } from '@/components/ui/display'
import { Icon } from '@/components/ui/icon'
import { PopularCard } from '@/components/kit/course-bits'
import { Faq, Kicker } from '@/components/kit/sections'
import { PopularCourses } from '@/features/catalog/popular-courses'
import { TeacherCard } from '@/features/catalog/teacher-card'
import { Stars } from '@/features/reviews/review-card'
import {
  coursesFor,
  hrefOf,
  INK,
  toneFor,
  type BodySection,
  type HomeButton,
  type HomePageContent,
  type HomeReviews,
  type Pair,
} from './home-page'

/** What the sections show besides their own content: the published catalog, mentors and reviews. */
export interface HomeData {
  catalog: CourseSummary[]
  teachers: TeacherProfile[]
  /** Hand-picked reviews, by id. */
  reviews: HomeReviews
  /** Newest 4–5 star reviews (sections set to automatic). */
  autoReviews: Pick<Review, 'id' | 'rating' | 'body' | 'author' | 'course'>[]
}

const stagger = (i: number, step = 80) => ({ animationDelay: `${i * step}ms` })
/** Space above and below a section: its own setting moved one step by the page's “space between sections”. */
const PADS = ['py-2 sm:py-3', 'py-3 sm:py-5', 'py-5 sm:py-8', 'py-7 sm:py-12', 'py-10 sm:py-16']
const WIDTH = { narrow: 'max-w-[820px]', normal: 'max-w-page', wide: 'max-w-none' }
const COLS = {
  2: '@3xl:grid-cols-2',
  3: '@3xl:grid-cols-3',
  4: '@3xl:grid-cols-2 @5xl:grid-cols-4',
}

/**
 * W1-01 below the carousel, as built on W3-36. Server-safe (no hooks of its own) so the public page renders it
 * on the server and the builder renders it live in its preview. `hl` outlines one section (builder only).
 */
export function HomeSections({
  content,
  data,
  hl,
}: {
  content: HomePageContent
  data: HomeData
  hl?: string | null
}) {
  const pg = content.page
  const gap = { s: -1, m: 0, l: 1 }[pg.gap]
  const out = content.sections.flatMap((s) => {
    if (s.type === 'footer' || !s.on) return []
    const body = <Body s={s} data={data} />
    return [
      <Wrap key={s.id} s={s} pad={PADS[{ s: 1, m: 2, l: 3 }[s.style.pad] + gap]} hl={hl === s.id}>
        {body}
      </Wrap>,
    ]
  })
  return (
    <div
      className={`@container pb-6 ${pg.bg === 'solid' ? 'bg-(--pl) dark:bg-(--pd)' : ''}`}
      style={{ '--pl': pg.light, '--pd': pg.dark } as CSSProperties}
    >
      {out}
    </div>
  )
}

/** Section band: width, padding, and the optional panel (glass, tint or a custom colour per mode). */
function Wrap({
  s,
  pad,
  hl,
  children,
}: {
  s: BodySection
  pad: string
  hl: boolean
  children: ReactNode
}) {
  const y = s.style
  const panel = {
    page: '',
    glass: 'glass p-5 @3xl:p-8',
    tint: 'rounded-[22px] border border-line bg-surface/60 p-5 @3xl:p-8',
    color:
      'rounded-[22px] p-5 @3xl:p-8 text-ink bg-(--sl) dark:bg-(--sd) [--color-ink:var(--il)] dark:[--color-ink:var(--id)] [--color-body:var(--bl)] dark:[--color-body:var(--bd)] [--color-muted:var(--ml)] dark:[--color-muted:var(--md)]',
  }[y.bg]
  const [l, d] = [INK[toneFor(y, 'light')], INK[toneFor(y, 'dark')]]
  const vars =
    y.bg === 'color'
      ? ({
          '--sl': y.light,
          '--sd': y.dark,
          '--il': l.ink,
          '--id': d.ink,
          '--bl': l.body,
          '--bd': d.body,
          '--ml': l.muted,
          '--md': d.muted,
        } as CSSProperties)
      : undefined
  return (
    <section
      data-sec-id={s.id}
      aria-label={s.title || undefined}
      className={`scroll-mt-24 px-4 sm:px-8 ${pad} ${hl ? 'outline-2 -outline-offset-4 outline-sky outline-dashed' : ''}`}
    >
      <div className={`mx-auto flex w-full flex-col gap-6 ${WIDTH[y.width]} ${panel}`} style={vars}>
        {children}
      </div>
    </section>
  )
}

function Head({ s, left = s.style.align === 'left' }: { s: BodySection; left?: boolean }) {
  const kicker = s.kicker && s.kShow !== 'none'
  if (!kicker && !s.title && !s.sub) return null
  return (
    <div
      className={`flex flex-col gap-2.5 ${left ? 'items-start text-left' : 'items-center text-center'}`}
    >
      {kicker && (
        <Kicker darkOnly={s.kShow === 'dark'} className={left ? '' : 'self-center!'}>
          {s.kicker}
        </Kicker>
      )}
      {s.title && <h2 className="text-[24px] sm:text-[32px]">{s.title}</h2>}
      {s.sub && <p className="max-w-[640px] text-[14px] text-body">{s.sub}</p>}
    </div>
  )
}

const paras = (t: string) =>
  t
    .split(/\n\s*\n/)
    .filter((x) => x.trim())
    .map((x, i) => (
      <p key={i} className="max-w-[720px] text-[14.5px] leading-relaxed text-body">
        {x.trim()}
      </p>
    ))

/** Light picture, and the dark one in dark mode (falls back to the light one). */
function ModeImg({ img, alt, className }: { img: Pair; alt: string; className?: string }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- admin-chosen art and uploads */}
      <img
        src={img.light}
        alt={alt}
        className={`${img.dark ? 'dark:hidden' : ''} ${className ?? ''}`}
      />
      {img.dark && (
        // eslint-disable-next-line @next/next/no-img-element -- admin-chosen art and uploads
        <img src={img.dark} alt={alt} className={`hidden dark:block ${className ?? ''}`} />
      )}
    </>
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
  const cls = `${buttonClass({ variant: 'primary' })} rounded-full! ${className ?? ''}`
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
              className={`grid grid-cols-1 gap-5 @md:grid-cols-2 ${s.count === 4 ? '@5xl:grid-cols-4' : '@4xl:grid-cols-3'}`}
            >
              {list.map((c, i) => (
                <li key={c.id} className="flex animate-fade-in" style={stagger(i)}>
                  <PopularCard course={c} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-center text-sm text-muted">{t('noneMatch')}</p>
          )}
        </>
      )
    }
    case 'mentors': {
      const list =
        s.mode === 'manual'
          ? s.ids.flatMap((id) => data.teachers.filter((x) => x.id === id))
          : data.teachers.slice(0, 4)
      if (!list.length) return <Head s={s} />
      return (
        <>
          <Head s={s} />
          <ul className="grid grid-cols-1 gap-4 @md:grid-cols-2 @4xl:grid-cols-4">
            {list.map((x, i) => (
              <li key={x.id} className="animate-fade-in" style={stagger(i)}>
                <TeacherCard teacher={x} />
              </li>
            ))}
          </ul>
        </>
      )
    }
    case 'reviews': {
      const list =
        s.mode === 'manual'
          ? s.ids.flatMap((id) => (data.reviews[id] ? [data.reviews[id]] : []))
          : data.autoReviews
      return (
        <>
          <Head s={s} />
          {list.length > 0 && (
            <ul className="grid grid-cols-1 gap-4 @4xl:grid-cols-3">
              {list.map((r, i) => (
                <li key={r.id} className="animate-fade-in" style={stagger(i, 110)}>
                  <Testimonial review={r} />
                </li>
              ))}
            </ul>
          )}
        </>
      )
    }
    case 'features': {
      const cards = (
        <ul
          className={`grid grid-cols-1 gap-3.5 ${s.cols === 2 ? '@md:grid-cols-2' : `@md:grid-cols-2 ${COLS[s.cols]}`}`}
        >
          {s.items.map((x, i) => (
            <li
              key={i}
              className="flex h-full animate-fade-in items-center gap-3.5 glass p-4 lift dark:border-[rgb(52_211_153/0.3)]!"
              style={stagger(i, 70)}
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-[11px] border border-glass-edge bg-surface text-accent">
                <Icon name={x.icon} size={20} />
              </span>
              <span className="flex min-w-0 flex-col gap-[3px]">
                <b className="text-[14px] font-semibold">{x.t}</b>
                {x.s && <span className="text-xs text-muted">{x.s}</span>}
              </span>
            </li>
          ))}
        </ul>
      )
      // A side picture can be on in one mode and off in the other: draw each layout for the modes it serves.
      const side = {
        light: s.side.light && !!s.img.light,
        dark: s.side.dark && !!(s.img.dark || s.img.light),
      }
      // Literal class names, so Tailwind sees them.
      const only = (light: boolean, dark: boolean, show: 'flex' | 'grid') =>
        light && dark
          ? show
          : light
            ? `${show} dark:hidden`
            : dark
              ? show === 'flex'
                ? 'hidden dark:flex'
                : 'hidden dark:grid'
              : 'hidden'
      return (
        <>
          {(!side.light || !side.dark) && (
            <div className={`flex-col gap-6 ${only(!side.light, !side.dark, 'flex')}`}>
              <Head s={s} />
              <div className={`mx-auto w-full ${s.cols === 2 ? 'max-w-[620px]' : ''}`}>{cards}</div>
            </div>
          )}
          {(side.light || side.dark) && (
            <div
              className={`items-center gap-6 @4xl:grid-cols-[minmax(0,.8fr)_minmax(0,.5fr)_minmax(0,1.2fr)] ${only(side.light, side.dark, 'grid')}`}
            >
              <Head s={s} left />
              <div className="hidden @4xl:block">
                <ModeImg img={s.img} alt="" className="max-h-[210px] w-full object-contain" />
              </div>
              {cards}
            </div>
          )}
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
        <div className="overflow-hidden rounded-[18px] border border-glass-edge">
          <ModeImg img={s.img} alt={s.alt} className="aspect-video w-full object-cover" />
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
        <div className="grid grid-cols-1 items-center gap-6 @3xl:grid-cols-2 @3xl:gap-9">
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
          <ul className={`grid grid-cols-2 gap-4 ${s.items.length > 2 ? '@3xl:grid-cols-4' : ''}`}>
            {s.items.map((x, i) => (
              <li
                key={i}
                className="flex animate-fade-in flex-col items-center gap-1 px-1 py-2 text-center"
                style={stagger(i)}
              >
                <b className="font-[family-name:var(--font-heading)] text-[27px] font-bold tracking-[-.02em] text-ink @3xl:text-[35px]">
                  {x.v}
                </b>
                <span className="text-[12.5px] text-muted">{x.l}</span>
              </li>
            ))}
          </ul>
        </>
      )
    case 'cta':
      return (
        <div className="flex flex-col items-center gap-3.5 text-center">
          {s.title && <h2 className="text-[22px] sm:text-[27px]">{s.title}</h2>}
          {s.sub && <p className="text-[14px] text-body">{s.sub}</p>}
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
              <p key={x.q} className="text-[13.5px] text-body">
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
              const title = <h3 className="text-[17px]">{x.t}</h3>
              return (
                <li
                  key={i}
                  className="relative flex animate-fade-in flex-col overflow-hidden glass rounded-[22px]! p-0! lift"
                  style={stagger(i)}
                >
                  {x.img && (
                    // eslint-disable-next-line @next/next/no-img-element -- admin-chosen art and uploads
                    <img src={x.img} alt="" className="aspect-video w-full object-cover" />
                  )}
                  <div className="flex flex-col gap-1.5 px-[18px] pt-4 pb-[18px]">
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
                    {x.s && <p className="text-[12.5px] text-muted">{x.s}</p>}
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )
  }
}

/** Light: who first, then the quote. Dark: green stars, quote, who at the bottom. */
function Testimonial({ review: r }: { review: HomeData['autoReviews'][number] }) {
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
