import type { MetadataRoute } from 'next'
import { catalog, marketing, teachers } from '@/lib/api/public'

const PAGES = [
  '',
  '/courses',
  '/teachers',
  '/about',
  '/contact',
  '/privacy',
  '/terms',
  '/refund-policy',
]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { origin } = await marketing()
  if (!origin) return []
  const [courses, people] = await Promise.all([catalog(), teachers()])
  return [
    ...PAGES,
    ...courses.map((c) => `/courses/${c.slug}`),
    ...people.map((t) => `/teachers/${t.id}`),
  ].map((path) => ({ url: `${origin}/en${path}` }))
}
