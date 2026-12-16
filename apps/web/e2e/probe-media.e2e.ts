import fs from 'node:fs'
import { test } from '@playwright/test'
import { EVID, P, fx, settle, signIn } from './lib'

// STU-16: FAILED video in the media library shows the reason + retry.
test('STU-16 failed video UI', async ({ browser }) => {
  const F = fx(); const ctx = await browser.newContext(); await signIn(ctx, P.CA1); const page = await ctx.newPage()
  await page.goto(`/en/studio/courses/${F.C_PAID.id}/media`); await settle(page)
  const t = await page.locator('#main').last().innerText()
  await page.screenshot({ path: `${EVID}/stu/stu16-library.png`, fullPage: true })
  fs.writeFileSync(`${EVID}/stu/stu16-ui.json`, JSON.stringify({ failedLines: t.split('\n').filter((l) => /fail|transcode|v\.webm/i.test(l)), retry: await page.getByRole('button', { name: /retry|upload again|replace/i }).count() }, null, 1))
})
