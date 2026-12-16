import fs from 'node:fs'
import { test } from '@playwright/test'
import { C, P, flushRateLimits, settle, signIn } from './lib'
import { EVID } from './lib'

// Diagnostic for the RBAC-01 session loss on the lesson page (not a plan case).
test('probe: deep link to lesson page keeps the session', async ({ browser }) => {
  await flushRateLimits()
  const ctx = await browser.newContext(); await signIn(ctx, P.S1)
  const page = await ctx.newPage()
  const log: string[] = []
  page.on('request', (r) => { if (r.url().includes('/api/v1/')) log.push(`→ ${r.method()} ${r.url().replace(/^.*\/api\/v1/, '')}`) })
  page.on('response', async (r) => { if (r.url().includes('/auth/')) log.push(`← ${r.status()} ${r.url().replace(/^.*\/api\/v1/, '')} ${(await r.text().catch(() => '')).replace(/"accessToken":"[^"]+"/, '"accessToken":"<r>"').slice(0, 120)}`) })
  for (const p of [`/en/checkout/result`, `/en/learn/${C.english.slug}`, `/en/learn/${C.english.slug}/01a2381c-7c9f-769f-892f-4f77edd05ce5`, '/en/account']) {
    log.push(`=== goto ${p}`)
    await page.goto(p); await settle(page)
    log.push(`=== at ${page.url()}`)
  }
  fs.mkdirSync(`${EVID}/probe`, { recursive: true }); fs.writeFileSync(`${EVID}/probe/learn.txt`, log.join('\n'))
})
