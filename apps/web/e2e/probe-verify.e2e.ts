import fs from 'node:fs'
import { test } from '@playwright/test'
import { call, mailBody, uid, waitMail } from './lib'
import { EVID } from './lib'

// Diagnostic for AUTH-06: /verify?token=<used> never finishes loading.
test('probe: verify page with a used token', async ({ page }) => {
  test.setTimeout(120_000)
  const email = `qa.pv.${uid()}@email.com`
  await call('POST', '/auth/register', undefined, { email, password: 'qa-pass-2026!x', fullName: 'QA', preferredLocale: 'en' })
  const tok = decodeURIComponent(/token=([^&\s"]+)/.exec((await mailBody((await waitMail(email, 1))[0].ID)).Text)![1])
  await call('POST', '/auth/verify-email', undefined, { token: tok })
  const log: string[] = []
  page.on('request', (r) => log.push(`→ ${r.method()} ${r.url().replace(/token=[^&]+/, 'token=<t>')}`))
  page.on('response', (r) => log.push(`← ${r.status()} ${r.url().replace(/token=[^&]+/, 'token=<t>')}`))
  page.on('console', (m) => log.push(`console ${m.type()} ${m.text().slice(0, 200)}`))
  const t0 = Date.now()
  await page.goto(`/en/verify?token=${encodeURIComponent(tok)}`, { waitUntil: 'commit', timeout: 60_000 }).catch((e) => log.push('goto error ' + e.message.slice(0, 100)))
  await page.waitForTimeout(15_000)
  log.push('BODY: ' + (await page.locator('body').innerText({ timeout: 3000 }).catch(() => '?')).slice(0, 400)); await page.screenshot({ path: `${EVID}/probe/verify.png` })
  log.push(`after 15s: h1=${await page.locator('h1').first().innerText({ timeout: 2000 }).catch(() => '?')} elapsed=${Date.now() - t0}`)
  fs.mkdirSync(`${EVID}/probe`, { recursive: true }); fs.writeFileSync(`${EVID}/probe/verify.txt`, log.slice(0, 200).join('\n'))
})
