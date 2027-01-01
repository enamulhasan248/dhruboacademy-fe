import { defineRouting } from 'next-intl/routing'

export const routing = defineRouting({
  // Bangla was removed (client update 2026-12-18); old /bn links redirect to /en (next.config.ts).
  locales: ['en'],
  defaultLocale: 'en',
  localePrefix: 'always',
})

export type AppLocale = (typeof routing.locales)[number]
