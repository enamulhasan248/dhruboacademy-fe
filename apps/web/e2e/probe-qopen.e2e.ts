import fs from 'node:fs'
import { test } from '@playwright/test'
import { EVID, P, fx, settle, signIn } from './lib'

// QZ-08: quiz without a pass mark shows the score only.
test('QZ-08 no pass mark UI', async ({ browser }) => {
  const F = fx(); const ctx = await browser.newContext(); await signIn(ctx, P.CA1); const page = await ctx.newPage(); page.setDefaultTimeout(10_000)
  await page.goto(`/en/learn/${F.C_PAID.slug}/${F.Q_OPEN.nodeId}`); await settle(page)
  const intro = await page.locator('#main').last().innerText()
  await page.getByRole('button', { name: /^(Start|Resume attempt|Retry)$/ }).first().click(); await page.waitForTimeout(1200)
  await page.getByRole('radio', { name: 'No' }).check(); await page.waitForTimeout(1200)
  await page.getByRole('button', { name: 'Submit' }).click(); await page.waitForTimeout(2000)
  fs.writeFileSync(`${EVID}/qz/qz08-open.json`, JSON.stringify({ intro: intro.slice(0, 300), result: (await page.locator('#main').last().innerText()).slice(0, 300) }, null, 1))
})
