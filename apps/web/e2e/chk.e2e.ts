import fs from 'node:fs'
import { test, expect } from '@playwright/test'
import { API, C, EVID, P, call, flushRateLimits, fx, login, mailBody, settle, signIn, sql, uid, waitMail, type Session } from './lib'

const OUT = `${EVID}/chk`
const save = (name: string, data: unknown) => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data, null, 1)) }
test.beforeEach(async () => { await flushRateLimits() })
const NEWPW = 'qa-pass-2026!x'

const idem = () => ({ 'idempotency-key': `qa-${uid()}` })
const order = (s: Session, courseId: string, expectedPrice: number, couponCode?: string, key = idem()) => call('POST', '/orders', s.token, { courseId, expectedPrice, ...(couponCode !== undefined ? { couponCode } : {}) }, key)
const pay = (s: Session, orderId: string) => call('POST', `/orders/${orderId}/pay`, s.token, {}, idem())
/** Submits one of the stub gateway's forms (Pay / Fail / Cancel) like the browser would. */
async function stub(gatewayUrl: string, button: 'Pay' | 'Fail' | 'Cancel', tweak: (f: Record<string, string>) => void = () => {}) {
  const html = await (await fetch(gatewayUrl)).text()
  const forms = [...html.matchAll(/<form method="post" action="([^"]+)">(.*?)<button>(\w+)<\/button><\/form>/g)]
  const f = forms.find((m) => m[3] === button)!
  const fields = Object.fromEntries([...f[2].matchAll(/name="(\w+)" value="([^"]*)"/g)].map((m) => [m[1], m[2]]))
  tweak(fields)
  const r = await fetch(new URL(f[1], gatewayUrl), { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' })
  return { status: r.status, location: r.headers.get('location'), fields }
}
async function newStudent(locale: 'en' | 'bn' = 'en'): Promise<Session & { email: string }> {
  await flushRateLimits()
  const email = `qa.chk.${uid()}@email.com`
  await call('POST', '/auth/register', undefined, { email, password: NEWPW, fullName: 'QA Buyer', preferredLocale: locale })
  const m = await waitMail(email, 1)
  const tok = decodeURIComponent(/token=([^&\s"]+)/.exec((await mailBody(m[0].ID)).Text)![1])
  await call('POST', '/auth/verify-email', undefined, { token: tok })
  return { ...(await login(email, NEWPW)), email }
}
const enrollment = (userId: string, courseId: string) => sql(`select concat(status,'/',source) from enrollments where user_id='${userId}' and course_id='${courseId}'`)

test('CHK-01 happy path via UI + stub Pay; receipt email', async ({ browser }) => {
  const F = fx(); const b = await newStudent('en')
  const ctx = await browser.newContext(); await signIn(ctx, b.email, NEWPW)
  const page = await ctx.newPage()
  await page.goto(`/en/checkout/${F.C_PAID.slug}`); await settle(page)
  const before = await page.locator('#main').last().innerText()
  await page.getByRole('button', { name: /^Pay/ }).first().click()
  await page.waitForURL(/stub\/checkout/, { timeout: 30_000 })
  const enrolledWhileOnGateway = enrollment(b.user.id, F.C_PAID.id)
  await page.getByRole('button', { name: 'Pay' }).click()
  await page.waitForURL(/checkout\/result/, { timeout: 30_000 })
  const states: string[] = []
  for (let i = 0; i < 6; i++) { states.push((await page.locator('#main').last().innerText().catch(() => '')).split('\n')[0]); await page.waitForTimeout(1000) }
  await page.screenshot({ path: `${OUT}/chk01-result.png` })
  const mails = await waitMail(b.email, 2, 45_000)
  const receipt = mails.find((m) => !/verif/i.test(m.Subject))
  save('chk01', { checkoutPage: before.slice(0, 300), enrolledWhileOnGateway, states, enrollmentAfter: enrollment(b.user.id, F.C_PAID.id), receiptSubject: receipt?.Subject ?? null, url: page.url() })
  expect(enrolledWhileOnGateway).toBe('')
  expect(enrollment(b.user.id, F.C_PAID.id)).toBe('ACTIVE/PURCHASE')
  expect(receipt).toBeTruthy()
})

test('CHK-02/03 result page never trusts redirect; Fail / Cancel keep order PENDING', async ({ browser }) => {
  const F = fx(); const b = await newStudent()
  const o = (await order(b, F.C_OTHER.id, 1200)).body
  const ctx = await browser.newContext(); await signIn(ctx, b.email, NEWPW); const page = await ctx.newPage()
  await page.goto(`/en/checkout/result?order=${o.id}`); await settle(page); await page.waitForTimeout(3000)
  const manual = (await page.locator('#main').last().innerText()).slice(0, 200)
  const out: Record<string, unknown> = { manual, enrolledAfterManual: enrollment(b.user.id, F.C_OTHER.id) }
  for (const btn of ['Fail', 'Cancel'] as const) {
    const p = (await pay(b, o.id)).body
    const r = await stub(p.gatewayUrl, btn)
    await page.goto(r.location!.replace(/^https?:\/\/[^/]+/, '')); await settle(page); await page.waitForTimeout(3000)
    out[btn] = { redirect: r.location, text: (await page.locator('#main').last().innerText()).slice(0, 250), retry: await page.getByRole('link', { name: /retry|try again/i }).or(page.getByRole('button', { name: /retry|try again/i })).count(), orderStatus: (await call('GET', `/orders/${o.id}`, b.token)).body.status }
  }
  save('chk02-03', out)
  expect(out.enrolledAfterManual).toBe('')
  expect(manual).not.toMatch(/success|you are enrolled|payment received/i)
  expect((out.Fail as any).orderStatus).toBe('PENDING'); expect((out.Cancel as any).orderStatus).toBe('PENDING')
})

test('CHK-06/07/08/09 checkout states (API + UI)', async ({ browser }) => {
  const F = fx(); const out: Record<string, unknown> = {}
  const sNew = await login(F.S_NEW.email, F.S_NEW.password)
  out.apiUnverified = (await order(sNew, F.C_PAID.id, 1000)).body?.code
  out.apiAlready = (await order(await login(P.S1), C.english.id, 1500)).body?.code
  const rafiq = await login(P.T1)
  out.apiOwn = (await order(rafiq, C.python.id, 2500)).body?.code
  const other = await order(rafiq, F.C_OTHER.id, 1200); out.apiOtherTeacherCourse = [other.status, other.body?.status]
  out.apiDraft = (await order(await login(P.S2), F.C_DRAFT.id, 0)).body?.code
  out.apiUnpub = (await order(await login(F.S_FRESH.email, F.S_FRESH.password), F.C_UNPUB.id, 500)).body?.code
  for (const [k, email, pw, slug] of [['unverified', F.S_NEW.email, F.S_NEW.password, F.C_PAID.slug], ['already', P.S1, undefined, C.english.slug], ['own', P.T1, undefined, C.python.slug], ['draft', P.S2, undefined, F.C_DRAFT.slug]] as const) {
    await flushRateLimits()
    const ctx = await browser.newContext(); await signIn(ctx, email, pw); const page = await ctx.newPage()
    await page.goto(`/en/checkout/${slug}`); await settle(page); await page.waitForTimeout(1500)
    out[`ui-${k}`] = { text: (await page.locator('#main').last().innerText()).slice(0, 300), payButton: await page.getByRole('button', { name: /^Pay/ }).count() }
    await ctx.close()
  }
  save('chk06-09', out)
  expect(out).toMatchObject({ apiUnverified: 'EMAIL_NOT_VERIFIED', apiAlready: 'ALREADY_ENROLLED', apiOwn: 'OWN_COURSE', apiDraft: 'COURSE_NOT_PURCHASABLE', apiUnpub: 'COURSE_NOT_PURCHASABLE' })
  expect((out['ui-unverified'] as any).payButton).toBe(0)
})

test('CHK-10 PRICE_MISMATCH', async () => {
  const F = fx(); const b = await newStudent()
  const r = await order(b, F.C_PAID.id, 999)
  save('chk10', { status: r.status, body: r.body })
  expect(r.body?.code).toBe('PRICE_MISMATCH')
})

test('CHK-11/15 free course and 100% coupon → PAID at once, no gateway (UD-05)', async () => {
  const F = fx(); const b = await newStudent()
  const free = await order(b, F.C_FREE.id, 0)
  const c100 = await order(b, F.C_PAID.id, 1000, 'FREE100')
  const red = sql(`select count(*) from coupon_redemptions where coupon_id='${F.coupons.FREE100}'`)
  const mails = await waitMail(b.email, 3, 45_000)
  save('chk11-15', { free: { s: free.status, status: free.body?.status, total: free.body?.totalAmount }, freeEnrollment: enrollment(b.user.id, F.C_FREE.id), coupon100: { s: c100.status, status: c100.body?.status, list: c100.body?.listPrice, discount: c100.body?.discountAmount, total: c100.body?.totalAmount, code: c100.body?.code }, coupon100Enrollment: enrollment(b.user.id, F.C_PAID.id), redemptions: red, mails: mails.map((m) => m.Subject) })
  expect(free.body?.status).toBe('PAID'); expect(enrollment(b.user.id, F.C_FREE.id)).toBe('ACTIVE/FREE')
  expect(c100.body?.status).toBe('PAID'); expect(c100.body?.totalAmount).toBe('0.00')
})

test('CHK-12/13/14/16/17 coupons', async () => {
  const F = fx(); const b = await newStudent(); const out: Record<string, unknown> = {}
  const chk = async (code: string, courseId = F.C_PAID.id) => { await flushRateLimits(); const r = await call('POST', '/coupons/check', b.token, { courseId, code }); return r.status === 200 ? `OK total=${r.body.totalAmount} disc=${r.body.discountAmount}` : r.body?.code }
  for (const c of ['PCT20', 'PLAT10', 'NOPE-XYZ', 'EXPIRED', 'FUTURE', 'PAUSED', 'MIN2000', 'OTHERCOURSE', 'FIX995']) out[`check ${c}`] = await chk(c)
  for (const c of ['pct20', 'Pct20', ' PCT20', 'PCT20 ', 'PCT 20', 'PCT-20']) { out[`check '${c}'`] = await chk(c); const o = await order(await newStudent(), F.C_PAID.id, 1000, c); out[`order '${c}'`] = o.body?.code ?? `${o.body?.status} total=${o.body?.totalAmount}` }
  out['order FIX995'] = (await order(await newStudent(), F.C_PAID.id, 1000, 'FIX995')).body?.code
  // price 1–9 refused (CHK-14 / UD-22), boundary 10 accepted (CHK-16)
  const ca = await login(P.CA1)
  const s = (await call('GET', `/studio/courses/${F.C_OTHER.id}`, ca.token)).body
  out['price 5'] = (await call('PATCH', `/courses/${F.C_OTHER.id}`, ca.token, { lockVersion: s.lockVersion, price: 5 })).body?.code
  const s2 = (await call('GET', `/studio/courses/${F.C_OTHER.id}`, ca.token)).body
  out['price 10'] = (await call('PATCH', `/courses/${F.C_OTHER.id}`, ca.token, { lockVersion: s2.lockVersion, price: 10 })).status
  const b2 = await newStudent()
  const o10 = await order(b2, F.C_OTHER.id, 10); out['order total 10'] = [o10.status, o10.body?.status, o10.body?.totalAmount]
  const s3 = (await call('GET', `/studio/courses/${F.C_OTHER.id}`, ca.token)).body
  out['price 500001'] = (await call('PATCH', `/courses/${F.C_OTHER.id}`, ca.token, { lockVersion: s3.lockVersion, price: 500001 })).body?.code
  const s4 = (await call('GET', `/studio/courses/${F.C_OTHER.id}`, ca.token)).body
  out['price restore 1200'] = (await call('PATCH', `/courses/${F.C_OTHER.id}`, ca.token, { lockVersion: s4.lockVersion, price: 1200 })).status
  save('chk12-17', out)
  expect(out).toMatchObject({ 'check PCT20': 'OK total=800.00 disc=200.00', 'check PLAT10': 'OK total=900.00 disc=100.00', 'check NOPE-XYZ': 'COUPON_NOT_FOUND', 'check EXPIRED': 'COUPON_EXPIRED', 'check FUTURE': 'COUPON_NOT_STARTED', 'check PAUSED': 'COUPON_INACTIVE', 'check MIN2000': 'COUPON_MIN_ORDER', 'check OTHERCOURSE': 'COUPON_NOT_FOR_COURSE' })
  expect(out['order FIX995']).toBe('ORDER_TOTAL_BELOW_GATEWAY_MIN'); expect(out['price 5']).toBe('PRICE_BELOW_GATEWAY_MIN')
  for (const c of [' PCT20', 'PCT20 ', 'PCT 20', 'PCT-20']) { expect(out[`check '${c}'`], c).toBe('COUPON_NOT_FOUND'); expect(out[`order '${c}'`], c).toBe('COUPON_NOT_FOUND') }
  for (const c of ['pct20', 'Pct20']) expect(String(out[`check '${c}'`])).toContain('total=800.00')
})

test('CHK-18/19 ONEUSE race between check and order; PENDING resume', async () => {
  const F = fx(); const a = await newStudent(); const b = await newStudent()
  const ca = await call('POST', '/coupons/check', a.token, { courseId: F.C_PAID.id, code: 'ONEUSE' })
  const cb = await call('POST', '/coupons/check', b.token, { courseId: F.C_PAID.id, code: 'ONEUSE' })
  const oa = await order(a, F.C_PAID.id, 1000, 'ONEUSE')
  const ob = await order(b, F.C_PAID.id, 1000, 'ONEUSE')
  const drift = sql('select count(*) from v_coupon_counter_drift')
  const again = await order(a, F.C_PAID.id, 1000, 'ONEUSE')
  save('chk18-19', { checkA: ca.status, checkB: cb.status, orderA: [oa.status, oa.body?.status, oa.body?.totalAmount], orderB: ob.body?.code ?? ob.status, drift, resume: { status: again.status, sameOrder: again.body?.id === oa.body?.id } })
  expect(ob.body?.code).toBe('COUPON_EXHAUSTED'); expect(drift).toBe('0')
  expect(again.status).toBe(200); expect(again.body?.id).toBe(oa.body?.id)
})

test('CHK-21/22/23 attempts limit, idempotency, mass assignment', async () => {
  const F = fx(); const b = await newStudent()
  const key = idem()
  const [x, y] = await Promise.all([order(b, F.C_OTHER.id, 1200, undefined, key), order(b, F.C_OTHER.id, 1200, undefined, key)])
  const z = await order(b, F.C_OTHER.id, 1200, undefined, key)
  const orders = sql(`select count(*) from orders where user_id='${b.user.id}'`)
  const mass = await call('POST', '/orders', b.token, { courseId: F.C_OTHER.id, expectedPrice: 1200, totalAmount: 1, status: 'PAID', discountAmount: 1199 }, idem())
  const codes: string[] = []
  for (let i = 0; i < 11; i++) { const p = await pay(b, x.body.id ?? y.body.id); codes.push(p.status === 200 ? 'ok' : p.body?.code) }
  const samePayKey = idem(); const p1 = await call('POST', `/orders/${x.body.id ?? y.body.id}/pay`, b.token, {}, samePayKey)
  save('chk21-23', { concurrent: [x.status, x.body?.code ?? x.body?.id, y.status, y.body?.code ?? y.body?.id], replay: [z.status, z.body?.id], ordersForUser: orders, mass: [mass.status, mass.body?.code, mass.body?.details], payCodes: codes, afterLimit: p1.body?.code })
  expect(orders).toBe('1')
  expect(mass.status).toBe(422)
  expect(codes.slice(0, 10).every((c) => c === 'ok')).toBe(true); expect(codes[10]).toBe('PAYMENT_ATTEMPTS_EXCEEDED')
})

test('CHK-24/25 IPN wrong amount / bad sign / duplicate; second payment → DUPLICATE', async () => {
  const F = fx(); const b = await newStudent(); const adm = await login(P.ADM)
  const o = (await order(b, F.C_OTHER.id, 1200)).body
  // wrong amount
  const p1 = (await pay(b, o.id)).body
  const wrong = await stub(p1.gatewayUrl, 'Pay', (f) => { f.amount = '10.00'; f.val_id = 'stub.' + Buffer.from(JSON.stringify({ tranId: f.tran_id, amount: '10.00' })).toString('base64url') })
  const afterWrong = (await call('GET', `/orders/${o.id}`, b.token)).body
  // bad signature on IPN
  const p2 = (await pay(b, o.id)).body
  const html = await (await fetch(p2.gatewayUrl)).text()
  const tran = /name="tran_id" value="([^"]+)"/.exec(html)![1]; const val = /name="val_id" value="([^"]+)"/.exec(html)![1]
  const bad = await fetch(`${API}/payments/sslcommerz/ipn`, { method: 'POST', body: new URLSearchParams({ tran_id: tran, val_id: val, amount: '1200.00', currency: 'BDT', status: 'VALID', verify_sign: 'bad', store_passwd: 'secret-should-be-stripped' }) })
  const afterBad = (await call('GET', `/orders/${o.id}`, b.token)).body
  // good IPN twice (duplicate delivery)
  const good1 = await fetch(`${API}/payments/sslcommerz/ipn`, { method: 'POST', body: new URLSearchParams({ tran_id: tran, val_id: val, amount: '1200.00', currency: 'BDT', status: 'VALID', store_passwd: 'secret-should-be-stripped' }) })
  const good2 = await fetch(`${API}/payments/sslcommerz/ipn`, { method: 'POST', body: new URLSearchParams({ tran_id: tran, val_id: val, amount: '1200.00', currency: 'BDT', status: 'VALID' }) })
  const afterGood = (await call('GET', `/orders/${o.id}`, b.token)).body
  // CHK-25: a different earlier attempt (p1's tran) succeeds too → duplicate
  const tran1 = p1.tranId
  const dup = await fetch(`${API}/payments/sslcommerz/ipn`, { method: 'POST', body: new URLSearchParams({ tran_id: tran1, val_id: 'stub.' + Buffer.from(JSON.stringify({ tranId: tran1, amount: '1200.00' })).toString('base64url'), amount: '1200.00', currency: 'BDT', status: 'VALID' }) })
  const pays = sql(`select concat(status,':',requires_review) from payments where order_id='${o.id}' order by created_at`)
  const enr = sql(`select count(*) from enrollments where user_id='${b.user.id}' and course_id='${F.C_OTHER.id}'`)
  const rawPw = sql(`select count(*) from payment_gateway_events where cast(payload as char) like '%secret-should-be-stripped%'`)
  const dupTab = (await call('GET', '/admin/payments?tab=duplicates', adm.token)).body
  save('chk24-25', { wrong: [wrong.status, afterWrong.status], badSignIpn: [bad.status, afterBad.status], good: [good1.status, good2.status, afterGood.status], dupIpn: dup.status, payments: pays, enrollments: enr, storePasswordStoredRows: rawPw, dupTabHasOrder: JSON.stringify(dupTab).includes(o.id) })
  expect(afterWrong.status).toBe('PENDING'); expect(afterBad.status).toBe('PENDING'); expect(afterGood.status).toBe('PAID')
  expect(enr).toBe('1'); expect(rawPw).toBe('0'); expect(JSON.stringify(dupTab)).toContain(o.id)
})

test('CHK-27/28/29 orders list, detail, print, order number format', async ({ browser }) => {
  const nums = sql("select order_no from orders where order_no like 'ORD-2026-%' order by order_no").split('\n')
  const seq = nums.map((n) => Number(n.slice(-6)))
  const gaps = seq.filter((n, i) => i > 0 && n !== seq[i - 1] + 1)
  const ctx = await browser.newContext(); await signIn(ctx, P.S1); const page = await ctx.newPage()
  await page.goto('/en/account/orders'); await settle(page)
  const list = (await page.locator('#main').last().innerText()).slice(0, 700)
  await page.goto('/en/account/orders?status=REFUNDED'); await settle(page)
  const filtered = (await page.locator('#main').last().innerText()).slice(0, 300)
  await page.goto('/en/account/orders/01a2381c-ac67-75cd-bcf2-4ba022e7ff7e'); await settle(page)
  const detail = (await page.locator('#main').last().innerText()).slice(0, 700)
  await page.emulateMedia({ media: 'print' }); await page.screenshot({ path: `${OUT}/chk28-print.png`, fullPage: true })
  const navVisibleInPrint = await page.locator('header').first().isVisible().catch(() => false)
  save('chk27-29', { formatOk: nums.every((n) => /^ORD-2026-\d{6}$/.test(n)), count: nums.length, gaps, list, filtered, detail, navVisibleInPrint })
  expect(nums.every((n) => /^ORD-2026-\d{6}$/.test(n))).toBe(true)
  expect(gaps).toEqual([])
  expect(navVisibleInPrint).toBe(false)
})

test('CHK-30 order after UTM visit → attribution_touch_id', async ({ browser }) => {
  const F = fx(); const b = await newStudent()
  const ctx = await browser.newContext(); await signIn(ctx, b.email, NEWPW); const page = await ctx.newPage()
  await page.goto('/en?utm_source=google&utm_medium=cpc&utm_campaign=qa-chk30'); await settle(page); await page.waitForTimeout(1500)
  await page.goto(`/en/checkout/${F.C_FREE.slug}`); await settle(page)
  await page.getByRole('checkbox').first().check(); await page.getByRole('button', { name: /Enroll for free/ }).click(); await page.waitForTimeout(5000)
  const row = sql(`select coalesce(t.channel,'NULL'), coalesce(t.utm_campaign,'NULL') from orders o left join attribution_touches t on t.id=o.attribution_touch_id where o.user_id='${b.user.id}'`)
  save('chk30', { row, url: page.url() })
  expect(row.split('\t')[1]).toBe('qa-chk30')
})
