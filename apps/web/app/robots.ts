import type { MetadataRoute } from 'next'
import { marketing } from '@/lib/api/public'

/** Staging never uses this: its nginx answers "Disallow: /" itself. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const { origin } = await marketing()
  return {
    rules: {
      userAgent: '*',
      disallow: ['admin', 'studio', 'account', 'learn', 'checkout'].map((p) => `/en/${p}`),
    },
    ...(origin && { sitemap: `${origin}/sitemap.xml` }),
  }
}
