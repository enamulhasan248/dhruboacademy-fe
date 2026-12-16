import fs from 'node:fs'
import { test, expect } from '@playwright/test'
import { EVID, call, flushRateLimits, fx, login, mailBody, settle, signIn, sql, uid, waitMail } from './lib'

const OUT = `${EVID}/lrn`
const save = (name: string, data: unknown) => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data, null, 1)) }
test.beforeEach(async () => { await flushRateLimits() })

test('LRN-06/10/11 video resume prompt, processing state, host down', async ({ browser }) => {
  const F = fx(); const out: Record<string, unknown> = {}
  const email = `qa.lrn2.${uid()}@email.com`
  await call('POST', '/auth/register', undefined, { email, password: 'qa-pass-2026!x', fullName: 'QA Video', preferredLocale: 'en' })
  await call('POST', '/auth/verify-email', undefined, { token: decodeURIComponent(/token=([^&\s"]+)/.exec((await mailBody((await waitMail(email, 1))[0].ID)).Text)![1]) })
  const s = await login(email, 'qa-pass-2026!x')
  await call('POST', '/orders', s.token, { courseId: F.C_PAID.id, expectedPrice: 1000, couponCode: 'FREE100' }, { 'idempotency-key': `qa-${uid()}` })
  const v = F.C_PAID.kinds.VIDEO
  await call('PUT', `/me/progress/${v.nodeId}`, s.token, { positionSeconds: 1 })
  const ctx = await browser.newContext(); await signIn(ctx, email, 'qa-pass-2026!x'); const page = await ctx.newPage()
  await page.goto(`/en/learn/${F.C_PAID.slug}/${v.nodeId}`); await settle(page); await page.waitForTimeout(1500)
  out.resumePrompt = (await page.locator('#main').last().innerText()).match(/Continue from[^\n]*/)?.[0] ?? null
  // host down: S3 GET for the video fails
  await page.route('**/edtech-media-local/**', (r) => r.abort('connectionrefused'))
  await page.reload(); await settle(page); await page.waitForTimeout(3000)
  out.hostDown = (await page.locator('#main').last().innerText()).slice(0, 300)
  await page.unroute('**/edtech-media-local/**')
  // processing: mark the asset PROCESSING for a moment (dev DB write approved)
  sql(`update media_assets set status='PROCESSING' where id='${v.assetId}'`)
  try {
    out.processingApi = (await call('GET', `/media/${v.assetId}/url?nodeId=${v.nodeId}`, s.token)).body?.code
    await page.reload(); await settle(page); await page.waitForTimeout(1500)
    out.processingUi = (await page.locator('#main').last().innerText()).slice(0, 300)
  } finally { sql(`update media_assets set status='READY' where id='${v.assetId}'`) }
  save('lrn06-10-11', out)
  expect(out.processingApi).toBe('MEDIA_NOT_READY'); expect(String(out.processingUi)).toMatch(/still processing/)
  expect(String(out.hostDown)).toMatch(/could not load this file/)
})
