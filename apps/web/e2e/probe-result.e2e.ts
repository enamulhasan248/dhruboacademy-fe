import fs from 'node:fs'
import { test } from '@playwright/test'
import { EVID, call, fx, login, settle, signIn, uid } from './lib'

// CHK-26 remaining result variants: expired (S-FRESH's old order), failed/cancelled in bn.
test('CHK-26 extra variants', async ({ browser }) => {
  const F = fx(); const out: Record<string, string> = {}
  const ctx = await browser.newContext(); await signIn(ctx, F.S_FRESH.email, F.S_FRESH.password); const page = await ctx.newPage()
  for (const l of ['en', 'bn']) { await page.goto(`/${l}/checkout/result?order=01a24090-868e-72e4-b2e7-62775ed7d7b3`); await settle(page); await page.waitForTimeout(2000); out[`${l} expired`] = (await page.locator('#main').last().innerText()).replace(/\n+/g, ' / ').slice(0, 200) }
  const s = await login(F.S_FRESH.email, F.S_FRESH.password)
  const o = (await call('POST', '/orders', s.token, { courseId: F.C_BN.id, expectedPrice: 800 }, { 'idempotency-key': `qa-${uid()}` })).body
  for (const btn of ['Fail', 'Cancel']) {
    const p = (await call('POST', `/orders/${o.id}/pay`, s.token, {}, { 'idempotency-key': `qa-${uid()}` })).body
    const html = await (await fetch(p.gatewayUrl)).text()
    const f = [...html.matchAll(/<form method="post" action="([^"]+)">(.*?)<button>(\w+)<\/button><\/form>/g)].find((m) => m[3] === btn)!
    await fetch(new URL(f[1], p.gatewayUrl), { method: 'POST', body: new URLSearchParams(Object.fromEntries([...f[2].matchAll(/name="(\w+)" value="([^"]*)"/g)].map((m) => [m[1], m[2]]))), redirect: 'manual' })
    await page.goto(`/bn/checkout/result?order=${o.id}`); await settle(page); await page.waitForTimeout(2500)
    out[`bn ${btn}`] = (await page.locator('#main').last().innerText()).replace(/\n+/g, ' / ').slice(0, 200)
  }
  fs.writeFileSync(`${EVID}/chk/chk26-extra.json`, JSON.stringify(out, null, 1))
})
