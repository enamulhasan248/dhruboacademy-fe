import fs from 'node:fs'
import { test } from '@playwright/test'
import { EVID, sql } from './lib'

// ANL-01/03 on a production build (next start :3002): API calls are proxied by Playwright because the
// API's CORS allows only :3000. Checks touches/page_views are sent once (no StrictMode double effects).
test('ANL prod build: one touch, one page_view', async ({ browser }) => {
  const ctx = await browser.newContext(); const page = await ctx.newPage()
  await page.route('http://localhost:4000/api/v1/**', async (route) => {
    const r = await route.fetch()
    await route.fulfill({ response: r, headers: { ...r.headers(), 'access-control-allow-origin': 'http://localhost:3002', 'access-control-allow-credentials': 'true' } })
  })
  await page.goto('http://localhost:3002/en/courses?utm_source=facebook&utm_campaign=qa-prod-anl'); await page.waitForTimeout(4000)
  await page.goto('http://localhost:3002/en/teachers'); await page.waitForTimeout(3000)
  const anon = (await ctx.cookies()).find((c) => c.name === 'anon_id')
  const out = {
    anon: !!anon,
    touches: anon ? sql(`select count(*) from attribution_touches where anonymous_id='${anon.value}'`) : null,
    pageViews: anon ? sql(`select concat(page_path,':',count(*)) from analytics_events where anonymous_id='${anon.value}' and event_name='page_view' group by page_path`) : null,
  }
  fs.mkdirSync(`${EVID}/anl`, { recursive: true }); fs.writeFileSync(`${EVID}/anl/anl-prod-build.json`, JSON.stringify(out, null, 1))
})
