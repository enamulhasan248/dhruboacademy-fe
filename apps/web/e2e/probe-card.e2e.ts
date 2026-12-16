import fs from 'node:fs'
import { test } from '@playwright/test'
import { EVID, P, settle, signIn } from './lib'

// CAT-04: owned course card shows progress + Continue instead of price.
test('CAT-04 owned card', async ({ browser }) => {
  const ctx = await browser.newContext(); await signIn(ctx, P.S1)
  const page = await ctx.newPage(); await page.goto('/en/courses?language=en&price=paid'); await settle(page)
  const all = await page.locator('main').innerText()
  const i = all.indexOf('Python for Beginners')
  await page.screenshot({ path: `${EVID}/cat/cat04-owned.png`, fullPage: true })
  fs.writeFileSync(`${EVID}/cat/cat04-owned.json`, JSON.stringify({ pythonBlock: all.slice(Math.max(0, i - 80), i + 200) }, null, 1))
})
