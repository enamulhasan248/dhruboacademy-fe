import { isApiError } from '@/lib/api/errors'
import {
  adminSitePage,
  adminSitePages,
  type SiteContent,
  type SitePageAdmin,
  type SitePageId,
  type SitePageRow,
} from '@/lib/api/endpoints/site'
import { clone, DEFAULTS } from './content'

export const SITE_PAGES: SitePageId[] = ['about', 'contact']

/** A page the API has never stored: version 0, built-in text live, no draft or history. */
export const unpublished = <P extends SitePageId>(page: P): SitePageAdmin<P> => ({
  page,
  version: 0,
  publishedAt: null,
  publishedBy: null,
  content: clone(DEFAULTS[page]) as SitePageAdmin<P>['content'],
  draft: null,
  draftSavedAt: null,
  history: [],
})

const or404 = <T>(p: Promise<T>, fallback: () => T) =>
  p.catch((e) => {
    if (isApiError(e) && e.status === 404) return fallback()
    throw e
  })

export const sitePagesQuery = {
  queryKey: ['admin', 'site-pages'],
  queryFn: (): Promise<SitePageRow[]> =>
    or404(adminSitePages(), () =>
      SITE_PAGES.map((page) => ({
        page,
        version: 0,
        publishedAt: null,
        publishedBy: null,
        hasDraft: false,
      })),
    ),
}

export const sitePageQuery = <P extends SitePageId>(page: P) => ({
  queryKey: ['admin', 'site-pages', page],
  // Saved but never published: the API sends content null; the built-in text is what is live.
  queryFn: () =>
    or404(adminSitePage(page), () => unpublished(page)).then((d) => ({
      ...d,
      content: (d.content ?? clone(DEFAULTS[page])) as SiteContent<P>,
    })),
})
