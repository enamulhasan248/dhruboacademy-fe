import fs from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { API, C, EVID, P, call, flushRateLimits, fx, login, mailBody, settle, signIn, sql, uid, waitMail, type Session } from './lib'

const OUT = `${EVID}/lrn`
const save = (name: string, data: unknown) => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data, null, 1)) }
test.beforeEach(async () => { await flushRateLimits() })
const NEWPW = 'qa-pass-2026!x'
const main = (page: Page) => page.locator('#main').last().innerText()
const doc = (text: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
async function newStudent(): Promise<Session & { email: string }> {
  await flushRateLimits()
  const email = `qa.lrn.${uid()}@email.com`
  await call('POST', '/auth/register', undefined, { email, password: NEWPW, fullName: 'QA Learner', preferredLocale: 'en' })
  const m = await waitMail(email, 1)
  await call('POST', '/auth/verify-email', undefined, { token: decodeURIComponent(/token=([^&\s"]+)/.exec((await mailBody(m[0].ID)).Text)![1]) })
  return { ...(await login(email, NEWPW)), email }
}
/** Enrolled in C-PAID through the 100 % coupon (no gateway). */
async function paidLearner() {
  const F = fx(); const s = await newStudent()
  const o = await call('POST', '/orders', s.token, { courseId: F.C_PAID.id, expectedPrice: 1000, couponCode: 'FREE100' }, { 'idempotency-key': `qa-${uid()}` })
  if (o.body?.status !== 'PAID') throw new Error('enroll failed ' + JSON.stringify(o.body))
  return s
}
const flatten = (tree: any[]) => { const out: any[] = []; const w = (a: any[]) => a.forEach((x) => { out.push(x); w(x.children ?? []) }); w(tree); return out }

test('LRN-01/02 My learning + course home', async ({ browser }) => {
  const F = fx(); const s = await paidLearner()
  const ctx = await browser.newContext(); await signIn(ctx, s.email, NEWPW); const page = await ctx.newPage()
  await page.goto('/en/account'); await settle(page); const ml = await main(page)
  await page.goto(`/en/learn/${F.C_PAID.slug}`); await settle(page); const home = await main(page)
  const resume = await page.getByRole('link', { name: /Resume|Start the course/ }).first().getAttribute('href')
  const prog = (await call('GET', `/me/courses/${F.C_PAID.id}/progress`, s.token)).body
  const fresh = await newStudent(); const ctx2 = await browser.newContext(); await signIn(ctx2, fresh.email, NEWPW); const p2 = await ctx2.newPage()
  await p2.goto('/en/account'); await settle(p2); const empty = await main(p2)
  save('lrn01-02', { myLearning: ml.slice(0, 400), courseHome: home.slice(0, 500), resumeHref: resume, apiPercent: prog.percent, lastNodeId: prog.lastNodeId, empty: empty.slice(0, 300) })
  expect(ml).toContain('QA Paid Course'); expect(resume).toMatch(/\/learn\//); expect(empty).toMatch(/Browse|catalog|courses/i)
})

test('LRN-03..09 player per kind, signed URL policy, access log', async ({ browser }) => {
  const F = fx(); const s = await paidLearner(); const K = F.C_PAID.kinds; const out: Record<string, unknown> = {}
  const ctx = await browser.newContext(); await signIn(ctx, s.email, NEWPW); const page = await ctx.newPage()
  for (const [k, node] of [['TEXT', F.C_PAID.lessonId], ['PDF', K.PDF.nodeId], ['IMAGE', K.IMAGE.nodeId], ['VIDEO', K.VIDEO.nodeId], ['FILE', K.FILE.nodeId]] as const) {
    await page.goto(`/en/learn/${F.C_PAID.slug}/${node}`); await settle(page); await page.waitForTimeout(1500)
    out[k] = { text: (await main(page)).slice(0, 250), video: await page.locator('video').count(), img: await page.locator('main img').count(), pdfLink: await page.getByRole('link', { name: /Open the PDF/ }).count(), iframe: await page.locator('iframe, object, embed').count(), downloads: await page.getByRole('link', { name: /Download|QA notes/ }).count() }
  }
  const before = Number(sql(`select count(*) from media_access_logs where user_id='${s.user.id}'`))
  const u1 = await call('GET', `/media/${K.PDF.assetId}/url?nodeId=${K.PDF.nodeId}`, s.token)
  const u2 = await call('GET', `/media/${K.PDF.assetId}/url?nodeId=${K.PDF.nodeId}`, s.token)
  const wrongNode = await call('GET', `/media/${K.PDF.assetId}/url?nodeId=${K.IMAGE.nodeId}`, s.token)
  // draft-only media: upload an image and attach it only to a draft
  const ca = await login(P.CA1)
  const draftAsset = sql(`select id from media_assets where course_id='${F.C_PAID.id}' and kind='IMAGE' order by created_at desc limit 1`)
  const after = Number(sql(`select count(*) from media_access_logs where user_id='${s.user.id}'`))
  out.urlPolicy = { status: u1.status, cacheControl: u1.headers.get('cache-control'), expiresInS: Math.round((Date.parse(u1.body.expiresAt) - Date.now()) / 1000), fresh: u1.body.url !== u2.body.url, wrongNode: wrongNode.status, logsAdded: after - before, draftAssetChecked: draftAsset ? 'n/a' : null }
  // LRN-13 highest wins, LRN-15 quiz node
  const hi = await call('PUT', `/me/progress/${K.VIDEO.nodeId}`, s.token, { positionSeconds: 40 })
  const lo = await call('PUT', `/me/progress/${K.VIDEO.nodeId}`, s.token, { positionSeconds: 10 })
  out.highestWins = { hi: hi.body?.positionSeconds, afterLower: lo.body?.positionSeconds }
  out.quizProgress = (await call('PUT', `/me/progress/${F.Q_OPEN.nodeId}`, s.token, { timeSpentSeconds: 5 })).body?.code
  void ca
  save('lrn03-09-13-15', out)
  expect((out.urlPolicy as any).cacheControl).toContain('no-store'); expect((out.urlPolicy as any).wrongNode).toBe(404); expect((out.urlPolicy as any).logsAdded).toBeGreaterThanOrEqual(2)
  expect(out.highestWins).toEqual({ hi: 40, afterLower: 40 }); expect(out.quizProgress).toBe('PROGRESS_NODE_NOT_LESSON')
})

test('LRN-12/14/16/17 mark complete, heartbeat, prev/next, outline', async ({ browser }) => {
  const F = fx(); const s = await paidLearner(); const out: Record<string, unknown> = {}
  const ctx = await browser.newContext(); await signIn(ctx, s.email, NEWPW); const page = await ctx.newPage()
  const puts: string[] = []
  page.on('request', (r) => { if (r.method() === 'PUT' && r.url().includes('/me/progress/')) puts.push(new Date().toISOString().slice(11, 19)) })
  await page.goto(`/en/learn/${F.C_PAID.slug}/${F.C_PAID.lessonId}`); await settle(page)
  await page.waitForTimeout(33_000)
  out.heartbeats33s = puts.length
  await page.getByRole('button', { name: /Mark as complete/ }).click(); await page.waitForTimeout(1500)
  const p1 = (await call('GET', `/me/courses/${F.C_PAID.id}/progress`, s.token)).body
  out.afterComplete = { percent: p1.percent, status: flatten(p1.tree).find((n: any) => n.id === F.C_PAID.lessonId)?.status, ui: (await main(page)).match(/\d+% complete|Completed/g) }
  const unmark = page.getByRole('button', { name: /Completed|Mark as not complete|Undo/ }).first()
  if (await unmark.count()) { await unmark.click(); await page.waitForTimeout(1500); out.afterUnmark = (await call('GET', `/me/courses/${F.C_PAID.id}/progress`, s.token)).body.percent }
  // prev/next follows tree order
  const outline = flatten((await call('GET', `/courses/${F.C_PAID.slug}/outline`)).body).filter((n: any) => ['LESSON', 'QUIZ'].includes(n.nodeType)).map((n: any) => n.id)
  const order: string[] = []
  let cur = outline[0]
  for (let i = 0; i < outline.length + 1 && cur; i++) { order.push(cur); cur = (await call('GET', `/nodes/${cur}`, s.token)).body?.nextId }
  out.prevNext = { outline, followed: order, firstPrev: (await call('GET', `/nodes/${outline[0]}`, s.token)).body?.prevId ?? null }
  await page.goto(`/en/learn/${F.C_PAID.slug}/${outline[1]}`); await settle(page)
  out.currentHighlighted = await page.locator('[aria-current="page"], [aria-current="true"]').count()
  const ctxM = await browser.newContext({ viewport: { width: 390, height: 844 } }); await signIn(ctxM, s.email, NEWPW); const pm = await ctxM.newPage()
  await pm.goto(`/en/learn/${F.C_PAID.slug}/${outline[1]}`); await settle(pm)
  out.phoneOutlineButton = await pm.getByRole('button', { name: /Outline/ }).count()
  save('lrn12-17', out)
  expect(out.heartbeats33s as number).toBeGreaterThanOrEqual(2)
  expect((out.afterComplete as any).status).toBe('COMPLETED')
  expect((out.prevNext as any).followed).toEqual(outline); expect((out.prevNext as any).firstPrev).toBeNull()
})

test('LRN-18/23 100 % → certificate; new lesson after 100 % (UD-08)', async ({ browser }) => {
  const F = fx(); const s = await newStudent(); const out: Record<string, unknown> = {}
  await call('POST', '/orders', s.token, { courseId: F.C_FREE.id, expectedPrice: 0 }, { 'idempotency-key': `qa-${uid()}` })
  out.certBefore = (await call('GET', `/me/courses/${F.C_FREE.id}/certificate`, s.token)).status
  const lessons = flatten((await call('GET', `/courses/${F.C_FREE.slug}/outline`)).body).filter((n: any) => n.nodeType === 'LESSON')
  for (const l of lessons) await call('PUT', `/me/progress/${l.id}`, s.token, { completed: true })
  const cert = await call('GET', `/me/courses/${F.C_FREE.id}/certificate`, s.token)
  out.cert = { status: cert.status, body: cert.body }
  const ctx = await browser.newContext(); await signIn(ctx, s.email, NEWPW); const page = await ctx.newPage()
  await page.goto(`/en/learn/${F.C_FREE.slug}`); await settle(page); out.homePanel = (await main(page)).match(/You finished this course|Download certificate/g)
  await page.goto(`/en/learn/${F.C_FREE.slug}/certificate`); await settle(page); out.certPage = (await main(page)).slice(0, 400)
  // UD-08: publish a new lesson in C_FREE
  const ca = await login(P.CA1)
  const n = await call('POST', '/nodes', ca.token, { courseId: F.C_FREE.id, parentId: F.C_FREE.chapterId, nodeType: 'LESSON', title: 'Late lesson', sortKey: `z${uid().slice(0, 4)}` })
  await call('POST', `/nodes/${n.body.id}/draft`, ca.token, { title: 'Late lesson', contentKind: 'TEXT', body: doc('Added after completion.') })
  out.publishLate = (await call('POST', `/nodes/${n.body.id}/publish`, ca.token, {})).status
  const prog = (await call('GET', `/me/courses/${F.C_FREE.id}/progress`, s.token)).body
  const cert2 = await call('GET', `/me/courses/${F.C_FREE.id}/certificate`, s.token)
  out.afterLate = { percent: prog.percent, cert: cert2.status, sameDate: cert2.body?.completedAt === cert.body?.completedAt, enrollmentCompletedAt: sql(`select coalesce(completed_at,'NULL') from enrollments where user_id='${s.user.id}' and course_id='${F.C_FREE.id}'`) }
  save('lrn18-23', out)
  expect(out.certBefore).toBe(404); expect(cert.status).toBe(200)
  expect((out.afterLate as any).percent).toBeLessThan(100); expect((out.afterLate as any).cert).toBe(200); expect((out.afterLate as any).enrollmentCompletedAt).not.toBe('NULL')
})

test('LRN-19 lesson unpublished while open → removed state', async ({ browser }) => {
  const F = fx(); const s = await paidLearner(); const ca = await login(P.CA1)
  const n = await call('POST', '/nodes', ca.token, { courseId: F.C_PAID.id, parentId: F.C_PAID.chapterId, nodeType: 'LESSON', title: 'Temp lesson', sortKey: `y${uid().slice(0, 4)}` })
  await call('POST', `/nodes/${n.body.id}/draft`, ca.token, { title: 'Temp lesson', contentKind: 'TEXT', body: doc('Temp body.') })
  await call('POST', `/nodes/${n.body.id}/publish`, ca.token, {})
  const ctx = await browser.newContext(); await signIn(ctx, s.email, NEWPW); const page = await ctx.newPage()
  await page.goto(`/en/learn/${F.C_PAID.slug}/${n.body.id}`); await settle(page)
  const before = (await main(page)).slice(0, 100)
  const un = await call('POST', `/nodes/${n.body.id}/unpublish`, ca.token, {})
  await page.getByRole('button', { name: /Mark as complete/ }).click().catch(() => {}); await page.waitForTimeout(2000)
  const afterAction = (await main(page)).slice(0, 300)
  await page.reload(); await settle(page)
  const afterReload = (await main(page)).slice(0, 300)
  save('lrn19', { before, unpublish: un.status, afterAction, afterReload })
  expect(afterAction + afterReload).toMatch(/removed by the teacher/)
})

test('LRN-20/22 refund with revoke; admin grant + revoke', async ({ browser }) => {
  const F = fx(); const adm = await login(P.ADM); const out: Record<string, unknown> = {}
  // buy C_OTHER through the stub, then refund with revokeAccess
  const s = await newStudent()
  const o = (await call('POST', '/orders', s.token, { courseId: F.C_OTHER.id, expectedPrice: 1200 }, { 'idempotency-key': `qa-${uid()}` })).body
  const p = (await call('POST', `/orders/${o.id}/pay`, s.token, {}, { 'idempotency-key': `qa-${uid()}` })).body
  await fetch(`${API}/payments/sslcommerz/ipn`, { method: 'POST', body: new URLSearchParams({ tran_id: p.tranId, val_id: 'stub.' + Buffer.from(JSON.stringify({ tranId: p.tranId, amount: '1200.00' })).toString('base64url'), amount: '1200.00', currency: 'BDT', status: 'VALID' }) })
  const rf = await call('POST', '/admin/refunds', adm.token, { orderId: o.id, amount: 1200, reason: 'QA LRN-20', method: 'MANUAL', revokeAccess: true, externalReference: 'QA-LRN20' }, { 'idempotency-key': `qa-${uid()}` })
  if (rf.body?.id) out.complete = (await call('POST', `/admin/refunds/${rf.body.id}/complete`, adm.token, { externalReference: 'QA-LRN20' }, { 'idempotency-key': `qa-${uid()}` })).status
  out.refund = [rf.status, rf.body?.status ?? rf.body?.code]
  out.apiNode = (await call('GET', `/nodes/${F.C_OTHER.lessonId}`, s.token)).body?.code
  const ctx = await browser.newContext(); await signIn(ctx, s.email, NEWPW); const page = await ctx.newPage()
  await page.goto('/en/account'); await settle(page); out.myLearning = (await main(page)).slice(0, 400)
  await page.goto(`/en/learn/${F.C_OTHER.slug}/${F.C_OTHER.lessonId}`); await settle(page); out.player = (await main(page)).slice(0, 200)
  // grant
  const g = await newStudent()
  const gr = await call('POST', '/admin/enrollments', adm.token, { userId: g.user.id, courseId: F.C_BN.id, reason: 'QA LRN-22' })
  out.grant = [gr.status, sql(`select concat(status,'/',source) from enrollments where user_id='${g.user.id}' and course_id='${F.C_BN.id}'`)]
  out.grantNode = (await call('GET', `/nodes/${F.C_BN.lessonId}`, g.token)).status
  const rv = await call('POST', `/admin/enrollments/${gr.body?.id}/revoke`, adm.token, { reason: 'QA LRN-22 revoke' })
  out.revoke = [rv.status, (await call('GET', `/nodes/${F.C_BN.lessonId}`, g.token)).body?.code]
  save('lrn20-22', out)
  expect(out.apiNode).toBe('NOT_ENROLLED'); expect(String(out.myLearning) + String(out.player)).toMatch(/access to this course has ended/)
  expect((out.grant as any)[1]).toBe('ACTIVE/MANUAL_GRANT'); expect(out.grantNode).toBe(200); expect((out.revoke as any)[1]).toBe('NOT_ENROLLED')
})

test('LRN-21 course unpublished after enrolment: frozen snapshot (UD-07)', async ({ browser }) => {
  const F = fx(); const ca = await login(P.CA1); const s = await login(P.S2); const out: Record<string, unknown> = {}
  const before = flatten((await call('GET', `/me/courses/${F.C_UNPUB.id}/progress`, s.token)).body.tree).map((n: any) => n.id)
  const n = await call('POST', '/nodes', ca.token, { courseId: F.C_UNPUB.id, parentId: F.C_UNPUB.chapterId, nodeType: 'LESSON', title: 'Published after unpublish', sortKey: `x${uid().slice(0, 4)}` })
  await call('POST', `/nodes/${n.body.id}/draft`, ca.token, { title: 'Published after unpublish', contentKind: 'TEXT', body: doc('NEW content after unpublish.') })
  out.publishNew = (await call('POST', `/nodes/${n.body.id}/publish`, ca.token, {})).status
  // also republish lesson 1 with changed text
  const rev = (await call('GET', `/nodes/${F.C_UNPUB.lessonId}/revisions`, ca.token)).body
  await call('POST', `/nodes/${F.C_UNPUB.lessonId}/draft`, ca.token, { lockVersion: rev?.draft?.lockVersion, title: 'Lesson 1 — CHANGED after unpublish', contentKind: 'TEXT', body: doc('CHANGED body after unpublish.') })
  out.republish = (await call('POST', `/nodes/${F.C_UNPUB.lessonId}/publish`, ca.token, {})).status
  const after = flatten((await call('GET', `/me/courses/${F.C_UNPUB.id}/progress`, s.token)).body.tree).map((n: any) => n.id)
  const newNode = await call('GET', `/nodes/${n.body.id}`, s.token)
  const l1 = await call('GET', `/nodes/${F.C_UNPUB.lessonId}`, s.token)
  out.result = { treeBefore: before.length, treeAfter: after.length, newVisible: after.includes(n.body.id), newNodeApi: newNode.status, lesson1Title: l1.body?.revision?.title }
  const ctx = await browser.newContext(); await signIn(ctx, P.S2); const page = await ctx.newPage()
  await page.goto(`/en/learn/${F.C_UNPUB.slug}/${F.C_UNPUB.lessonId}`); await settle(page); out.ui = (await main(page)).slice(0, 300)
  save('lrn21', out)
  expect((out.result as any).newVisible).toBe(false); expect((out.result as any).newNodeApi).not.toBe(200)
  expect((out.result as any).lesson1Title).not.toMatch(/CHANGED/)
})

test('LRN-24 direct lesson URL of a non-enrolled course', async ({ browser }) => {
  const F = fx(); const s = await newStudent()
  const ctx = await browser.newContext(); await signIn(ctx, s.email, NEWPW); const page = await ctx.newPage()
  await page.goto(`/en/learn/${C.english.slug}/01a2381c-8b65-77c3-9886-b7bc1c4cf25a`); await settle(page)
  const paid = (await main(page)).slice(0, 250)
  await page.goto(`/en/learn/${F.C_DRAFT.slug}/${F.C_PAID.lessonId}`); await settle(page)
  const hidden = (await main(page)).slice(0, 200)
  save('lrn24', { paid, hidden, api: (await call('GET', '/nodes/01a2381c-8b65-77c3-9886-b7bc1c4cf25a', s.token)).body?.code })
  expect(paid).toMatch(/locked|Buy|Enroll/i)
})
