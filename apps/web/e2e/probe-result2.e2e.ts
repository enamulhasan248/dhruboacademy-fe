import fs from 'node:fs'
import { test } from '@playwright/test'
import { API, EVID, call, fx, login, settle, signIn, uid } from './lib'

// CHK-26: 'review' (amount mismatch) and 'owned' (second payment after enrolment) result variants.
test('CHK-26 review + owned', async ({ browser }) => {
  const F = fx(); const out: Record<string, unknown> = {}
  const s = await login(F.S_BN.email, F.S_BN.password)
  const ipn = (tran: string, amount: string) => fetch(`${API}/payments/sslcommerz/ipn`, { method: 'POST', body: new URLSearchParams({ tran_id: tran, val_id: 'stub.' + Buffer.from(JSON.stringify({ tranId: tran, amount })).toString('base64url'), amount, currency: 'BDT', status: 'VALID' }) })
  // review: order on C_FREE? no — paid course C_BN (800): IPN with wrong amount
  const o = (await call('POST', '/orders', s.token, { courseId: F.C_BN.id, expectedPrice: 800 }, { 'idempotency-key': `qa-${uid()}` })).body
  const p1 = (await call('POST', `/orders/${o.id}/pay`, s.token, {}, { 'idempotency-key': `qa-${uid()}` })).body
  const p2 = (await call('POST', `/orders/${o.id}/pay`, s.token, {}, { 'idempotency-key': `qa-${uid()}` })).body
  out.wrongIpn = (await ipn(p1.tranId, '10.00')).status
  out.orderAfterWrong = (await call('GET', `/orders/${o.id}`, s.token)).body.status
  const ctx = await browser.newContext(); await signIn(ctx, F.S_BN.email, F.S_BN.password); const page = await ctx.newPage()
  for (const l of ['en', 'bn']) { await page.goto(`/${l}/checkout/result?order=${o.id}`); await settle(page); await page.waitForTimeout(2500); out[`${l} afterWrong`] = (await page.locator('#main').last().innerText()).replace(/\n+/g, ' / ').slice(0, 200) }
  // owned: pay p2 properly → PAID; then p1 valid → duplicate
  out.goodIpn = (await ipn(p2.tranId, '800.00')).status
  out.dupIpn = (await ipn(p1.tranId, '800.00')).status
  out.orderFinal = (await call('GET', `/orders/${o.id}`, s.token)).body.status
  for (const l of ['en', 'bn']) { await page.goto(`/${l}/checkout/result?order=${o.id}`); await settle(page); await page.waitForTimeout(2500); out[`${l} final`] = (await page.locator('#main').last().innerText()).replace(/\n+/g, ' / ').slice(0, 200) }
  fs.writeFileSync(`${EVID}/chk/chk26-review-owned.json`, JSON.stringify(out, null, 1))
})
