import fs from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { API, C, EVID, P, call, flushRateLimits, fx, login, mailBody, mails, settle, signIn, sql, uid, waitMail, type Session } from './lib'

const OUT = `${EVID}/adm`
const save = (name: string, data: unknown) => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data, null, 1)) }
test.beforeEach(async () => { await flushRateLimits() })
const code = (r: { status: number; body: any }) => r.status < 300 ? r.status : `${r.status} ${r.body?.code}${r.body?.details?.fields ? ' ' + JSON.stringify(r.body.details.fields) : ''}`
const main = (page: Page) => page.locator('#main').last().innerText()
const NEWPW = 'qa-pass-2026!x'
const idem = () => ({ 'idempotency-key': `qa-${uid()}` })
async function newStudent(): Promise<Session & { email: string }> {
  await flushRateLimits()
  const email = `qa.adm.${uid()}@email.com`
  await call('POST', '/auth/register', undefined, { email, password: NEWPW, fullName: 'QA Admin Target', preferredLocale: 'en' })
  await call('POST', '/auth/verify-email', undefined, { token: decodeURIComponent(/token=([^&\s"]+)/.exec((await mailBody((await waitMail(email, 1))[0].ID)).Text)![1]) })
  return { ...(await login(email, NEWPW)), email }
}
/** Buys C-OTHER (1200) through the stub IPN; returns order id. */
async function buyOther(s: Session) {
  const F = fx()
  const o = (await call('POST', '/orders', s.token, { courseId: F.C_OTHER.id, expectedPrice: 1200 }, idem())).body
  const p = (await call('POST', `/orders/${o.id}/pay`, s.token, {}, idem())).body
  await fetch(`${API}/payments/sslcommerz/ipn`, { method: 'POST', body: new URLSearchParams({ tran_id: p.tranId, val_id: 'stub.' + Buffer.from(JSON.stringify({ tranId: p.tranId, amount: '1200.00' })).toString('base64url'), amount: '1200.00', currency: 'BDT', status: 'VALID' }) })
  return o.id as string
}

test('ADM-02..08 users', async () => {
  const adm = await login(P.ADM); const F = fx(); const out: Record<string, unknown> = {}
  const list = async (q: string) => { const r = (await call('GET', `/admin/users?${q}`, adm.token)).body; return { total: r.total, n: r.items?.length } }
  out.lists = { students: await list('role=STUDENT'), teachers: await list('role=TEACHER'), admins: await list('role=PLATFORM_ADMIN'), search: await list('q=ayesha'), suspended: await list('status=SUSPENDED'), page2: await list('role=STUDENT&page=2&pageSize=5') }
  const detail = (await call('GET', `/admin/users/01a2381c-7205-713c-babe-df23fc0e8a4b`, adm.token)).body
  out.detailKeys = Object.keys(detail)
  out.history = code(await call('GET', `/admin/users/01a2381c-7205-713c-babe-df23fc0e8a4b/history`, adm.token))
  const s = await newStudent()
  out.suspendNoReason = code(await call('POST', `/admin/users/${s.user.id}/suspend`, adm.token, {}))
  out.suspendEmptyReason = code(await call('POST', `/admin/users/${s.user.id}/suspend`, adm.token, { reason: ' ' }))
  out.suspend = code(await call('POST', `/admin/users/${s.user.id}/suspend`, adm.token, { reason: 'QA ADM-04' }))
  out.refreshAfterSuspend = code(await call('POST', '/auth/refresh', undefined, {}, { cookie: `shikhi_rt=${s.refresh}`, 'x-requested-with': 'shikhi-web' }))
  out.reactivate = code(await call('POST', `/admin/users/${s.user.id}/reactivate`, adm.token, { reason: 'QA ADM-04' }))
  out.lastAdmin = code(await call('POST', `/admin/users/${adm.user.id}/suspend`, adm.token, { reason: 'QA ADM-05' }))
  out.lastAdminDeactivate = code(await call('POST', `/admin/users/${adm.user.id}/deactivate`, adm.token, { reason: 'QA ADM-05' }))
  out.teacherWithCourses = code(await call('POST', `/admin/users/01a2381c-71b7-718a-b2c5-db857170d9fe/deactivate`, adm.token, { reason: 'QA ADM-06' }))
  const beforeMails = (await mails(s.email)).length
  out.resetEmail = code(await call('POST', `/admin/users/${s.user.id}/reset-password`, adm.token, { mode: 'email' }))
  const rt = await call('POST', `/admin/users/${s.user.id}/reset-password`, adm.token, { mode: 'temp' })
  out.resetTemp = { status: rt.status, hasTemp: !!rt.body?.tempPassword }
  await new Promise((r) => setTimeout(r, 6000)); out.resetMail = (await mails(s.email)).length > beforeMails
  // ADM-08 create teacher
  out.createExisting = code(await call('POST', '/admin/teachers', adm.token, { email: 'rafiq@shikhi.example', fullName: 'x', preferredLocale: 'en', sendWelcome: false }))
  const wm = await mails(F.T_NEW.email); const welcome = wm.length ? await mailBody(wm[wm.length - 1].ID) : null
  out.welcome = welcome ? { subject: welcome.Subject, containsTempPw: welcome.Text.includes(F.T_NEW.tempPassword), links: welcome.Text.match(/https?:\/\/\S+/g) } : null
  save('adm02-08', out)
  expect(String(out.suspendNoReason)).toMatch(/STATUS_REASON_REQUIRED|VALIDATION_FAILED/); expect(out.suspend).toBe(200)
  expect(String(out.refreshAfterSuspend)).toMatch(/^401/); expect(String(out.lastAdmin)).toContain('LAST_PLATFORM_ADMIN')
  expect(String(out.teacherWithCourses)).toContain('USER_HAS_TEACHING_ASSIGNMENTS'); expect((out.resetTemp as any).hasTemp).toBe(true)
  expect(String(out.createExisting)).toContain('EMAIL_TAKEN'); expect((out.welcome as any)?.containsTempPw).toBe(false)
})

test('ADM-09/10/11 courses, course admin change, deleted + restore', async () => {
  const adm = await login(P.ADM); const F = fx(); const out: Record<string, unknown> = {}
  out.coursesList = (await call('GET', '/admin/courses', adm.token)).body?.total
  out.courseDetailKeys = Object.keys((await call('GET', `/admin/courses/${C.python.id}`, adm.token)).body ?? {})
  out.unpublishAny = code(await call('POST', `/courses/${F.C_OTHER.id}/unpublish`, adm.token, { reason: 'QA ADM-09' }))
  out.republishByCA = code(await call('POST', `/courses/${F.C_OTHER.id}/publish`, (await login(P.CA1)).token, {}))
  out.toStudent = code(await call('PUT', `/admin/courses/${F.C_OTHER.id}/admin`, adm.token, { userId: (await login(P.S1)).user.id, reason: 'QA ADM-10' }))
  const maliha = await login('maliha@shikhi.example')
  out.toTeacher = code(await call('PUT', `/admin/courses/${F.C_OTHER.id}/admin`, adm.token, { userId: maliha.user.id, reason: 'QA ADM-10' }))
  out.back = code(await call('PUT', `/admin/courses/${F.C_OTHER.id}/admin`, adm.token, { userId: (await login(P.CA1)).user.id, reason: 'QA ADM-10 restore' }))
  // restore the STU-24 batch (section) — non-root child first
  const stu = JSON.parse(fs.readFileSync(`${EVID}/stu/stu07-24.json`, 'utf8'))
  const del = (await call('GET', '/admin/deleted', adm.token)).body
  const items = Array.isArray(del) ? del : del.items ?? []
  out.deletedCount = items.length
  const child = sql(`select id from content_nodes where parent_id='${stu.sectionId}' limit 1`)
  out.restoreNonRoot = code(await call('POST', `/admin/nodes/${child}/restore`, adm.token, { reason: 'QA ADM-11' }))
  out.restoreRoot = code(await call('POST', `/admin/nodes/${stu.sectionId}/restore`, adm.token, { reason: 'QA ADM-11' }))
  out.requestClosed = sql(`select status from node_restore_requests where node_id='${stu.sectionId}' order by created_at desc limit 1`)
  out.restoreAgain = code(await call('POST', `/admin/nodes/${stu.sectionId}/restore`, adm.token, { reason: 'QA ADM-11' }))
  // decline: delete again, request, decline
  const ca = await login(P.CA1)
  await call('DELETE', `/nodes/${stu.sectionId}`, ca.token)
  const rq = (await call('POST', `/nodes/${stu.sectionId}/restore-request`, ca.token, { reason: 'QA decline' })).body
  out.decline = code(await call('POST', `/admin/restore-requests/${rq?.id}/decline`, adm.token, { reason: 'QA decline reason' }))
  save('adm09-11', out)
  expect(out.unpublishAny).toBe(200); expect(String(out.toStudent)).toContain('INVALID_COURSE_ADMIN')
  expect(String(out.restoreNonRoot)).toContain('NOT_BATCH_ROOT'); expect(out.restoreRoot).toBe(200); expect(String(out.restoreAgain)).toContain('NODE_NOT_DELETED')
})

test('ADM-12/13 grants (UD-15) and re-access resets progress (UD-16)', async () => {
  const adm = await login(P.ADM); const F = fx(); const out: Record<string, unknown> = {}
  const grant = (userId: string, courseId = F.C_BN.id) => call('POST', '/admin/enrollments', adm.token, { userId, courseId, reason: 'QA ADM-12' })
  out.noReason = code(await call('POST', '/admin/enrollments', adm.token, { userId: (await login(P.S1)).user.id, courseId: F.C_BN.id }))
  out.already = code(await grant((await login(P.S1)).user.id, C.english.id))
  out.ownTeacher = code(await grant((await login(P.CA1)).user.id, F.C_BN.id))
  out.suspended = code(await grant(F.S_SUSP.id))
  const d = await newStudent(); await call('POST', `/admin/users/${d.user.id}/deactivate`, adm.token, { reason: 'QA ADM-12' })
  out.deactivated = code(await grant(d.user.id))
  // UD-16
  const s = await newStudent()
  const g = (await grant(s.user.id)).body
  await call('PUT', `/me/progress/${F.C_BN.lessonId}`, s.token, { completed: true })
  const p1 = (await call('GET', `/me/courses/${F.C_BN.id}/progress`, s.token)).body
  await call('POST', `/admin/enrollments/${g.id}/revoke`, adm.token, { reason: 'QA ADM-13' })
  out.regrant = code(await grant(s.user.id))
  const p2 = (await call('GET', `/me/courses/${F.C_BN.id}/progress`, s.token)).body
  out.ud16 = { before: p1.percent, after: p2.percent, lessonStatusAfter: JSON.stringify(p2.tree).match(/"status":"(\w+)"/)?.[1], lastNodeId: p2.lastNodeId, enrollmentRows: sql(`select count(*) from enrollments where user_id='${s.user.id}' and course_id='${F.C_BN.id}'`) }
  save('adm12-13', out)
  expect(String(out.already)).toContain('ALREADY_ENROLLED'); expect(String(out.ownTeacher)).toContain('GRANT_FORBIDDEN')
  expect(String(out.suspended)).toMatch(/^4/); expect(String(out.deactivated)).toMatch(/^4/)
  expect((out.ud16 as any).after).toBe(0)
})

test('ADM-14..19 orders, payments, refunds', async () => {
  const adm = await login(P.ADM); const out: Record<string, unknown> = {}
  out.ordersTabs = Object.fromEntries(await Promise.all(['', 'status=PAID', 'status=PENDING', 'status=REFUNDED'].map(async (q) => [q || 'all', (await call('GET', `/admin/orders?${q}`, adm.token)).body?.total])))
  const s = await newStudent(); const oid = await buyOther(s)
  const od = (await call('GET', `/admin/orders/${oid}`, adm.token)).body
  out.orderDetailKeys = Object.keys(od ?? {}); out.rawHasStorePw = JSON.stringify(od).includes('store_passwd')
  out.paymentsTabs = Object.fromEntries(await Promise.all(['review', 'duplicates', 'stuck', 'failed'].map(async (t) => [t, (await call('GET', `/admin/payments?tab=${t}`, adm.token)).body?.total ?? (await call('GET', `/admin/payments?tab=${t}`, adm.token)).body?.length])))
  const validated = sql(`select id from payments where order_id='${oid}' and status='VALIDATED' limit 1`)
  out.releaseValidated = code(await call('POST', `/admin/payments/${validated}/release`, adm.token, { note: 'QA' }))
  const dup = sql("select id from payments where status='DUPLICATE' and requires_review=1 limit 1")
  out.refuseDuplicate = dup ? code(await call('POST', `/admin/payments/${dup}/refuse`, adm.token, { note: 'QA ADM-15' })) : 'no duplicate'
  // partial + partial + over
  const r1 = await call('POST', '/admin/refunds', adm.token, { orderId: oid, amount: 200, reason: 'QA partial 1', method: 'MANUAL', revokeAccess: false, externalReference: 'QA-P1' }, idem())
  if (r1.body?.id) await call('POST', `/admin/refunds/${r1.body.id}/complete`, adm.token, { externalReference: 'QA-P1' }, idem())
  out.afterPartial1 = (await call('GET', `/admin/orders/${oid}`, adm.token)).body?.status
  out.over = code(await call('POST', '/admin/refunds', adm.token, { orderId: oid, amount: 5000, reason: 'QA over', method: 'MANUAL', externalReference: 'QA-O' }, idem()))
  out.noRef = code(await call('POST', '/admin/refunds', adm.token, { orderId: oid, amount: 100, reason: 'QA noref', method: 'MANUAL' }, idem()))
  const key = idem()
  const [d1, d2] = await Promise.all([call('POST', '/admin/refunds', adm.token, { orderId: oid, amount: 1000, reason: 'QA rest', method: 'MANUAL', revokeAccess: true, externalReference: 'QA-P2' }, key), call('POST', '/admin/refunds', adm.token, { orderId: oid, amount: 1000, reason: 'QA rest', method: 'MANUAL', revokeAccess: true, externalReference: 'QA-P2' }, key)])
  out.doubleClick = [d1.status, d2.status, d1.body?.id === d2.body?.id || d2.body?.code]
  const rid = d1.body?.id ?? d2.body?.id
  out.complete = code(await call('POST', `/admin/refunds/${rid}/complete`, adm.token, { externalReference: 'QA-P2' }, idem()))
  out.completeAgain = code(await call('POST', `/admin/refunds/${rid}/cancel`, adm.token, {}, idem()))
  out.final = { order: (await call('GET', `/admin/orders/${oid}`, adm.token)).body?.status, enrollment: sql(`select status from enrollments where user_id='${s.user.id}' and course_id='${fx().C_OTHER.id}'`) }
  await new Promise((r) => setTimeout(r, 6000)); out.refundMail = (await mails(s.email)).map((m) => m.Subject)
  // ADM-18 window: backdate paid_at 8 days
  const s2 = await newStudent(); const o2 = await buyOther(s2)
  sql(`update orders set paid_at = utc_timestamp() - interval 8 day where id='${o2}'`)
  out.windowClosed = code(await call('POST', '/admin/refunds', adm.token, { orderId: o2, amount: 1200, reason: 'QA late', method: 'MANUAL', externalReference: 'QA-L' }, idem()))
  out.windowOverride = code(await call('POST', '/admin/refunds', adm.token, { orderId: o2, amount: 1200, reason: 'QA late', method: 'MANUAL', externalReference: 'QA-L', overrideWindow: true, overrideReason: 'QA override' }, idem()))
  save('adm14-19', out)
  expect(out.rawHasStorePw).toBe(false); expect(out.afterPartial1).toBe('PARTIALLY_REFUNDED'); expect(String(out.over)).toContain('REFUND_EXCEEDS_PAID')
  expect(String(out.noRef)).toContain('REFUND_REF_REQUIRED'); expect((out.final as any).order).toBe('REFUNDED')
  expect(String(out.windowClosed)).toContain('REFUND_WINDOW_CLOSED'); expect(String(out.windowOverride)).toMatch(/^20/)
})

test('ADM-20/21/22/23/25/26 coupons, shares, payouts, ledger, ad spend, settings', async () => {
  const adm = await login(P.ADM); const F = fx(); const out: Record<string, unknown> = {}
  out.pausePlat = code(await call('PATCH', `/admin/coupons/${F.coupons.PLAT10}`, adm.token, { isActive: false }))
  const s = await newStudent()
  out.pausedCheck = (await call('POST', '/coupons/check', s.token, { courseId: F.C_PAID.id, code: 'PLAT10' })).body?.code
  out.resumePlat = code(await call('PATCH', `/admin/coupons/${F.coupons.PLAT10}`, adm.token, { isActive: true }))
  const nus = (await login(P.CA1)).user.id; const raf = (await login(P.T1)).user.id
  const share = (teacherId: string, pct: number, from?: Date) => call('POST', '/admin/revenue-shares', adm.token, { courseId: F.C_OTHER.id, teacherId, sharePercent: pct, ...(from ? { effectiveFrom: from } : {}) })
  out.share60 = code(await share(nus, 60))
  out.over100 = code(await share(raf, 50))
  out.notTeacher = code(await share((await login(P.S1)).user.id, 10))
  out.newRate = code(await share(nus, 70))
  out.shares = (await call('GET', `/admin/revenue-shares?courseId=${F.C_OTHER.id}`, adm.token)).body
  // sale after share → earning on post-coupon price
  const b = await newStudent()
  const o = (await call('POST', '/orders', b.token, { courseId: F.C_OTHER.id, expectedPrice: 1200, couponCode: 'PLAT10' }, idem())).body
  const p = (await call('POST', `/orders/${o.id}/pay`, b.token, {}, idem())).body
  await fetch(`${API}/payments/sslcommerz/ipn`, { method: 'POST', body: new URLSearchParams({ tran_id: p.tranId, val_id: 'stub.' + Buffer.from(JSON.stringify({ tranId: p.tranId, amount: o.totalAmount })).toString('base64url'), amount: o.totalAmount, currency: 'BDT', status: 'VALID' }) })
  out.earning = sql(`select concat(amount,'/',entry_type,'/',coalesce(share_percent,''),'/',base_amount) from teacher_earnings where order_id='${o.id}'`)
  const bal = (await call('GET', '/admin/payouts', adm.token)).body
  out.balances = JSON.stringify(bal).slice(0, 400)
  out.payoutOver = code(await call('POST', '/admin/payouts', adm.token, { teacherId: nus, amount: 999999, method: 'BKASH', reference: 'QA' }, idem()))
  const po = await call('POST', '/admin/payouts', adm.token, { teacherId: nus, amount: 10, method: 'BKASH', reference: 'QA-PAY' }, idem())
  out.payout = code(po)
  out.cancelPayout = po.body?.id ? code(await call('POST', `/admin/payouts/${po.body.id}/cancel`, adm.token, { reason: 'QA cancel' })) : null
  out.adjustment = code(await call('POST', '/admin/earnings/adjustments', adm.token, { teacherId: nus, courseId: F.C_OTHER.id, amount: 5, note: 'QA adj' }))
  out.ledger = (await call('GET', '/admin/ledger', adm.token)).body?.reconciliation ?? (await call('GET', '/admin/ledger', adm.token)).body
  // ad spend
  const ad = await call('POST', '/admin/ad-spend', adm.token, { spendDate: new Date().toISOString().slice(0, 10), channel: 'GOOGLE_ADS', campaign: 'qa', amount: 500, note: 'QA' })
  out.adCreate = code(ad)
  out.adPatch = ad.body?.id ? code(await call('PATCH', `/admin/ad-spend/${ad.body.id}`, adm.token, { amount: 600 })) : null
  out.adList = (await call('GET', '/admin/ad-spend', adm.token)).body?.total ?? null
  out.adDelete = ad.body?.id ? code(await call('DELETE', `/admin/ad-spend/${ad.body.id}`, adm.token)) : null
  // settings validation
  out.settingNoReason = code(await call('PATCH', '/admin/settings/order_ttl_minutes', adm.token, { value: 60 }))
  out.settingNegative = code(await call('PATCH', '/admin/settings/order_ttl_minutes', adm.token, { value: -5, reason: 'QA' }))
  out.settingMinOverMax = code(await call('PATCH', '/admin/settings/gateway_min_amount', adm.token, { value: 600000, reason: 'QA' }))
  out.settingAudited = sql("select count(*) from audit_logs where table_name='platform_settings'")
  save('adm20-26', out)
  expect(out.pausedCheck).toBe('COUPON_INACTIVE'); expect(String(out.over100)).toContain('REVENUE_SHARE_OVER_100'); expect(String(out.notTeacher)).toContain('REVENUE_SHARE_NOT_A_TEACHER')
  expect(String(out.payoutOver)).toContain('PAYOUT_EXCEEDS_BALANCE'); expect(String(out.settingNegative)).toMatch(/^422/)
})

test('ADM-01/27/28/30/31/32 admin pages', async ({ browser }) => {
  const adm = await login(P.ADM); const out: Record<string, unknown> = {}
  const ctx = await browser.newContext(); await signIn(ctx, P.ADM); const page = await ctx.newPage()
  for (const p of ['/en/admin', '/en/admin/audit', '/en/admin/jobs', '/en/admin/monitoring', '/en/admin/account', '/en/admin/users?role=TEACHER']) { await page.goto(p); await settle(page); out[p] = (await main(page)).slice(0, 500) }
  await page.goto('/en/admin?from=2030-01-01&to=2030-01-31'); await settle(page); out.futureRange = (await main(page)).slice(0, 300)
  out.audit = (await call('GET', '/admin/audit?table=platform_settings', adm.token)).body?.items?.slice(0, 2)
  out.dbDirect = sql("select count(*) from audit_logs where actor_type='DB_DIRECT'")
  const jobs = (await call('GET', '/admin/jobs', adm.token)).body
  const dl = jobs.deadLetter?.[0]
  out.retry = dl ? code(await call('POST', `/admin/jobs/${dl.queue}/${encodeURIComponent(dl.id)}/retry`, adm.token, {})) : 'no failed job'
  out.lastBackup = jobs.lastBackup
  // reviews moderation
  const rev = (await call('GET', `/admin/reviews?courseId=${C.english.id}`, adm.token)).body
  const r0 = (rev.items ?? rev)[0]
  const before = (await call('GET', `/courses/${C.english.slug}`)).body.rating
  out.hide = code(await call('POST', `/admin/reviews/${r0.id}/hide`, adm.token, { reason: 'QA ADM-30' }))
  const afterHide = (await call('GET', `/courses/${C.english.slug}`)).body.rating
  const listHidden = JSON.stringify((await call('GET', `/reviews?courseId=${C.english.id}`)).body).includes(r0.id)
  out.show = code(await call('POST', `/admin/reviews/${r0.id}/show`, adm.token, {}))
  out.reviews = { before, afterHide, listHidden }
  await call('POST', '/contact', undefined, { name: 'QA Contact', email: 'qa.contact@email.com', message: 'QA message', locale: 'en' })
  const cm = (await call('GET', '/admin/contact-messages', adm.token)).body
  const c0 = (cm.items ?? cm)[0]
  out.contactHandle = c0 ? code(await call('POST', `/admin/contact-messages/${c0.id}/handle`, adm.token, {})) : null
  // global search
  await page.goto('/en/admin'); await settle(page)
  const search = page.getByRole('searchbox').or(page.getByPlaceholder(/search/i)).first()
  if (await search.count()) { await search.fill('ayesha'); await page.keyboard.press('Enter'); await page.waitForTimeout(1500); out.globalSearch = (await main(page)).slice(0, 300) } else out.globalSearch = 'no search box'
  save('adm-pages', out)
  expect(out.hide).toBe(200); expect((out.reviews as any).listHidden).toBe(false)
})
