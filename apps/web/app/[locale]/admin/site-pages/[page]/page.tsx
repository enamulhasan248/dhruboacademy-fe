import { notFound } from 'next/navigation'
import { SITE_PAGES } from '@/features/site/queries'
import { SiteEditor } from '@/features/site/site-editor'
import { CarouselEditor } from '@/features/site/carousel-editor'
import { HomeEditor } from '@/features/site/home-editor'
import type { SitePageId } from '@/lib/api/endpoints/site'

/** W3-29 / W3-30: fixed-structure editor for /about and /contact; W3-31 home carousel; W3-36 home page builder. */
export default async function SitePageEditor({
  params,
}: PageProps<'/[locale]/admin/site-pages/[page]'>) {
  const { page } = await params
  if (page === 'home') return <CarouselEditor /> // W3-31
  if (page === 'homepage') return <HomeEditor /> // W3-36
  if (!SITE_PAGES.includes(page as SitePageId)) notFound()
  return <SiteEditor page={page as SitePageId} />
}
