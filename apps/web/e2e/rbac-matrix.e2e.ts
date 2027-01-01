import fs from 'node:fs'
import { test } from '@playwright/test'
import { C, P, flushRateLimits, settle, shows404, signIn } from './lib'
import { EVID } from './lib'

// RBAC-01: route-group matrix, every cell, both locales, deep links typed into the address bar.
const E = C.english
const ROUTES: Record<string, string[]> = {
  public: ['/', '/courses', `/courses/${E.slug}`, '/teachers', '/teachers/01a2381c-719c-7261-8231-d6cc5e716794', '/about', '/contact', '/terms', '/privacy', '/refund-policy', '/search?q=english', `/courses/${E.slug}/preview/01a2381c-7c9f-769f-892f-4f77edd05ce5`],
  account: ['/account', '/account/orders', '/account/profile', `/checkout/${C.bn.slug}`, '/checkout/result'],
  learn: [`/learn/${E.slug}`, `/learn/${E.slug}/01a2381c-7c9f-769f-892f-4f77edd05ce5`],
  studio: ['/studio', '/studio/courses', '/studio/courses/new', '/studio/earnings', '/studio/account', '/studio/help/uploads', `/studio/courses/${E.id}`, `/studio/courses/${E.id}/content`, `/studio/courses/${E.id}/details`, `/studio/courses/${E.id}/media`, `/studio/courses/${E.id}/students`, `/studio/courses/${E.id}/deleted`, `/studio/courses/${E.id}/lessons/01a2381c-7c9f-769f-892f-4f77edd05ce5`, `/studio/courses/${E.id}/quizzes/01a2381c-8043-7142-9f9d-e1e43ae479f0`],
  caTabs: ['team', 'pricing', 'history', 'settings'].map((t) => `/studio/courses/${E.id}/${t}`),
  admin: ['/admin', '/admin/account', '/admin/analytics', '/admin/analytics/acquisition', '/admin/analytics/courses', '/admin/analytics/engagement', '/admin/analytics/sales', '/admin/audit', '/admin/coupons', '/admin/courses', `/admin/courses/${E.id}`, '/admin/deleted', '/admin/enrollments', '/admin/jobs', '/admin/ledger', '/admin/monitoring', '/admin/orders', '/admin/orders/01a2381c-ac67-75cd-bcf2-4ba022e7ff7e', '/admin/payments', '/admin/payouts', '/admin/refunds', '/admin/revenue-shares', '/admin/settings', '/admin/teachers/new', '/admin/users', '/admin/users/01a2381c-7205-713c-babe-df23fc0e8a4b'],
}
type Exp = 'ok' | '404' | 'login'
const PERSONAS: { name: string; email?: string; exp: Record<string, Exp> }[] = [
  { name: 'visitor', exp: { public: 'ok', account: 'login', learn: 'login', studio: '404', caTabs: '404', admin: '404' } },
  { name: 'student', email: P.S1, exp: { public: 'ok', account: 'ok', learn: 'ok', studio: '404', caTabs: '404', admin: '404' } },
  // Staff: account pages belong to the student site, where they are visitors (D-066).
  { name: 'teacher', email: P.T1, exp: { public: 'ok', account: 'login', learn: 'ok', studio: 'ok', caTabs: '404', admin: '404' } },
  { name: 'ca', email: P.CA1, exp: { public: 'ok', account: 'login', learn: 'ok', studio: 'ok', caTabs: 'ok', admin: '404' } },
  { name: 'admin', email: P.ADM, exp: { public: 'ok', account: 'login', learn: 'ok', studio: '404', caTabs: '404', admin: 'ok' } },
]
const OUT = `${EVID}/rbac-matrix`
test.describe.configure({ mode: 'parallel' })

for (const locale of ['en', 'bn'] as const)
  for (const p of PERSONAS)
    test(`RBAC-01 ${p.name} ${locale}`, async ({ browser }) => {
      test.setTimeout(40 * 60_000)
      const fresh = async () => { await flushRateLimits(); const c = await browser.newContext(); if (p.email) await signIn(c, p.email); return c }
      let ctx = await fresh()
      let page = await ctx.newPage()
      const rows: string[] = []
      const visit = async (area: string, path: string) => {
        await flushRateLimits()
        const resp = await page.goto(`/${locale}${path}`, { waitUntil: 'domcontentloaded' })
        await settle(page)
        const url = new URL(page.url())
        const is404 = await shows404(page, locale)
        const body = (await page.locator('body').innerText().catch(() => '')).toLowerCase()
        const login = url.pathname.endsWith('/login')
        const got: Exp = is404 ? '404' : login ? 'login' : 'ok'
        const bad403 = /\b403\b|no permission|not allowed|অনুমতি নেই/.test(body)
        const exp = p.exp[area]
        const ok = got === exp && !bad403 && (exp !== 'login' || url.searchParams.get('returnTo') !== null)
        return { ok, cells: [area, path, `exp=${exp}`, `got=${got}`, `http=${resp?.status()}`, `final=${url.pathname}${url.search}`, bad403 ? '403TEXT' : ''] }
      }
      for (const [area, paths] of Object.entries(ROUTES))
        for (const path of paths) {
          let r = await visit(area, path)
          let note = ''
          if (!r.ok && p.email) {
            // Session may have dropped on a transient refresh 500 (DEF-003): retry once with a fresh sign-in.
            await ctx.close(); ctx = await fresh(); page = await ctx.newPage()
            const first = r.cells[3]
            r = await visit(area, path)
            note = `retried(first ${first})`
          }
          rows.push([r.ok ? 'OK' : 'MISMATCH', ...r.cells, note].join('	'))
        }
      fs.mkdirSync(OUT, { recursive: true })
      fs.writeFileSync(`${OUT}/${p.name}-${locale}.tsv`, rows.join('\n'))
      await ctx.close()
    })
