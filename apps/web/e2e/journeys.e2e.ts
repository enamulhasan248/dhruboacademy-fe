import fs from 'node:fs'
import { test, expect } from '@playwright/test'
import { API, EVID, P, call, flushRateLimits, fx, login, mailBody, mails, settle, signIn, sql, uid, waitMail, type Session } from './lib'

const OUT = `${EVID}/e2e`
const save = (name: string, data: unknown) => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data, null, 1)) }
test.beforeEach(async () => { await flushRateLimits() })
const code = (r: { status: number; body: any }) => r.status < 300 ? r.status : `${r.status} ${r.body?.code ?? ''}`
const idem = () => ({ 'idempotency-key': `qa-${uid()}` })
const doc = (t: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: t }] }] })
const flat = (tree: any[]) => { const o: any[] = []; const w = (a: any[]) => a.forEach((x) => { o.push(x); w(x.children ?? []) }); w(tree); return o }
const tokenOf = async (email: string, n = 1) => decodeURIComponent(/token=([^&\s"]+)/.exec((await mailBody((await waitMail(email, n))[0].ID)).Text)![1])
const ipn = (tran: string, amount: string) => fetch(`${API}/payments/sslcommerz/ipn`, { method: 'POST', body: new URLSearchParams({ tran_id: tran, val_id: 'stub.' + Buffer.from(JSON.stringify({ tranId: tran, amount })).toString('base64url'), amount, currency: 'BDT', status: 'VALID' }) })
async function student(): Promise<Session & { email: string }> {
  await flushRateLimits(); const email = `qa.j.${uid()}@email.com`
  await call('POST', '/auth/register', undefined, { email, password: 'qa-pass-2026!x', fullName: 'QA Journey', preferredLocale: 'en' })
  await call('POST', '/auth/verify-email', undefined, { token: await tokenOf(email) })
  return { ...(await login(email, 'qa-pass-2026!x')), email }
}

test('J1 visitor → register → coupon checkout (UI) → learn → quiz → certificate', async ({ browser }) => {
  test.setTimeout(6 * 60_000)
  const F = fx(); const out: Record<string, unknown> = {}
  const ctx = await browser.newContext(); const page = await ctx.newPage(); page.setDefaultTimeout(15_000)
  await page.goto(`/en/courses/${F.C_PAID.slug}?utm_source=facebook&utm_campaign=qa-j1`); await settle(page)
  await page.goto(`/en/courses/${F.C_PAID.slug}/preview/${F.C_PAID.kinds.IMAGE.nodeId}`); await settle(page)
  out.preview = (await page.locator('#main').last().innerText()).slice(0, 80)
  const email = `qa.j1.${uid()}@email.com`
  await page.goto(`/en/register?returnTo=${encodeURIComponent(`/checkout/${F.C_PAID.slug}`)}`); await settle(page)
  await page.getByLabel('Full name').fill('QA J1'); await page.getByLabel('Email').fill(email); await page.locator('input[type=password]').first().fill('qa-pass-2026!x'); await page.getByRole('checkbox').first().check()
  await page.locator('main form button[type=submit]').click(); await page.waitForURL(/verify/)
  await call('POST', '/auth/verify-email', undefined, { token: await tokenOf(email) })
  await page.goto(`/en/checkout/${F.C_PAID.slug}`); await settle(page)
  await page.getByRole('textbox').first().fill('PCT20'); await page.getByRole('button', { name: 'Apply' }).click(); await page.waitForTimeout(1500)
  await page.getByRole('checkbox').first().check(); await page.getByRole('button', { name: 'Pay with SSLCommerz' }).click()
  await page.waitForURL(/stub\/checkout/); out.enrolledBeforePay = sql(`select count(*) from enrollments e join users u on u.id=e.user_id where u.email_normalized='${email}'`)
  await page.getByRole('button', { name: 'Pay' }).click(); await page.waitForURL(/checkout\/result/); await page.waitForTimeout(4000)
  out.result = (await page.locator('#main').last().innerText()).split('\n')[0]
  const s = await login(email, 'qa-pass-2026!x')
  for (const n of flat((await call('GET', `/courses/${F.C_PAID.slug}/outline`)).body).filter((x) => x.nodeType === 'LESSON')) await call('PUT', `/me/progress/${n.id}`, s.token, { completed: true })
  out.percent = (await call('GET', `/me/courses/${F.C_PAID.id}/progress`, s.token)).body.percent
  out.quizStart = code(await call('POST', `/quizzes/${F.Q_OPEN.quizId}/attempts`, s.token, {}))
  out.certificate = code(await call('GET', `/me/courses/${F.C_PAID.id}/certificate`, s.token))
  out.receipt = (await mails(email)).some((m) => /receipt/i.test(m.Subject))
  out.orderTouch = sql(`select coalesce(t.utm_campaign,'NULL') from orders o join users u on u.id=o.user_id left join attribution_touches t on t.id=o.attribution_touch_id where u.email_normalized='${email}'`)
  save('j1', out)
  expect(out.enrolledBeforePay).toBe('0'); expect(out.result).toMatch(/Payment successful/); expect(out.percent).toBe(100); expect(out.certificate).toBe(200)
  expect(out.quizStart).toBe(201)
})

test('J2 admin → teacher first login → course build → CA price/coupon → publish → student buys', async () => {
  const adm = await login(P.ADM); const out: Record<string, unknown> = {}
  const email = `qa.j2t.${uid()}@shikhi.example`
  const t = (await call('POST', '/admin/teachers', adm.token, { email, fullName: 'QA J2 Teacher', preferredLocale: 'en', sendWelcome: true })).body
  const first = await login(email, t.tempPassword)
  const ch = await call('POST', '/auth/change-password', first.token, { currentPassword: t.tempPassword, newPassword: 'qa-teacher-2026!' })
  const tk = ch.body.accessToken
  const c = (await call('POST', '/courses', tk, { title: `QA J2 Course ${uid()}`, language: 'en' })).body
  const cc = (await call('POST', '/nodes', tk, { courseId: c.id, parentId: null, nodeType: 'CHAPTER', title: 'Ch', sortKey: 'a0' })).body
  const l = (await call('POST', '/nodes', tk, { courseId: c.id, parentId: cc.id, nodeType: 'LESSON', title: 'L', sortKey: 'a0' })).body
  await call('POST', `/nodes/${l.id}/draft`, tk, { title: 'L1', contentKind: 'TEXT', body: doc('hello') }); out.publishLesson = code(await call('POST', `/nodes/${l.id}/publish`, tk, {}))
  const q = (await call('POST', '/nodes', tk, { courseId: c.id, parentId: cc.id, nodeType: 'QUIZ', title: 'Q', sortKey: 'b0' })).body
  await call('POST', `/quizzes/${q.quizId}/questions`, tk, { questionType: 'TRUE_FALSE', prompt: doc('ok?'), points: 1, sortKey: 'a0', options: [{ label: 'True', isCorrect: true, sortKey: 'a0' }, { label: 'False', isCorrect: false, sortKey: 'a1' }] })
  out.publishQuiz = code(await call('POST', `/nodes/${q.id}/publish`, tk, {})); await call('POST', `/nodes/${cc.id}/publish`, tk, {})
  const s0 = (await call('GET', `/studio/courses/${c.id}`, tk)).body
  out.price = code(await call('PATCH', `/courses/${c.id}`, tk, { lockVersion: s0.lockVersion, price: 700 }))
  out.coupon = code(await call('POST', `/courses/${c.id}/coupons`, tk, { code: `J2${uid().slice(-5).toUpperCase()}`, discountType: 'PERCENT', discountValue: 10 }))
  out.publish = code(await call('POST', `/courses/${c.id}/publish`, tk, {}))
  out.inCatalog = JSON.stringify((await call('GET', '/courses?pageSize=100')).body).includes(c.id)
  await call('POST', '/admin/revenue-shares', adm.token, { courseId: c.id, teacherId: t.user.id, sharePercent: 60 })
  const st = await student()
  const o = (await call('POST', '/orders', st.token, { courseId: c.id, expectedPrice: 700 }, idem())).body
  const p = (await call('POST', `/orders/${o.id}/pay`, st.token, {}, idem())).body
  await ipn(p.tranId, '700.00')
  out.order = (await call('GET', `/orders/${o.id}`, st.token)).body.status
  out.history = (await call('GET', `/courses/${c.id}/history`, tk)).body?.total
  out.earnings = (await call('GET', '/studio/earnings', tk)).body
  save('j2', out)
  expect(out.order).toBe('PAID'); expect(out.inCatalog).toBe(true); expect(JSON.stringify(out.earnings)).toContain('420')
})

test('J3/J4/J5/J6/J8 refund, restore, free, failure+duplicate, team', async () => {
  const F = fx(); const adm = await login(P.ADM); const ca = await login(P.CA1); const out: Record<string, unknown> = {}
  // J3: buy C_OTHER, progress, refund+revoke, buy again → progress 0 (UD-16)
  const s = await student()
  const buy = async () => { const o = (await call('POST', '/orders', s.token, { courseId: F.C_OTHER.id, expectedPrice: 1200 }, idem())).body; const p = (await call('POST', `/orders/${o.id}/pay`, s.token, {}, idem())).body; await ipn(p.tranId, '1200.00'); return o.id }
  const o1 = await buy(); await call('PUT', `/me/progress/${F.C_OTHER.lessonId}`, s.token, { completed: true })
  const rf = (await call('POST', '/admin/refunds', adm.token, { orderId: o1, amount: 1200, reason: 'QA J3', method: 'MANUAL', revokeAccess: true, externalReference: 'QA-J3' }, idem())).body
  await call('POST', `/admin/refunds/${rf.id}/complete`, adm.token, { externalReference: 'QA-J3' }, idem())
  out.j3 = { order: (await call('GET', `/orders/${o1}`, s.token)).body.status, access: (await call('GET', `/nodes/${F.C_OTHER.lessonId}`, s.token)).body?.code, reversal: sql(`select count(*) from teacher_earnings where order_id='${o1}' and entry_type='REVERSAL'`), recon: JSON.stringify((await call('GET', '/admin/ledger', adm.token)).body?.reconciliation?.map((x: any) => x.ok)) }
  await buy(); (out.j3 as any).progressAfterRebuy = (await call('GET', `/me/courses/${F.C_OTHER.id}/progress`, s.token)).body.percent
  // J4: delete chapter, request restore, admin restores
  const ch = (await call('POST', '/nodes', ca.token, { courseId: F.C_FREE.id, parentId: null, nodeType: 'CHAPTER', title: 'J4 chapter', sortKey: `j${uid().slice(-5)}` })).body
  const l = (await call('POST', '/nodes', ca.token, { courseId: F.C_FREE.id, parentId: ch.id, nodeType: 'LESSON', title: 'J4', sortKey: 'a0' })).body
  await call('POST', `/nodes/${l.id}/draft`, ca.token, { title: 'J4 lesson', contentKind: 'TEXT', body: doc('j4') }); await call('POST', `/nodes/${l.id}/publish`, ca.token, {}); await call('POST', `/nodes/${ch.id}/publish`, ca.token, {})
  const visible = async () => JSON.stringify((await call('GET', `/courses/${F.C_FREE.slug}/outline`)).body).includes(l.id)
  const v0 = await visible(); await call('DELETE', `/nodes/${ch.id}`, ca.token); const v1 = await visible()
  const rq = (await call('POST', `/nodes/${ch.id}/restore-request`, ca.token, { reason: 'J4' })).body
  out.j4 = { before: v0, deleted: v1, restore: code(await call('POST', `/admin/nodes/${ch.id}/restore`, adm.token, { reason: 'J4' })), after: await visible(), request: sql(`select status from node_restore_requests where id='${rq.id}'`) }
  // J5: free course twice
  const s5 = await student()
  out.j5 = { first: (await call('POST', '/orders', s5.token, { courseId: F.C_FREE.id, expectedPrice: 0 }, idem())).body?.status, source: sql(`select source from enrollments where user_id='${s5.user.id}' and course_id='${F.C_FREE.id}'`), second: (await call('POST', '/orders', s5.token, { courseId: F.C_FREE.id, expectedPrice: 0 }, idem())).body?.code }
  // J6: fail → retry → success → duplicate IPN → admin handles
  const s6 = await student()
  const o6 = (await call('POST', '/orders', s6.token, { courseId: F.C_OTHER.id, expectedPrice: 1200 }, idem())).body
  const pf = (await call('POST', `/orders/${o6.id}/pay`, s6.token, {}, idem())).body
  await fetch(`${API}/payments/sslcommerz/fail`, { method: 'POST', body: new URLSearchParams({ tran_id: pf.tranId, val_id: '', amount: '1200.00', currency: 'BDT', status: 'FAILED' }), redirect: 'manual' })
  const ps = (await call('POST', `/orders/${o6.id}/pay`, s6.token, {}, idem())).body; await ipn(ps.tranId, '1200.00')
  await ipn(pf.tranId, '1200.00') // the "failed" attempt later reports success → duplicate
  const dup = sql(`select id from payments where order_id='${o6.id}' and status='DUPLICATE' limit 1`)
  out.j6 = { order: (await call('GET', `/orders/${o6.id}`, s6.token)).body.status, enrollments: sql(`select count(*) from enrollments where user_id='${s6.user.id}' and course_id='${F.C_OTHER.id}'`), duplicate: !!dup, inTab: JSON.stringify((await call('GET', '/admin/payments?tab=duplicates', adm.token)).body).includes(o6.id), refuse: dup ? code(await call('POST', `/admin/payments/${dup}/refuse`, adm.token, { note: 'J6' })) : null }
  // J8: two teachers, stale edit, remove
  const t1 = await login(P.T1)
  out.j8 = { add: code(await call('POST', `/courses/${F.C_FREE.id}/teachers`, ca.token, { userId: t1.user.id })) }
  const sA = (await call('GET', `/studio/courses/${F.C_FREE.id}`, ca.token)).body
  ;(out.j8 as any).editA = code(await call('PATCH', `/courses/${F.C_FREE.id}`, t1.token, { lockVersion: sA.lockVersion, subtitle: 'J8 by rafiq' }))
  ;(out.j8 as any).editBStale = code(await call('PATCH', `/courses/${F.C_FREE.id}`, ca.token, { lockVersion: sA.lockVersion, subtitle: 'J8 by nusrat' }))
  ;(out.j8 as any).remove = code(await call('DELETE', `/courses/${F.C_FREE.id}/teachers/${t1.user.id}`, ca.token))
  ;(out.j8 as any).accessAfter = (await call('GET', `/courses/${F.C_FREE.id}/nodes`, t1.token)).status
  save('j3-8', out)
  expect((out.j3 as any).order).toBe('REFUNDED'); expect((out.j3 as any).progressAfterRebuy).toBe(0)
  expect(out.j4).toMatchObject({ before: true, deleted: false, restore: 200, after: true })
  expect(out.j5).toMatchObject({ first: 'PAID', second: 'ALREADY_ENROLLED' })
  expect((out.j6 as any).enrollments).toBe('1'); expect((out.j8 as any).editBStale).toContain('STALE_WRITE'); expect((out.j8 as any).accessAfter).toBe(404)
})
