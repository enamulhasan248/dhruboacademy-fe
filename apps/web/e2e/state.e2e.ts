import fs from 'node:fs'
import { test, type Page, type Route } from '@playwright/test'
import { EVID, P, flushRateLimits, settle, signIn } from './lib'

// STATE-01…08 on a sample of list pages (client-side API calls intercepted).
const PAGES = [
  { id: 'W1-16 orders', path: '/en/account/orders', who: P.S1, api: '**/api/v1/me/orders**' },
  { id: 'W1-21 my learning', path: '/en/account', who: P.S1, api: '**/api/v1/me/courses' },
  { id: 'W2-03 studio courses', path: '/en/studio/courses', who: P.CA1, api: '**/api/v1/studio/courses' },
  { id: 'W3-03 admin users', path: '/en/admin/users', who: P.ADM, api: '**/api/v1/admin/users**' },
]
test.beforeEach(async () => { await flushRateLimits() })
const main = async (page: Page) => (await page.locator('#main').last().innerText().catch(() => '')).replace(/\n+/g, ' / ').slice(0, 220)

test('STATE-01/02/03/05/07 per page', async ({ browser }) => {
  test.setTimeout(15 * 60_000)
  const grid: Record<string, Record<string, unknown>> = {}
  for (const pg of PAGES) {
    const row: Record<string, unknown> = {}
    const open = async (handler?: (r: Route) => unknown) => {
      await flushRateLimits()
      const ctx = await browser.newContext(); await signIn(ctx, pg.who); const page = await ctx.newPage()
      if (handler) await page.route(pg.api, handler as any)
      return { ctx, page }
    }
    // loading: delay 3 s
    { const { ctx, page } = await open(async (r) => { await new Promise((x) => setTimeout(x, 3000)); await r.continue() })
      await page.goto(pg.path); await page.waitForTimeout(1200)
      row.loading = { skeleton: await page.locator('.animate-shimmer, [role=status]').count() > 0 }
      await ctx.close() }
    // empty
    { const { ctx, page } = await open((r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(pg.api.endsWith('/me/courses') || pg.api.endsWith('/studio/courses') ? [] : { items: [], total: 0, page: 1, pageSize: 20 }) }))
      await page.goto(pg.path); await settle(page); row.empty = await main(page); await ctx.close() }
    // error once then ok (retry)
    { let n = 0; const { ctx, page } = await open((r) => (n++ === 0 ? r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ code: 'INTERNAL_ERROR', message: 'x', requestId: 'qa-req-123' }) }) : r.continue()))
      await page.goto(pg.path); await settle(page); await page.waitForTimeout(1500)
      const err = await main(page); const retry = page.getByRole('button', { name: /Try again|Retry/i }).first()
      const hasRetry = (await retry.count()) > 0; if (hasRetry) { await retry.click(); await page.waitForTimeout(2500) }
      row.errorRetry = { error: err, requestIdShown: err.includes('qa-req-123'), retryButton: hasRetry, afterRetry: await main(page) }; await ctx.close() }
    // offline
    { const { ctx, page } = await open(); await page.goto(pg.path); await settle(page); await ctx.setOffline(true)
      await page.reload().catch(() => {}); await page.waitForTimeout(1500); row.offline = (await page.locator('body').innerText().catch(() => '')).slice(0, 160); await ctx.close() }
    grid[pg.id] = row
  }
  fs.mkdirSync(`${EVID}/state`, { recursive: true }); fs.writeFileSync(`${EVID}/state/state-grid.json`, JSON.stringify(grid, null, 1))
})
