import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Most screens are signed-in client apps; only segments that export `instant` are validated.
  experimental: { instantInsights: { validationLevel: 'manual-warning' } },
  // Hosted on another domain than the API: the browser calls /api/v1 here and Vercel forwards it,
  // so the SameSite=Lax refresh cookie stays first-party and no CORS is needed.
  async rewrites() {
    const api = process.env.API_ORIGIN
    return api ? [{ source: '/api/v1/:path*', destination: `${api}/api/v1/:path*` }] : []
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
}

export default createNextIntlPlugin()(nextConfig)
