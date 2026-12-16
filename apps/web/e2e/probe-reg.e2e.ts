import fs from 'node:fs'
import { test } from '@playwright/test'
import { EVID, settle, uid } from './lib'

// AUTH-02 UI: how field errors are shown (native validation vs inline translated).
test('AUTH-02 UI errors', async ({ page }) => {
  const out: Record<string, unknown> = {}
  for (const l of ['en', 'bn']) {
    await page.goto(`/${l}/register`); await settle(page)
    out[`${l}-required`] = await page.locator('main form input').evaluateAll((els) => els.map((e) => [(e as HTMLInputElement).name || (e as HTMLInputElement).type, (e as HTMLInputElement).required, (e as HTMLInputElement).validationMessage]))
    await page.locator('input[type=email]').fill('bad@')
    out[`${l}-badEmailNative`] = await page.locator('input[type=email]').evaluate((e) => (e as HTMLInputElement).validationMessage)
    // server-side: valid shape, 9-char password
    await page.locator('input[type=email]').fill(`qa.a02ui.${uid()}@email.com`)
    await page.locator('main form input').first().fill('QA Name')
    await page.locator('input[type=password]').first().fill('abcdefghi')
    await page.getByRole('checkbox').first().check()
    await page.locator('main form button[type=submit]').click(); await page.waitForTimeout(2000)
    out[`${l}-short`] = (await page.locator('main form').innerText()).replace(/\n+/g, ' / ').slice(0, 400)
    await page.locator('input[type=password]').first().fill('password123')
    await page.locator('main form button[type=submit]').click(); await page.waitForTimeout(2000)
    out[`${l}-common`] = (await page.locator('main form').innerText()).replace(/\n+/g, ' / ').slice(0, 400)
  }
  fs.writeFileSync(`${EVID}/auth/auth02-ui.json`, JSON.stringify(out, null, 1))
})
