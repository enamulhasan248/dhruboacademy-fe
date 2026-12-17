import { notFound } from 'next/navigation'
import { SITE_PAGES } from '@/features/site/queries'
import { SiteEditor } from '@/features/site/site-editor'
import type { SitePageId } from '@/lib/api/endpoints/site'

/** W3-29 / W3-30: fixed-structure editor for /about and /contact. */
export default async function SitePageEditor({
  params,
}: PageProps<'/[locale]/admin/site-pages/[page]'>) {
  const { page } = await params
  if (!SITE_PAGES.includes(page as SitePageId)) notFound()
  return <SiteEditor page={page as SitePageId} />
}
