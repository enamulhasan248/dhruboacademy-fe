import { request } from '../client'
import type { Id, IsoDate, SiteFacts } from '../types'
import type { PresignedUpload } from './community'

// Site pages (W3-28…30, NEW): admins edit the text and images of /about and /contact; layout stays fixed.
// Every text slot is bilingual; contact details (email, phone, links) are shared by both languages.

export type Localized = { en: string; bn: string }
export type SitePageId = 'about' | 'contact'

export interface AboutContent {
  kicker: Localized
  title: Localized
  highlight: Localized
  p1: Localized
  p2: Localized
  /** “Watch Story” video link; empty hides the button. */
  storyUrl: string
  image: { light: string; dark: string; alt: Localized }
  caption: Localized
  chips: [Localized, Localized, Localized]
  stats: [AboutStat, AboutStat, AboutStat, AboutStat]
}
export interface AboutStat {
  title: Localized
  text: Localized
}

export interface ContactContent {
  kicker: Localized
  title: Localized
  intro: Localized
  email: string
  phone: string
  whatsapp: boolean
  location: Localized
  /** Map link for the location card; empty = card is not a link. */
  mapUrl: string
  note: Localized
  strip: Localized
}

export type SiteContent<P extends SitePageId = SitePageId> = P extends 'about'
  ? AboutContent
  : ContactContent

export interface SitePublished<P extends SitePageId = SitePageId> {
  page: P
  version: number
  content: SiteContent<P>
  publishedAt: IsoDate
}

export interface SiteVersion<P extends SitePageId = SitePageId> {
  version: number
  note: string | null
  publishedAt: IsoDate
  publishedBy: { fullName: string }
  content: SiteContent<P>
}

export interface SitePageAdmin<P extends SitePageId = SitePageId> {
  page: P
  /** 0 = never published (built-in default text is live). */
  version: number
  publishedAt: IsoDate | null
  publishedBy: { fullName: string } | null
  /** null while version = 0 (only a draft saved). */
  content: SiteContent<P> | null
  draft: SiteContent<P> | null
  draftSavedAt: IsoDate | null
  /** Newest first, including the live version. */
  history: SiteVersion<P>[]
}

export interface SitePageRow {
  /** 'home' = the home carousel (W3-31), 'homepage' = the home page builder (W3-36); each has its own editor. */
  page: SitePageId | 'home' | 'homepage'
  version: number
  publishedAt: IsoDate | null
  publishedBy: { fullName: string } | null
  hasDraft: boolean
}

/** Public: the live content. */
export const getSitePage = <P extends SitePageId>(page: P) =>
  request<SitePublished<P>>(`/site-pages/${page}`)

/** Public: what every page needs for Meta and Google (`pixelId` is null while tracking is off). */
export const getMarketing = () =>
  request<{
    origin: string | null
    pixelId: string | null
    domainCode: string
    googleCode: string
  }>('/marketing')

/** Public: the refund period and the payment methods that are switched on. */
export const getFacts = () => request<SiteFacts>('/facts')

export const adminSitePages = () => request<SitePageRow[]>('/admin/site-pages')
export const adminSitePage = <P extends SitePageId>(page: P) =>
  request<SitePageAdmin<P>>(`/admin/site-pages/${page}`)
export const saveSiteDraft = <P extends SitePageId>(page: P, content: SiteContent<P>) =>
  request<SitePageAdmin<P>>(`/admin/site-pages/${page}/draft`, { method: 'PUT', body: { content } })
export const discardSiteDraft = (page: SitePageId) =>
  request<void>(`/admin/site-pages/${page}/draft`, { method: 'DELETE' })
/** 409 CONFLICT when `baseVersion` is no longer live (another admin published first). */
export const publishSitePage = <P extends SitePageId>(
  page: P,
  body: { content: SiteContent<P>; note?: string; baseVersion: number },
) => request<SitePageAdmin<P>>(`/admin/site-pages/${page}/publish`, { method: 'POST', body })

/** Image slots: presigned upload, then complete returns the public URL to store in the content. */
export const siteImageUpload = (file: { filename: string; mimeType: string; sizeBytes: number }) =>
  request<PresignedUpload>('/admin/site-pages/images', { method: 'POST', body: file })
export const siteImageComplete = (assetId: Id) =>
  request<{ url: string }>(`/admin/site-pages/images/${assetId}/complete`, {
    method: 'POST',
    body: {},
  })
