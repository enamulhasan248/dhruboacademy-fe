import type {
  AboutContent,
  ContactContent,
  Localized,
  SiteContent,
  SitePageId,
} from '@/lib/api/endpoints/site'

const B = (en: string, bn: string): Localized => ({ en, bn })

/** Built-in text (client boards): shown until an admin publishes the page for the first time. */
export const DEFAULT_ABOUT: AboutContent = {
  kicker: B('About Dhrubo Academy', 'ধ্রুব একাডেমি সম্পর্কে'),
  title: B('Built for HSC Science', 'এইচএসসি বিজ্ঞানের জন্য তৈরি'),
  highlight: B('Excellence', 'সেরা প্রস্তুতি'),
  p1: B(
    'Empowering HSC Science students across Bangladesh to master Physics, Chemistry, Math, and Biology. Guiding thousands to Board Exam excellence and top university admissions at BUET, Medical colleges, and Dhaka University (DU).',
    'সারা বাংলাদেশের এইচএসসি বিজ্ঞানের শিক্ষার্থীদের পদার্থবিজ্ঞান, রসায়ন, গণিত ও জীববিজ্ঞানে দক্ষ করে তুলি। বোর্ড পরীক্ষায় ভালো ফল এবং বুয়েট, মেডিকেল ও ঢাকা বিশ্ববিদ্যালয়ে ভর্তির পথে হাজারো শিক্ষার্থীর পাশে আছি।',
  ),
  p2: B(
    'A dedicated digital learning platform engineered for future engineers, doctors, and scientists across all 64 districts.',
    'দেশের ৬৪ জেলার ভবিষ্যৎ প্রকৌশলী, চিকিৎসক ও বিজ্ঞানীদের জন্য তৈরি একটি ডিজিটাল শিক্ষা প্ল্যাটফর্ম।',
  ),
  storyUrl: '',
  image: {
    light: '/art/about-map-light.jpg',
    dark: '/art/about-map-dark.jpg',
    alt: B(
      'Map of Bangladesh with learning hubs connected across the country',
      'সারা দেশে যুক্ত শিক্ষাকেন্দ্রসহ বাংলাদেশের মানচিত্র',
    ),
  },
  caption: B('Empowering Learners Nationwide', 'সারা দেশের শিক্ষার্থীদের পাশে'),
  chips: [
    B('64 Districts Reach', '৬৪ জেলায় পৌঁছে গেছি'),
    B('HSC Science Hub', 'এইচএসসি বিজ্ঞান হাব'),
    B('Student Network: 100% Active', 'শিক্ষার্থী নেটওয়ার্ক: ১০০% সক্রিয়'),
  ],
  stats: [
    {
      title: B('15K+ Science Students', '১৫ হাজার+ বিজ্ঞানের শিক্ষার্থী'),
      text: B('Enrolled & thriving across Bangladesh', 'সারা দেশে ভর্তি ও এগিয়ে চলেছে'),
    },
    {
      title: B('2,400+ GPA-5 Achievers', '২,৪০০+ জিপিএ-৫ অর্জনকারী'),
      text: B('Top Board Exam success rate', 'বোর্ড পরীক্ষায় সেরা সাফল্যের হার'),
    },
    {
      title: B('PDF Notes & MCQ Bank', 'পিডিএফ নোট ও এমসিকিউ ব্যাংক'),
      text: B('Comprehensive chapter-wise resources', 'অধ্যায়ভিত্তিক পূর্ণাঙ্গ রিসোর্স'),
    },
    {
      title: B('bKash · Nagad · SSLCommerz', 'বিকাশ · নগদ · SSLCommerz'),
      text: B('Verified, secure admission & course checkout', 'যাচাইকৃত ও নিরাপদ ভর্তি ও পেমেন্ট'),
    },
  ],
}

export const DEFAULT_CONTACT: ContactContent = {
  kicker: B('Contact', 'যোগাযোগ'),
  title: B('Get in touch', 'যোগাযোগ করুন'),
  intro: B(
    'Questions about HSC Science batches or bKash/Nagad enrollment? Reach out to our team.',
    'এইচএসসি বিজ্ঞান ব্যাচ বা বিকাশ/নগদে ভর্তি নিয়ে প্রশ্ন? আমাদের টিমের সাথে যোগাযোগ করুন।',
  ),
  email: 'support@dhruboacademy.com',
  phone: '+880 1700-000000',
  whatsapp: true,
  location: B('Dhaka, Bangladesh', 'ঢাকা, বাংলাদেশ'),
  mapUrl: 'https://maps.google.com/?q=Dhaka',
  note: B(
    'We typically respond within 1–2 hours · bKash, Nagad & card support available',
    'সাধারণত ১–২ ঘণ্টার মধ্যে উত্তর দিই · বিকাশ, নগদ ও কার্ড সাপোর্ট আছে',
  ),
  strip: B(
    'HSC Physics, Chemistry, Math & Biology batches • bKash/Nagad enrollment support',
    'এইচএসসি পদার্থবিজ্ঞান, রসায়ন, গণিত ও জীববিজ্ঞান ব্যাচ • বিকাশ/নগদে ভর্তি সহায়তা',
  ),
}

export const DEFAULTS: { [P in SitePageId]: SiteContent<P> } = {
  about: DEFAULT_ABOUT,
  contact: DEFAULT_CONTACT,
}

/** Pick the visitor's language; Bangla falls back to English while a Bangla slot is empty. */
export const pick = (x: Localized | undefined, locale: string) =>
  (locale === 'bn' && x?.bn.trim() ? x.bn : x?.en) ?? ''

// ---- Editor schema (prototype FIELDS): which slots exist, their limits and kinds ----

export type TextSlot = { path: string; max: number; area?: boolean; optional?: boolean }
export type SharedSlot = {
  path: string
  kind: 'email' | 'phone' | 'url' | 'bool'
  required?: boolean
}
export type Section = { id: string; text?: TextSlot[]; shared?: SharedSlot[]; image?: boolean }

export const SCHEMA: Record<SitePageId, Section[]> = {
  about: [
    {
      id: 'heroText',
      text: [
        { path: 'kicker', max: 40 },
        { path: 'title', max: 40 },
        { path: 'highlight', max: 24 },
        { path: 'p1', max: 320, area: true },
        { path: 'p2', max: 200, area: true, optional: true },
      ],
    },
    { id: 'heroImage', image: true, text: [{ path: 'image.alt', max: 140 }] },
    {
      id: 'imageLabels',
      text: [
        { path: 'caption', max: 48, optional: true },
        { path: 'chips.0', max: 40, optional: true },
        { path: 'chips.1', max: 40, optional: true },
        { path: 'chips.2', max: 40, optional: true },
      ],
    },
    {
      id: 'cards',
      text: [0, 1, 2, 3].flatMap((i) => [
        { path: `stats.${i}.title`, max: 36 },
        { path: `stats.${i}.text`, max: 70 },
      ]),
    },
    { id: 'links', shared: [{ path: 'storyUrl', kind: 'url' }] },
  ],
  contact: [
    {
      id: 'headerText',
      text: [
        { path: 'kicker', max: 24 },
        { path: 'title', max: 40 },
        { path: 'intro', max: 160, area: true },
      ],
    },
    {
      id: 'details',
      shared: [
        { path: 'email', kind: 'email', required: true },
        { path: 'phone', kind: 'phone', required: true },
        { path: 'whatsapp', kind: 'bool' },
        { path: 'mapUrl', kind: 'url' },
      ],
      text: [{ path: 'location', max: 60 }],
    },
    {
      id: 'notes',
      text: [
        { path: 'note', max: 120 },
        { path: 'strip', max: 120, optional: true },
      ],
    },
  ],
}

export const getPath = (o: unknown, path: string): unknown =>
  path.split('.').reduce<unknown>((a, k) => (a == null ? a : (a as Record<string, unknown>)[k]), o)

/** Content is plain JSON, so a JSON round trip is a full copy. */
export const clone = <T>(o: T): T => JSON.parse(JSON.stringify(o)) as T

/** Copy of `o` with `path` set to `value` (arrays stay arrays). */
export function setPath<T>(o: T, path: string, value: unknown): T {
  const copy = clone(o)
  const keys = path.split('.')
  let x = copy as Record<string, unknown>
  for (const k of keys.slice(0, -1)) x = x[k] as Record<string, unknown>
  x[keys[keys.length - 1]] = value
  return copy
}

const RE = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
  phone: /^\+?880[\s-]?1\d{3}[\s-]?\d{6}$/,
  url: /^https:\/\/\S+\.\S+/,
}

export type ErrorCode = 'required' | 'requiredBn' | 'tooLong' | 'email' | 'phone' | 'url' | 'image'
/** Keys: `<path>|en`, `<path>|bn` for text slots, `<path>` for shared slots. */
export type Errors = Record<string, ErrorCode>

/** Saving a draft needs English; publishing also needs every Bangla slot (prototype `validate`). */
export function validate(page: SitePageId, d: SiteContent, forPublish: boolean): Errors {
  const e: Errors = {}
  for (const sec of SCHEMA[page]) {
    for (const slot of sec.text ?? []) {
      const v = (getPath(d, slot.path) ?? { en: '', bn: '' }) as Localized
      for (const l of ['en', 'bn'] as const) {
        const s = (v[l] ?? '').trim()
        if (!s && !slot.optional && (l === 'en' || forPublish))
          e[`${slot.path}|${l}`] = l === 'en' ? 'required' : 'requiredBn'
        else if (s.length > slot.max) e[`${slot.path}|${l}`] = 'tooLong'
      }
    }
    for (const slot of sec.shared ?? []) {
      if (slot.kind === 'bool') continue
      const s = String(getPath(d, slot.path) ?? '').trim()
      if (!s) {
        if (slot.required) e[slot.path] = 'required'
      } else if (!RE[slot.kind].test(s)) e[slot.path] = slot.kind
    }
    if (sec.image && !(d as AboutContent).image.light) e['image.light'] = 'image'
  }
  return e
}

/** Number of leaf values that differ (the “Unpublished changes · n” counter). */
export function diffCount(a: unknown, b: unknown): number {
  if (typeof a !== 'object' || a === null) return a === b ? 0 : 1
  return Object.keys(a).reduce(
    (n, k) =>
      n + diffCount((a as Record<string, unknown>)[k], (b as Record<string, unknown> | null)?.[k]),
    0,
  )
}

/** Bangla slots that still need text (counted on the বাংলা tab). */
export const missingBangla = (page: SitePageId, d: SiteContent) =>
  SCHEMA[page]
    .flatMap((s) => s.text ?? [])
    .filter(({ path }) => {
      const v = getPath(d, path) as Localized | undefined
      return !!v?.en.trim() && !v.bn.trim()
    }).length
