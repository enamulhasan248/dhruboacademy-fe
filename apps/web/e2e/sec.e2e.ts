import fs from 'node:fs'
import { createHmac } from 'node:crypto'
import { test, expect } from '@playwright/test'
import { API, C, EVID, P, call, flushRateLimits, fx, login, mailBody, settle, signIn, sql, uid, upload, waitMail, type Session } from './lib'

const OUT = `${EVID}/sec`
const save = (name: string, data: unknown) => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data, null, 1)) }
test.beforeEach(async ({}, info) => { if (!/SEC-09/.test(info.title)) await flushRateLimits() })
const code = (r: { status: number; body: any }) => r.status < 300 ? r.status : `${r.status} ${r.body?.code ?? ''}`
const idem = () => ({ 'idempotency-key': `qa-${uid()}` })
const XSS = `<img src=x onerror="window.__xss=1">"><script>window.__xss=1</script>`
async function newStudent(): Promise<Session & { email: string }> {
  await flushRateLimits(); const email = `qa.sec.${uid()}@email.com`
  await call('POST', '/auth/register', undefined, { email, password: 'qa-pass-2026!x', fullName: 'QA Sec', preferredLocale: 'en' })
  await call('POST', '/auth/verify-email', undefined, { token: decodeURIComponent(/token=([^&\s"]+)/.exec((await mailBody((await waitMail(email, 1))[0].ID)).Text)![1]) })
  return { ...(await login(email, 'qa-pass-2026!x')), email }
}

test('SEC-01/02 stored and reflected XSS', async ({ browser }) => {
  const F = fx(); const out: Record<string, unknown> = {}
  const ca = await login(P.CA1); const t2 = await login(P.T2)
  await call('PATCH', '/me', t2.token, { headline: XSS, bio: XSS })
  const c = (await call('POST', '/courses', ca.token, { title: `QA XSS ${XSS}`.slice(0, 250), language: 'en', slug: `qa-xss-${uid().slice(-6)}`, subtitle: XSS, overview: { type: 'doc', content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'link', marks: [{ type: 'link', attrs: { href: 'javascript:window.__xss=1' } }] }] },
    { type: 'html', attrs: { html: XSS } }, { type: 'image', attrs: { src: 'x', onerror: 'window.__xss=1' } },
    { type: 'paragraph', content: [{ type: 'text', text: XSS }] }] } })).body
  out.courseCreate = c?.id ? 201 : c
  const ch = (await call('POST', '/nodes', ca.token, { courseId: c.id, parentId: null, nodeType: 'CHAPTER', title: XSS.slice(0, 200), sortKey: 'a0' })).body
  const l = (await call('POST', '/nodes', ca.token, { courseId: c.id, parentId: ch.id, nodeType: 'LESSON', title: 'L', sortKey: 'a0' })).body
  await call('POST', `/nodes/${l.id}/draft`, ca.token, { title: 'XSS lesson', contentKind: 'TEXT', body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'click', marks: [{ type: 'link', attrs: { href: 'javascript:window.__xss=1' } }] }] }] } })
  await call('POST', `/nodes/${l.id}/publish`, ca.token, {}); await call('POST', `/nodes/${ch.id}/publish`, ca.token, {})
  const s = (await call('GET', `/studio/courses/${c.id}`, ca.token)).body
  await call('PATCH', `/courses/${c.id}`, ca.token, { lockVersion: s.lockVersion, price: 0 }); await call('POST', `/courses/${c.id}/publish`, ca.token, {})
  out.couponXss = code(await call('POST', `/courses/${c.id}/coupons`, ca.token, { code: '<SCRIPT>', discountType: 'PERCENT', discountValue: 10 }))
  const st = await newStudent(); await call('PATCH', '/me', st.token, { fullName: XSS.slice(0, 140) })
  await call('POST', '/orders', st.token, { courseId: c.id, expectedPrice: 0 }, idem())
  await call('PUT', `/me/reviews/${c.id}`, st.token, { rating: 5, body: XSS })
  await call('POST', '/contact', undefined, { name: XSS.slice(0, 100), email: 'qa.x@email.com', message: XSS })
  const ctx = await browser.newContext(); await signIn(ctx, P.ADM); const page = await ctx.newPage()
  const hits: string[] = []; page.on('dialog', (d) => { hits.push('dialog ' + d.message()); d.dismiss() })
  const pages = [`/en/courses/${c.slug}`, `/en/teachers/${t2.user.id}`, '/en/teachers', `/en/learn/${c.slug}/${l.id}`, `/en/admin/users?q=QA%20Sec`, '/en/admin/monitoring', `/en/studio/courses/${c.id}/students`,
    `/en/search?q=${encodeURIComponent(XSS)}`, `/en/login?returnTo=${encodeURIComponent('javascript:window.__xss=1')}`, `/en/courses?language=${encodeURIComponent(XSS)}`]
  for (const p of pages) {
    await flushRateLimits(); await page.goto(p); await settle(page)
    const fired = await page.evaluate(() => (window as any).__xss === 1)
    const jsLinks = await page.locator('a[href^="javascript:"]').count()
    const injected = await page.locator('main img[src="x"], main script:not([src])').evaluateAll((els) => els.filter((e) => e.outerHTML.includes('__xss')).length)
    if (fired || jsLinks || injected) hits.push(`${p}: fired=${fired} jsLinks=${jsLinks} injected=${injected}`)
  }
  // click the javascript: link if rendered as a link
  out.hits = hits
  save('sec01-02', out)
  expect(hits).toEqual([])
})

test('SEC-03/12 headers, CSP, CORS', async ({ request }) => {
  const out: Record<string, unknown> = {}
  const web = await request.get('/en'); out.webHeaders = Object.fromEntries(Object.entries(web.headers()).filter(([k]) => /content-security|x-frame|x-content|referrer|strict-transport|permissions|cross-origin/.test(k)))
  const api = await fetch(`${API}/courses`); out.apiHeaders = Object.fromEntries([...api.headers].filter(([k]) => /content-security|x-frame|x-content|referrer|strict-transport|cross-origin/.test(k)))
  const o = (await (await fetch(`${API}/orders`, { method: 'OPTIONS' })).status)
  const pay = await call('POST', '/orders/x/pay', undefined, {})
  void pay
  const stubHtml = await fetch(`${API}/payments/stub/checkout?tran_id=${sql("select tran_id from payments order by created_at desc limit 1")}`)
  out.stubCsp = stubHtml.headers.get('content-security-policy')
  const corsGood = await fetch(`${API}/courses`, { headers: { origin: 'http://localhost:3000' } })
  const corsEvil = await fetch(`${API}/courses`, { headers: { origin: 'https://evil.example' } })
  const pre = await fetch(`${API}/auth/refresh`, { method: 'OPTIONS', headers: { origin: 'https://evil.example', 'access-control-request-method': 'POST' } })
  out.cors = { good: [corsGood.headers.get('access-control-allow-origin'), corsGood.headers.get('access-control-allow-credentials')], evil: corsEvil.headers.get('access-control-allow-origin'), preflightEvil: [pre.status, pre.headers.get('access-control-allow-origin')], optionsNoOrigin: o }
  save('sec03-12', out)
  expect(out.cors).toMatchObject({ evil: null }); expect(String(out.stubCsp)).toContain('form-action')
})

test('SEC-04/05/06/07/08/10/11 tokens, mass assignment, signed URLs, uploads, logs', async () => {
  const F = fx(); const out: Record<string, unknown> = {}
  const s = await login(P.S2)
  const [h, p, sig] = s.token.split('.')
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const payload = JSON.parse(Buffer.from(p, 'base64url').toString())
  out.algNone = (await call('GET', '/me', `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ ...payload, role: 'PLATFORM_ADMIN' })}.`)).status
  out.roleChanged = (await call('GET', '/admin/users', `${h}.${b64({ ...payload, role: 'PLATFORM_ADMIN' })}.${sig}`)).status
  out.expired = (await call('GET', '/me', `${h}.${b64({ ...payload, exp: Math.floor(Date.now() / 1000) - 60 })}.${sig}`)).status
  out.garbage = (await call('GET', '/me', 'not.a.jwt')).status
  // mass assignment
  const st = await login(F.S_FRESH.email, F.S_FRESH.password)
  out.meRole = code(await call('PATCH', '/me', st.token, { role: 'PLATFORM_ADMIN' }))
  out.meStatus = code(await call('PATCH', '/me', st.token, { status: 'ACTIVE', emailVerifiedAt: new Date() }))
  const ca = await login(P.CA1); const cs = (await call('GET', `/studio/courses/${C.english.id}`, ca.token)).body
  out.courseAdminId = code(await call('PATCH', `/courses/${C.english.id}`, ca.token, { lockVersion: cs.lockVersion, courseAdminId: (await login(P.T1)).user.id }))
  const t1 = await login(P.T1); const cs2 = (await call('GET', `/studio/courses/${C.english.id}`, t1.token)).body
  out.priceByTeacher = code(await call('PATCH', `/courses/${C.english.id}`, t1.token, { lockVersion: cs2.lockVersion, price: 10 }))
  out.noLockVersion = code(await call('PATCH', `/courses/${C.english.id}`, ca.token, { subtitle: 'x' }))
  out.meAfter = (await call('GET', '/me', st.token)).body?.role
  // signed URLs + bucket listing
  const learner = await login(P.S1)
  const u = await call('GET', '/media/01a2381c-8425-7da5-b807-d6ff2fdb7ad6/url?nodeId=01a2381c-83d9-7118-9f50-1a613976bfa7', learner.token)
  out.signedUrl = { status: u.status, cache: u.headers.get('cache-control'), ttl: Math.round((Date.parse(u.body?.expiresAt) - Date.now()) / 1000) }
  out.bucketList = (await fetch('http://127.0.0.1:8333/edtech-media-local?list-type=2')).status
  // uploads
  out.traversal = await (async () => { const r = await call('POST', '/media/uploads', ca.token, { courseId: F.C_PAID.id, kind: 'IMAGE', filename: '../../../etc/passwd.png', mimeType: 'image/png', sizeBytes: 68 }); return r.status < 300 ? (r.body.upload?.post?.fields?.key ?? r.body.upload?.fields?.key) : code(r) })()
  out.svg = code(await call('POST', '/media/uploads', ca.token, { courseId: F.C_PAID.id, kind: 'IMAGE', filename: 'x.svg', mimeType: 'image/svg+xml', sizeBytes: 100 }))
  // logs (second API instance on :4001)
  const log = fs.readFileSync('C:/Users/Enamul/AppData/Local/Temp/claude/s/897915181376/scratchpad/api4001.log', 'utf8')
  out.logs = { password: (log.match(/shikhi-demo-2026|qa-pass-2026/g) ?? []).length, bearer: (log.match(/Bearer ey/g) ?? []).length, refreshCookie: (log.match(/shikhi_rt=[A-Za-z0-9_-]{10}/g) ?? []).length, amzSig: (log.match(/X-Amz-Signature=[0-9a-f]{20}/g) ?? []).length, storePw: (log.match(/store_passwd/g) ?? []).length, size: log.length }
  save('sec04-11', out)
  expect([out.algNone, out.roleChanged, out.expired, out.garbage]).toEqual([401, 401, 401, 401])
  expect(out.meAfter).toBe('STUDENT'); expect(String(out.priceByTeacher)).toMatch(/^40[34]/)
  expect(out.bucketList).not.toBe(200); expect(out.svg).not.toBe(201)
  expect((out.logs as any).password + (out.logs as any).bearer + (out.logs as any).refreshCookie).toBe(0)
})

test('SEC-09 rate limits coupons/check + contact (REAL limits)', async () => {
  const F = fx(); const s = await login(P.S2); const out: Record<string, unknown> = {}
  const burst = async (n: number, fn: () => Promise<{ status: number; body: any }>) => { const st: number[] = []; let body: unknown; for (let i = 0; i < n; i++) { const r = await fn(); st.push(r.status); if (r.status === 429) body ??= r.body } return { first429: st.indexOf(429) + 1, body } }
  out.coupon = await burst(12, () => call('POST', '/coupons/check', s.token, { courseId: F.C_PAID.id, code: 'PCT20' }))
  out.contact = await burst(7, () => call('POST', '/contact', undefined, { name: 'QA', email: 'qa.rl@email.com', message: 'rate limit' }))
  await flushRateLimits()
  save('sec09', out)
  expect((out.coupon as any).first429).toBe(11); expect((out.contact as any).first429).toBe(6)
})

test('CONC-01..04/06/07/08/09 concurrency and integrity', async () => {
  const F = fx(); const adm = await login(P.ADM); const out: Record<string, unknown> = {}
  const s = await newStudent()
  const res = await Promise.all(Array.from({ length: 10 }, () => call('POST', '/orders', s.token, { courseId: F.C_OTHER.id, expectedPrice: 1200 }, idem())))
  out.conc01 = { statuses: res.map((r) => r.status), ids: [...new Set(res.map((r) => r.body?.id).filter(Boolean))].length, dbPending: sql(`select count(*) from orders where user_id='${s.user.id}' and status='PENDING'`) }
  // CONC-02
  const ca = await login(P.CA1)
  const cp = await call('POST', `/courses/${F.C_PAID.id}/coupons`, ca.token, { code: `LAST${uid().slice(-5).toUpperCase()}`, discountType: 'FIXED', discountValue: 50, maxRedemptions: 1 })
  const [a, b] = [await newStudent(), await newStudent()]
  const race = await Promise.all([a, b].map((x) => call('POST', '/orders', x.token, { courseId: F.C_PAID.id, expectedPrice: 1000, couponCode: cp.body.code }, idem())))
  out.conc02 = race.map((r) => r.body?.code ?? r.body?.status)
  // CONC-03: IPN + success redirect in parallel
  const o = race.find((r) => r.body?.id)?.body ?? (await call('POST', '/orders', a.token, { courseId: F.C_PAID.id, expectedPrice: 1000 }, idem())).body
  const buyer = race[0].body?.id ? a : b
  const p = (await call('POST', `/orders/${o.id}/pay`, buyer.token, {}, idem())).body
  const form = new URLSearchParams({ tran_id: p.tranId, val_id: 'stub.' + Buffer.from(JSON.stringify({ tranId: p.tranId, amount: o.totalAmount })).toString('base64url'), amount: o.totalAmount, currency: 'BDT', status: 'VALID' })
  await Promise.all([fetch(`${API}/payments/sslcommerz/ipn`, { method: 'POST', body: form }), fetch(`${API}/payments/sslcommerz/success`, { method: 'POST', body: form, redirect: 'manual' }), fetch(`${API}/payments/sslcommerz/ipn`, { method: 'POST', body: form })])
  await new Promise((r) => setTimeout(r, 8000))
  out.conc03 = { payments: sql(`select group_concat(status) from payments where order_id='${o.id}'`), enrollments: sql(`select count(*) from enrollments where user_id='${buyer.user.id}' and course_id='${F.C_PAID.id}'`), ledgerRows: sql(`select count(*) from transaction_logs where order_id='${o.id}'`), receipts: (await (await fetch(`http://localhost:8025/api/v1/search?query=${encodeURIComponent(`to:"${buyer.email}" subject:receipt`)}`)).json()).messages_count ?? null }
  // CONC-04: two refunds in parallel, each 70 % of paid
  const amt = Math.round(Number(o.totalAmount) * 0.7)
  const rr = await Promise.all([1, 2].map(() => call('POST', '/admin/refunds', adm.token, { orderId: o.id, amount: amt, reason: 'QA CONC-04', method: 'MANUAL', externalReference: 'QA-C4' }, idem())))
  out.conc04 = { statuses: rr.map(code), sumRequested: sql(`select coalesce(sum(amount),0) from refunds where order_id='${o.id}' and status <> 'CANCELLED'`), paid: o.totalAmount }
  // CONC-06: progress burst on first view
  const burst = await Promise.all(Array.from({ length: 10 }, () => call('PUT', `/me/progress/${F.C_PAID.lessonId}`, buyer.token, { timeSpentSeconds: 1 })))
  out.conc06 = burst.map((r) => r.status)
  // CONC-07 audit completeness
  out.conc07 = { userWritesWithoutRequestId: sql("select count(*) from audit_logs where actor_type='USER' and (request_id is null or request_id='')"), dbDirect: sql("select count(*) from audit_logs where actor_type='DB_DIRECT'"), actorTypes: sql('select group_concat(distinct actor_type) from audit_logs') }
  // CONC-08 append-only (inside a rolled-back transaction)
  try { sql("start transaction; update transaction_logs set amount = amount + 1 limit 1; rollback;"); out.conc08 = 'UPDATE ACCEPTED (no error)' } catch (e) { out.conc08 = String((e as any).stderr ?? (e as Error).message).slice(0, 200) }
  try { sql("start transaction; update quiz_attempts set score_points = 0 where status='SUBMITTED' limit 1; rollback;"); out.conc08b = 'UPDATE ACCEPTED (no error)' } catch (e) { out.conc08b = String((e as any).stderr ?? (e as Error).message).slice(0, 200) }
  // CONC-09
  out.conc09 = { drift: sql('select count(*) from v_coupon_counter_drift'), recon: JSON.stringify((await call('GET', '/admin/ledger', adm.token)).body?.reconciliation) }
  save('conc', out)
  expect((out.conc01 as any).dbPending).toBe('1'); expect((out.conc02 as string[]).filter((x) => x === 'PENDING').length).toBe(1)
  expect((out.conc03 as any).enrollments).toBe('1'); expect(Number((out.conc04 as any).sumRequested)).toBeLessThanOrEqual(Number(o.totalAmount))
  expect((out.conc06 as number[]).every((s) => s < 500)).toBe(true)
})

test('CONS-01 fixed constraints', async ({ page }) => {
  const out: Record<string, unknown> = {}
  out.courses = sql("select count(*) from courses where status='PUBLISHED' and deleted_at is null"); out.students = sql("select count(*) from users where role='STUDENT'")
  out.currencies = sql('select group_concat(distinct currency) from orders')
  out.phoneColumns = sql("select count(*) from information_schema.columns where table_schema='edtech' and table_name='users' and column_name like '%phone%'")
  await page.goto('/en/register'); await settle(page); out.registerPhoneField = await page.locator('input[type=tel], input[name*=phone]').count()
  await page.goto(`/en/checkout/${C.python.slug}`); await settle(page); out.currencySelector = await page.locator('select[name*=currency]').count()
  out.publishNeedsApproval = 'teacher CA published courses directly in STU/CA (no approval step)'
  save('cons01', out)
  expect(Number(out.courses)).toBeGreaterThan(5); expect(Number(out.students)).toBeGreaterThan(50); expect(out.registerPhoneField).toBe(0)
})
