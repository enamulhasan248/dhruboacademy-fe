import fs from 'node:fs'
import { test } from '@playwright/test'
import { EVID, call, settle, uid } from './lib'

// AUTH-07 UI part: resend countdown and throttled message on W1-09.
test('AUTH-07 UI resend countdown', async ({ browser }) => {
  const email = `qa.a07ui.${uid()}@email.com`
  const r = await call('POST', '/auth/register', undefined, { email, password: 'qa-pass-2026!x', fullName: 'QA', preferredLocale: 'en' })
  const rt = /shikhi_rt=([^;]+)/.exec(r.headers.get('set-cookie') ?? '')![1]
  const ctx = await browser.newContext()
  await ctx.addCookies([{ name: 'shikhi_rt', value: rt, domain: 'localhost', path: '/api/v1/auth', httpOnly: true, secure: true, sameSite: 'Lax' }])
  const page = await ctx.newPage(); await page.goto('/en/verify'); await settle(page)
  const states: string[] = [(await page.locator('#main').last().innerText()).slice(0, 300)]
  for (let i = 0; i < 3; i++) {
    const b = page.getByRole('button', { name: /Resend/ }).first()
    if (await b.isEnabled().catch(() => false)) await b.click()
    await page.waitForTimeout(1500)
    states.push((await page.locator('#main').last().innerText()).slice(0, 300))
  }
  fs.mkdirSync(`${EVID}/auth`, { recursive: true }); fs.writeFileSync(`${EVID}/auth/auth07-ui.json`, JSON.stringify(states, null, 1))
})
