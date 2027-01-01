import { request } from '@/lib/api/client'
import type { Review } from '@/lib/api/endpoints/community'
import type { CourseSummary, IsoDate } from '@/lib/api/types'
import { CAROUSEL_PAGES, HTTPS, pictureOf, type CarouselPage, type Pair } from './carousel'

// Home page builder (W3-36): everything below the hero carousel, plus the footer of every public page.
// Stored as site page 'homepage' (same draft / publish / history API as About and Contact). The API checks the
// same rules (apps/api/src/modules/site/home-page.ts); keep the two in step.

export const HOME = {
  maxSections: 30,
  popular: 12,
  mentors: 8,
  reviews: 6,
  courses: 4,
  items: 8,
  faq: 10,
  stats: 4,
} as const
export const REQUIRED = ['popular', 'mentors', 'reviews', 'footer'] as const
export const EXTRA = [
  'features',
  'text',
  'imageText',
  'courses',
  'stats',
  'cta',
  'faq',
  'cards',
] as const
export type SectionType = (typeof REQUIRED)[number] | (typeof EXTRA)[number]
export const FOOTER_PAGES = [
  '/courses',
  '/teachers',
  '/about',
  '/contact',
  '/privacy',
  '/terms',
  '/refund-policy',
] as const
export const ICONS = [
  'users',
  'book',
  'file',
  'card',
  'trophy',
  'cert',
  'bolt',
  'atom',
  'flask',
  'sigma',
  'leaf',
  'cpu',
  'shield',
  'video',
  'globe',
  'phone',
  'star',
  'clock',
  'chart',
  'quiz',
  'layers',
  'cash',
] as const
export const HASHTAG = /^[a-z0-9_]{2,30}$/

export type HomeLink =
  | { kind: 'course'; courseId: string }
  | { kind: 'page'; page: CarouselPage }
  | { kind: 'url'; url: string }
export interface HomeButton {
  label: string
  link: HomeLink
}
export interface Look {
  bg: 'page' | 'glass' | 'tint' | 'color'
  /** From when the site had a light mode: kept as saved, not shown. Same for the other `light` fields. */
  light: string
  dark: string
  tone: 'auto' | 'dark' | 'light'
  pad: 's' | 'm' | 'l'
  width: 'narrow' | 'normal' | 'wide'
  align: 'center' | 'left'
}
interface Head {
  id: string
  on: boolean
  kicker: string
  /** Whether the small label shows: `both` and `dark` do. */
  kShow: 'both' | 'dark' | 'none'
  title: string
  sub: string
  style: Look
}
export type { Pair }
export type PopularSection = Head & {
  type: 'popular'
  mode: 'auto' | 'manual' | 'tag'
  ids: string[]
  tag: string
  chips: boolean
}
export type PeopleSection = Head & {
  type: 'mentors' | 'reviews'
  mode: 'auto' | 'manual'
  ids: string[]
}
export type CoursesSection = Head & {
  type: 'courses'
  mode: 'manual' | 'tag'
  ids: string[]
  tag: string
  count: 3 | 4
}
export type FeaturesSection = Head & {
  type: 'features'
  cols: 2 | 3 | 4
  items: { icon: (typeof ICONS)[number]; t: string; s: string }[]
  img: Pair
  side: { light: boolean; dark: boolean }
}
export type TextSection = Head & { type: 'text'; body: string; btn: HomeButton }
export type ImageTextSection = Head & {
  type: 'imageText'
  body: string
  img: Pair
  alt: string
  side: 'left' | 'right'
  btn: HomeButton
}
export type StatsSection = Head & { type: 'stats'; items: { v: string; l: string }[] }
export type CtaSection = Head & { type: 'cta'; btn: HomeButton }
export type FaqSection = Head & { type: 'faq'; items: { q: string; a: string }[] }
export type CardsSection = Head & {
  type: 'cards'
  cols: 2 | 3 | 4
  items: { img: string; t: string; s: string; link: HomeLink }[]
}
export interface FooterSection {
  id: string
  type: 'footer'
  on: true
  tagline: string
  links: { page: (typeof FOOTER_PAGES)[number]; label: string; on: boolean }[]
  pay: boolean
  payNote: string
  copy: string
}
export type BodySection =
  | PopularSection
  | PeopleSection
  | CoursesSection
  | FeaturesSection
  | TextSection
  | ImageTextSection
  | StatsSection
  | CtaSection
  | FaqSection
  | CardsSection
export type HomeSection = BodySection | FooterSection
export interface HomePageContent {
  page: { bg: 'brand' | 'solid'; light: string; dark: string; gap: 's' | 'm' | 'l' }
  /** The headline above the carousel. */
  hero: { line1: string; line2: string; body: string }
  /** The last words of the page, shown unless its last section is a call to action. */
  close: { title: string; body: string }
  sections: HomeSection[]
}
/** Reviews hand-picked on the home page, resolved by the API (visible ones only). */
export type HomeReviews = Record<
  string,
  Pick<Review, 'id' | 'rating' | 'body' | 'author' | 'course'>
>

// ---- contrast (WCAG): body text on a custom section colour ----
/** Text colours by tone: 'dark' = dark text (for light backgrounds). */
export const INK = {
  dark: { ink: '#0f172a', body: '#334155', muted: '#475569' },
  light: { ink: '#f8fafc', body: '#e2e8f0', muted: '#cbd5e1' },
} as const
const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((x) => {
    const c = x / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const HEX = /^#[0-9a-f]{6}$/i
export const toneFor = (y: Pick<Look, 'tone' | 'dark'>) =>
  y.tone !== 'auto' ? y.tone : lum(y.dark) > 0.3 ? 'dark' : 'light'
export function contrastOf(y: Pick<Look, 'tone' | 'dark'>) {
  if (!HEX.test(y.dark)) return 1
  const [a, b] = [lum(y.dark), lum(INK[toneFor(y)].body)]
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

// ---- defaults ----
export const look = (o: Partial<Look> = {}): Look => ({
  bg: 'page',
  light: '#ffffff',
  dark: '#0e1614',
  tone: 'auto',
  pad: 'm',
  width: 'normal',
  align: 'center',
  ...o,
})
const head = (
  kicker: string,
  title: string,
  sub = '',
  kShow: Head['kShow'] = 'both',
  style = look(),
) => ({ on: true, kicker, kShow, title, sub, style })
const toCourses: HomeLink = { kind: 'page', page: '/courses' }

export const DEFAULT_FOOTER: FooterSection = {
  id: 'footer',
  type: 'footer',
  on: true,
  tagline: 'Empowering HSC Science students across Bangladesh.',
  links: (
    [
      ['/courses', 'Courses'],
      ['/teachers', 'Mentors'],
      ['/about', 'About Us'],
      ['/contact', 'Contact'],
      ['/privacy', 'Privacy'],
      ['/terms', 'Terms'],
      ['/refund-policy', 'Refund policy'],
    ] as const
  ).map(([page, label]) => ({ page, label, on: true })),
  pay: true,
  payNote: '100% secure payment partners',
  copy: '© 2026 Dhrubo Academy.',
}

/** Built-in home page: shown until an admin publishes one (today's board layout). */
export const DEFAULT_HOME: HomePageContent = {
  page: { bg: 'brand', light: '#f4f7fb', dark: '#060a09', gap: 'm' },
  hero: {
    line1: 'Master HSC Science.',
    line2: 'Conquer Your Board Exams.',
    body: 'Recorded classes, PDF notes, MCQ model tests & live mentorship in Bangla and English.',
  },
  close: {
    title: 'The sky turns. Dhrubo stays.',
    body: 'Dhrubo (ধ্রুব) is the Pole Star, the one star that holds still while the others circle it. Pick a course and start from there.',
  },
  sections: [
    {
      id: 'popular',
      type: 'popular',
      ...head(
        'Popular Sciences',
        'Popular Courses',
        'Targeted programs designed for Board & Admission excellence',
        'none',
        look({ width: 'wide' }),
      ),
      mode: 'auto',
      ids: [],
      tag: '',
      chips: true,
    },
    {
      id: 'why',
      type: 'features',
      ...head(
        'About Us',
        'Built for HSC Science Students',
        'Tailored education ecosystem aligned with the NCTB syllabus',
        'none',
      ),
      cols: 2,
      items: [
        { icon: 'users', t: '15K+ Science Students', s: 'Active learners across 64 districts' },
        { icon: 'card', t: 'bKash, Nagad, SSLCommerz', s: '100% secure instant payments' },
        { icon: 'file', t: 'PDF Notes & MCQ', s: '10,000+ topic-wise practice questions' },
        {
          icon: 'users',
          t: 'BUET & DMC Mentors',
          s: 'Guided by top engineering & medical educators',
        },
      ],
      img: { light: '/art/about-map-light.jpg', dark: '/art/about-map-dark.jpg' },
      side: { light: false, dark: true },
    },
    {
      id: 'mentors',
      type: 'mentors',
      ...head(
        'Our Mentors',
        'Our Mentors',
        "Learn from Bangladesh's top university graduates and educators",
        'none',
      ),
      mode: 'auto',
      ids: [],
    },
    {
      id: 'reviews',
      type: 'reviews',
      ...head(
        'Testimonials',
        'What HSC Science Students Say',
        'Success stories from board examinees and university aspirants',
        'none',
      ),
      mode: 'auto',
      ids: [],
    },
    {
      id: 'faq',
      type: 'faq',
      ...head('FAQ', 'Questions students ask', '', 'none', look({ width: 'narrow' })),
      items: [
        {
          q: 'When do I get access after paying?',
          a: 'As soon as your payment is confirmed.',
        },
        {
          q: 'Can I get a refund?',
          a: 'Our refund policy explains when and how you can ask for one.',
        },
        {
          q: 'Can I preview before buying?',
          a: 'Yes. Lessons marked Free Preview open without an account.',
        },
      ],
    },
    DEFAULT_FOOTER,
  ],
}

/** Required too, but of types an admin may also add more of: known by their ids. After whom a missing one goes. */
const REQUIRED_IDS = [
  { id: 'why', type: 'features', after: 'popular' },
  { id: 'faq', type: 'faq', after: 'reviews' },
] as const
export const isRequired = (s: HomeSection) =>
  (REQUIRED as readonly string[]).includes(s.type) ||
  REQUIRED_IDS.some((r) => r.id === s.id && r.type === s.type)

/**
 * A page saved before About us, the FAQ, the headline and the closing block were required, made complete: its first
 * shown section of the type (else its first) becomes the required one, else the built-in one is added.
 */
export function withRequired(c: HomePageContent): HomePageContent {
  const sections = [...c.sections]
  for (const { id, type, after } of REQUIRED_IDS) {
    const of = sections.filter((s) => s.type === type)
    const own = of.find((s) => s.id === id) ?? of.find((s) => s.on) ?? of[0]
    if (own) sections[sections.indexOf(own)] = { ...own, id, on: true } as HomeSection
    else
      sections.splice(
        sections.findIndex((s) => s.type === after) + 1,
        0,
        DEFAULT_HOME.sections.find((s) => s.id === id)!,
      )
  }
  return { ...c, hero: c.hero ?? DEFAULT_HOME.hero, close: c.close ?? DEFAULT_HOME.close, sections }
}

/** A new extra section with sample content to edit. */
export function newSection(type: (typeof EXTRA)[number], id: string): BodySection {
  const base = { id, ...head('', '', '', 'none') }
  switch (type) {
    case 'features':
      return {
        ...base,
        ...head('Why us', 'Why students choose us', 'Short reasons, one line each'),
        id,
        type,
        cols: 3,
        items: [
          { icon: 'cert', t: 'Top mentors', s: 'Graduates of BUET, DMC and DU' },
          { icon: 'clock', t: 'Learn any time', s: 'Recorded lessons, lifetime access' },
          { icon: 'quiz', t: 'Practice every chapter', s: 'Quizzes after each topic' },
        ],
        img: { light: '', dark: '' },
        side: { light: false, dark: false },
      }
    case 'text':
      return {
        ...base,
        title: 'A heading for this section',
        style: look({ width: 'narrow' }),
        type,
        body: 'Write one or two short paragraphs here.\n\nLeave an empty line between paragraphs.',
        btn: { label: '', link: toCourses },
      }
    case 'imageText':
      return {
        ...base,
        ...head(
          'Inside the course',
          'Learn with clear, visual lessons',
          '',
          'both',
          look({ align: 'left' }),
        ),
        id,
        type,
        body: 'Every chapter has short videos, PDF notes and a quiz, so you always know what to revise next.',
        img: { light: '/art/preview-light.jpg', dark: '/art/preview-dark.jpg' },
        alt: 'A lesson video with a play button',
        side: 'right',
        btn: { label: 'Browse courses', link: toCourses },
      }
    case 'courses':
      return {
        ...base,
        ...head('Collection', 'A collection of courses', '', 'both', look({ width: 'wide' })),
        id,
        type,
        mode: 'tag',
        ids: [],
        tag: '',
        count: 3,
      }
    case 'stats':
      return {
        ...base,
        title: 'Dhrubo Academy in numbers',
        style: look({ bg: 'glass' }),
        type,
        items: [
          { v: '15K+', l: 'Science students' },
          { v: '4.9', l: 'Average rating' },
          { v: '64', l: 'Districts reached' },
          { v: '10,000+', l: 'Practice questions' },
        ],
      }
    case 'cta':
      return {
        ...base,
        title: 'Start with a free preview',
        sub: 'Open any chapter marked Free Preview, no account needed.',
        style: look({ bg: 'color', light: '#1e1b4b', dark: '#0f3d2e' }),
        type,
        btn: { label: 'Browse free lessons', link: toCourses },
      }
    case 'faq':
      return {
        ...base,
        ...head('FAQ', 'Questions students ask', '', 'both', look({ width: 'narrow' })),
        id,
        type,
        items: [
          {
            q: 'When do I get access after paying?',
            a: 'As soon as your payment is confirmed.',
          },
          {
            q: 'Can I get a refund?',
            a: 'Our refund policy explains when and how you can ask for one.',
          },
        ],
      }
    case 'cards':
      return {
        ...base,
        ...head('Explore', 'Start here', '', 'both', look({ width: 'wide' })),
        id,
        type,
        cols: 3,
        items: [
          {
            img: '/art/course-1-light.jpg',
            t: 'Physics',
            s: 'Mechanics to modern physics',
            link: toCourses,
          },
          {
            img: '/art/course-3-light.jpg',
            t: 'Chemistry',
            s: 'Reactions made simple',
            link: toCourses,
          },
          {
            img: '/art/course-4-light.jpg',
            t: 'Biology',
            s: 'Physiology and genetics',
            link: toCourses,
          },
        ],
      }
  }
}

export const footerOf = (c: HomePageContent | null | undefined) =>
  (c?.sections.find((s) => s.type === 'footer') as FooterSection | undefined) ?? DEFAULT_FOOTER

/** The questions the home page shows. */
export const faqOf = (c: HomePageContent | null | undefined) =>
  (c ?? DEFAULT_HOME).sections.flatMap((s) => (s.type === 'faq' && s.on ? s.items : []))

/** The copyright line without its own “All rights reserved”: the footer adds that, with the credit. */
export const copyLine = (copy: string) => copy.replace(/\s*all rights reserved\.?\s*$/i, '')

// ---- what a section shows ----
/** Published courses a course section shows, in order (unpublished or unknown ones never show). */
export function coursesFor(s: PopularSection | CoursesSection, catalog: CourseSummary[]) {
  const pub = catalog.filter((c) => c.status === 'PUBLISHED')
  const list =
    s.mode === 'manual'
      ? s.ids.flatMap((id) => pub.filter((c) => c.id === id))
      : s.mode === 'tag'
        ? pub.filter((c) => c.hashtags.includes(s.tag))
        : [...pub].sort((a, b) => b.studentCount - a.studentCount)
  return list.slice(0, s.type === 'popular' ? HOME.popular : s.count)
}

/** Where a link goes; null when its course is not published (the button or card is then not a link). */
export function hrefOf(l: HomeLink, catalog: CourseSummary[]) {
  if (l.kind === 'page') return l.page
  if (l.kind === 'url') return l.url
  const c = catalog.find((x) => x.id === l.courseId && x.status === 'PUBLISHED')
  return c ? `/courses/${c.slug}` : null
}

export type Problem = { section?: number; code: string }
/** Problems that block publishing (the API checks the same); empty = fine. */
export function homeProblems(d: HomePageContent, catalog: CourseSummary[]): Problem[] {
  const p: Problem[] = []
  const known = (id: string) => catalog.some((c) => c.id === id)
  const linkOk = (l: HomeLink) =>
    l.kind === 'url'
      ? HTTPS.test(l.url)
      : l.kind === 'page'
        ? CAROUSEL_PAGES.includes(l.page)
        : known(l.courseId)
  if (!d.hero.line1.trim()) p.push({ code: 'headline' })
  if (!d.close.title.trim()) p.push({ code: 'closing' })
  d.sections.forEach((s, i) => {
    const add = (code: string) => p.push({ section: i, code })
    if (s.type === 'footer') {
      if (i !== d.sections.length - 1) add('footerLast')
      if (!s.tagline.trim()) add('tagline')
      if (!s.copy.trim()) add('copy')
      if (!s.links.some((l) => l.on)) add('footerLinks')
      if (s.links.some((l) => !l.label.trim())) add('linkLabel')
      return
    }
    if (
      !s.title.trim() &&
      !(REQUIRED as readonly string[]).includes(s.type) &&
      s.type !== 'imageText'
    )
      add('title')
    if (s.style.bg === 'color' && contrastOf(s.style) < 3) add('contrast')
    if ('mode' in s && s.mode === 'manual' && !s.ids.length) add('pick')
    if ('mode' in s && s.mode === 'tag' && !s.tag) add('tag')
    if ('items' in s && !s.items.length) add('items')
    if (s.type === 'features' && s.items.some((x) => !x.t.trim())) add('itemTitle')
    if (s.type === 'cards' && s.items.some((x) => !x.t.trim())) add('itemTitle')
    if (s.type === 'stats' && s.items.some((x) => !x.v.trim() || !x.l.trim())) add('itemTitle')
    if (s.type === 'faq' && s.items.some((x) => !x.q.trim() || !x.a.trim())) add('itemTitle')
    if (s.type === 'text' && !s.body.trim()) add('body')
    if (s.type === 'imageText' && !pictureOf(s.img)) add('image')
    if (s.type === 'imageText' && !s.alt.trim()) add('alt')
    if (s.type === 'cta' && !s.btn.label.trim()) add('button')
    if ('btn' in s && s.btn.label.trim() && !linkOk(s.btn.link)) add('link')
    if (s.type === 'cards' && s.items.some((x) => !linkOk(x.link))) add('link')
  })
  for (const t of REQUIRED)
    if (d.sections.filter((s) => s.type === t).length !== 1) p.push({ code: 'required' })
  for (const r of REQUIRED_IDS)
    if (!d.sections.some((s) => s.id === r.id && s.type === r.type)) p.push({ code: 'required' })
  return p
}

// ---- API ----
export interface HomePageLive {
  version: number
  content: HomePageContent
  publishedAt: IsoDate
  reviews: HomeReviews
}
export interface HomePageAdmin {
  version: number
  publishedAt: IsoDate | null
  publishedBy: { fullName: string } | null
  content: HomePageContent | null
  draft: HomePageContent | null
  draftSavedAt: IsoDate | null
  history: {
    version: number
    note: string | null
    publishedAt: IsoDate
    publishedBy: { fullName: string }
    content: HomePageContent
  }[]
}
const URL_ = '/admin/site-pages/homepage'
export const getHomePage = () => request<HomePageLive>('/site-pages/homepage')
export const adminHomePage = () => request<HomePageAdmin>(URL_)
export const saveHomeDraft = (content: HomePageContent) =>
  request<HomePageAdmin>(`${URL_}/draft`, { method: 'PUT', body: { content } })
export const discardHomeDraft = () => request<void>(`${URL_}/draft`, { method: 'DELETE' })
/** 409 when `baseVersion` is no longer live (another admin published first). */
export const publishHomePage = (body: {
  content: HomePageContent
  note?: string
  baseVersion: number
}) => request<HomePageAdmin>(`${URL_}/publish`, { method: 'POST', body })
