import fs from 'node:fs'
import { test } from '@playwright/test'
import { EVID, P, settle, signIn } from './lib'

// STATE-05 (API 500 always) and STATE-07 (offline after load, client navigation).
test('STATE-05/07', async ({ browser }) => {
  const ctx = await browser.newContext(); await signIn(ctx, P.S1); const page = await ctx.newPage(); page.setDefaultTimeout(10_000)
  await page.route('**/api/v1/me/orders**', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ code: 'INTERNAL_ERROR', message: 'x', requestId: 'qa-req-500' }) }))
  await page.goto('/en/account/orders'); await settle(page); await page.waitForTimeout(8000)
  const s500 = (await page.locator('#main').last().innerText()).replace(/\n+/g, ' / ').slice(0, 300)
  await page.unroute('**/api/v1/me/orders**')
  await page.goto('/en/account'); await settle(page)
  await ctx.setOffline(true)
  await page.getByRole('link', { name: /^Orders$/ }).first().click().catch(() => {}); await page.waitForTimeout(4000)
  const off = (await page.locator('body').innerText()).replace(/\n+/g, ' / ').slice(0, 300)
  await ctx.setOffline(false); await page.waitForTimeout(4000)
  const back = (await page.locator('#main').last().innerText()).replace(/\n+/g, ' / ').slice(0, 200)
  fs.writeFileSync(`${EVID}/state/state05-07.json`, JSON.stringify({ s500, off, back }, null, 1))
})
