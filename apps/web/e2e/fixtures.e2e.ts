import fs from 'node:fs'
import path from 'node:path'
import { test, expect } from '@playwright/test'
import { P, call, flushRateLimits, login, mailBody, sql, upload, waitMail, uid } from './lib'

// Plan §1.2 fixtures, created through the real API (dev DB writes approved 2026-12-04). Run once:
//   npx playwright test fixtures --project=chrome
const OUT = path.join(__dirname, 'results', 'fixtures.json')
const doc = (text: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n')
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

test.setTimeout(10 * 60_000)

test('create §1.2 fixtures', async ({ browser }) => {
  const F: Record<string, any> = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {}
  const save = () => { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(F, null, 1)) }
  const must = (r: { status: number; body: any }, what: string): any => { if (r.status >= 300) throw new Error(`${what}: ${r.status} ${JSON.stringify(r.body)}`); return r.body }
  const tag = uid()
  // The suite buys through the SSLCommerz stub, which is off by default (D-059).
  sql("insert into platform_settings (setting_key, value, updated_at) values ('payment_methods', json_object('sslcommerz', true), now(3)) on duplicate key update value = json_set(value, '$.sslcommerz', true)")
  // Only the Super Admin has Grant access at first; the suites grant as the demo admin.
  sql(`update users set permissions = json_array_append(permissions, '$', 'admin.enrollments.grant') where email_normalized = '${P.ADM}' and not json_contains(permissions, json_quote('admin.enrollments.grant'))`)
  await flushRateLimits()
  const adm = await login(P.ADM)
  const ca = await login(P.CA1)

  // ---- users ----
  const register = async (key: string, email: string, fullName: string, locale = 'en') => {
    await flushRateLimits()
    const r = must(await call('POST', '/auth/register', undefined, { email, password: 'qa-pass-2026!x', fullName, preferredLocale: locale }), `register ${key}`)
    F[key] = { id: r.user.id, email, password: 'qa-pass-2026!x' }; save()
    return r
  }
  const verify = async (key: string) => {
    const m = await waitMail(F[key].email, 1)
    const body = await mailBody(m[0].ID)
    const token = /token=([A-Za-z0-9_\-.%]+)/.exec(body.Text)?.[1]
    must(await call('POST', '/auth/verify-email', undefined, { token: decodeURIComponent(token!) }), `verify ${key}`)
  }
  if (!F.S_NEW) await register('S_NEW', `qa.snew.${tag}@email.com`, 'QA Unverified')
  if (!F.S_FRESH) { await register('S_FRESH', `qa.sfresh.${tag}@email.com`, 'QA Fresh'); await verify('S_FRESH') }
  if (!F.S_SUSP) {
    await register('S_SUSP', `qa.ssusp.${tag}@email.com`, 'QA Suspended'); await verify('S_SUSP')
    must(await call('POST', `/admin/users/${F.S_SUSP.id}/suspend`, adm.token, { reason: 'QA fixture S-SUSP' }), 'suspend')
  }
  if (!F.S_BN) { await register('S_BN', `qa.sbn.${tag}@email.com`, 'আয়েশা রহমান কিউএ', 'bn'); await verify('S_BN') }
  for (const key of ['T_NEW', 'T_EXP']) if (!F[key]) {
    const email = `qa.${key.toLowerCase().replace('_', '')}.${tag}@shikhi.example`
    const r = must(await call('POST', '/admin/teachers', adm.token, { email, fullName: `QA ${key}`, preferredLocale: 'en', sendWelcome: true }), key)
    F[key] = { id: r.user.id, email, tempPassword: r.tempPassword }; save()
  }

  // ---- courses (CA1 = nusrat is the creator → course admin) ----
  const course = async (key: string, o: { title: string; language: 'en' | 'bn'; slug: string; price?: number; lessons?: boolean; publish?: boolean }) => {
    if (F[key]) return F[key]
    const c = must(await call('POST', '/courses', ca.token, { title: o.title, language: o.language, slug: o.slug, subtitle: `${o.title} — QA fixture`, overview: doc(`Overview of ${o.title}.`) }), `course ${key}`)
    F[key] = { id: c.id, slug: c.slug }; save()
    if (o.lessons) {
      const ch = must(await call('POST', '/nodes', ca.token, { courseId: c.id, parentId: null, nodeType: 'CHAPTER', title: 'Chapter 1', sortKey: 'a0' }), 'chapter')
      const l = must(await call('POST', '/nodes', ca.token, { courseId: c.id, parentId: ch.id, nodeType: 'LESSON', title: 'Lesson 1', sortKey: 'a0' }), 'lesson')
      must(await call('POST', `/nodes/${l.id}/draft`, ca.token, { title: 'Lesson 1 — text', contentKind: 'TEXT', body: doc('Lesson one body text.'), estimatedMinutes: 3 }), 'draft')
      must(await call('POST', `/nodes/${l.id}/publish`, ca.token, {}), 'publish lesson')
      must(await call('POST', `/nodes/${ch.id}/publish`, ca.token, {}), 'publish chapter')
      Object.assign(F[key], { chapterId: ch.id, lessonId: l.id }); save()
    }
    if (o.price !== undefined) {
      const s = must(await call('GET', `/studio/courses/${c.id}`, ca.token), 'studio course')
      must(await call('PATCH', `/courses/${c.id}`, ca.token, { lockVersion: s.lockVersion, price: o.price }), `price ${key}`)
    }
    if (o.publish) must(await call('POST', `/courses/${c.id}/publish`, ca.token, {}), `publish ${key}`)
    return F[key]
  }
  await course('C_FREE', { title: `QA Free Course ${tag}`, language: 'en', slug: `qa-free-${tag}`, price: 0, lessons: true, publish: true })
  await course('C_PAID', { title: `QA Paid Course ${tag}`, language: 'en', slug: `qa-paid-${tag}`, price: 1000, lessons: true, publish: true })
  await course('C_DRAFT', { title: `QA Draft Course ${tag}`, language: 'en', slug: `qa-draft-${tag}` })
  await course('C_UNPUB', { title: `QA Unpublished Course ${tag}`, language: 'en', slug: `qa-unpub-${tag}`, price: 500, lessons: true, publish: true })
  await course('C_BN', { title: `কিউএ বাংলা কোর্স ${tag}`, language: 'bn', slug: `qa-bangla-${tag}`, price: 800, lessons: true, publish: true })
  await course('C_OTHER', { title: `QA Other Course ${tag}`, language: 'en', slug: `qa-other-${tag}`, price: 1200, lessons: true, publish: true })
  if (!F.C_UNPUB.enrolled) {
    must(await call('POST', '/admin/enrollments', adm.token, { userId: (await login(P.S2)).user.id, courseId: F.C_UNPUB.id, reason: 'QA fixture C-UNPUB' }), 'grant C_UNPUB')
    must(await call('POST', `/courses/${F.C_UNPUB.id}/unpublish`, ca.token, { reason: 'QA fixture' }), 'unpublish C_UNPUB')
    F.C_UNPUB.enrolled = P.S2; save()
  }

  // ---- lessons of each kind in C-PAID ----
  if (!F.C_PAID.kinds || Object.values<any>(F.C_PAID.kinds).some((k) => k.publish !== 200)) {
    const cid = F.C_PAID.id
    const ch = F.C_PAID.chapterId
    const vctx = await browser.newContext({ recordVideo: { dir: path.join(__dirname, '.out', 'video'), size: { width: 160, height: 120 } } })
    const vp = await vctx.newPage(); await vp.setContent('<h1 style="color:red">QA video</h1>'); await vp.waitForTimeout(1500)
    const vpath = await vp.video()!.path(); await vctx.close()
    const files = {
      PDF: ['qa.pdf', 'application/pdf', PDF], IMAGE: ['qa.png', 'image/png', PNG], VIDEO: ['qa.webm', 'video/webm', fs.readFileSync(vpath)], FILE: ['qa.txt', 'text/plain', Buffer.from('QA attachment text file\n')],
    } as const
    const kinds: Record<string, any> = F.C_PAID.kinds ?? {}
    let i = 1
    for (const [kind, [fn, mime, bytes]] of Object.entries(files)) {
      if (kinds[kind]?.publish === 200) { i++; continue }
      if (kinds[kind]?.nodeId) { const pub = await call('POST', `/nodes/${kinds[kind].nodeId}/publish`, ca.token, {}); kinds[kind].publish = pub.status; kinds[kind].err = pub.status >= 300 ? pub.body : undefined; i++; continue }
      const up = await upload(ca.token, cid, kind, fn, mime, bytes as Buffer)
      if (!up.assetId || (up.done?.status ?? 500) >= 300) { kinds[kind] = { error: JSON.stringify(up.create?.body ?? up.done?.body) }; continue }
      const l = must(await call('POST', '/nodes', ca.token, { courseId: cid, parentId: ch, nodeType: 'LESSON', title: `${kind} lesson`, sortKey: `b${i++}` }), `${kind} node`)
      const draft = kind === 'FILE'
        ? { title: 'Text lesson with FILE attachment', contentKind: 'TEXT', body: doc('See the attached file.'), attachments: [{ mediaAssetId: up.assetId, label: 'QA notes' }] }
        : { title: `${kind} lesson`, contentKind: kind, mediaAssetId: up.assetId, body: doc(`${kind} caption`) }
      const d = await call('POST', `/nodes/${l.id}/draft`, ca.token, draft)
      const pub = await call('POST', `/nodes/${l.id}/publish`, ca.token, {})
      kinds[kind] = { nodeId: l.id, assetId: up.assetId, draft: d.status, publish: pub.status, err: pub.status >= 300 ? pub.body : undefined }
    }
    F.C_PAID.kinds = kinds; save()
  }

  // ---- quizzes in C-PAID ----
  const quiz = async (key: string, sortKey: string, settings: Record<string, unknown>, qs: { type: string; options: [string, boolean][] }[]) => {
    if (F[key]) return
    const n = must(await call('POST', '/nodes', ca.token, { courseId: F.C_PAID.id, parentId: F.C_PAID.chapterId, nodeType: 'QUIZ', title: key, sortKey }), `${key} node`)
    const node = must(await call('GET', `/courses/${F.C_PAID.id}/nodes`, ca.token), 'tree')
    const flat: any[] = []; const walk = (a: any[]) => a.forEach((x) => { flat.push(x); walk(x.children ?? []) }); walk(Array.isArray(node) ? node : node.items ?? [])
    const quizId = n.quizId ?? flat.find((x) => x.id === n.id)?.quizId
    const s = must(await call('GET', `/studio/quizzes/${quizId}`, ca.token), 'quiz settings')
    must(await call('PATCH', `/quizzes/${quizId}`, ca.token, { lockVersion: s.lockVersion, ...settings }), 'quiz patch')
    let k = 0
    for (const q of qs) must(await call('POST', `/quizzes/${quizId}/questions`, ca.token, { questionType: q.type, prompt: doc(`${q.type} question`), points: 1, sortKey: `a${k++}`, options: q.options.map(([label, isCorrect], j) => ({ label, isCorrect, sortKey: `a${j}` })) }), 'question')
    const pub = await call('POST', `/nodes/${n.id}/publish`, ca.token, {})
    F[key] = { nodeId: n.id, quizId, publish: pub.status, err: pub.status >= 300 ? pub.body : undefined }; save()
  }
  await quiz('Q_LIM', 'c1', { maxAttempts: 2, passPercent: 60, showCorrectAnswers: true }, [
    { type: 'SINGLE_CHOICE', options: [['Right', true], ['Wrong', false], ['Also wrong', false]] },
    { type: 'MULTIPLE_CHOICE', options: [['A (correct)', true], ['B (correct)', true], ['C', false]] },
    { type: 'TRUE_FALSE', options: [['True', true], ['False', false]] },
  ])
  await quiz('Q_OPEN', 'c2', { maxAttempts: null, passPercent: 0 }, [{ type: 'SINGLE_CHOICE', options: [['Yes', true], ['No', false]] }])

  // ---- coupons ----
  if (!F.coupons) {
    const day = 86400_000
    const defs: [string, Record<string, unknown>][] = [
      ['PCT20', { discountType: 'PERCENT', discountValue: 20 }],
      ['FIX995', { discountType: 'FIXED', discountValue: 995 }],
      ['ONEUSE', { discountType: 'FIXED', discountValue: 100, maxRedemptions: 1 }],
      ['EXPIRED', { discountType: 'PERCENT', discountValue: 10, startsAt: new Date(Date.now() - 3 * day), endsAt: new Date(Date.now() - day) }],
      ['FUTURE', { discountType: 'PERCENT', discountValue: 10, startsAt: new Date(Date.now() + 3 * day) }],
      ['PAUSED', { discountType: 'PERCENT', discountValue: 10 }],
      ['MIN2000', { discountType: 'PERCENT', discountValue: 10, minOrderAmount: 2000 }],
      ['FREE100', { discountType: 'PERCENT', discountValue: 100 }],
    ]
    F.coupons = {}
    for (const [code, d] of defs) {
      const r = await call('POST', `/courses/${F.C_PAID.id}/coupons`, ca.token, { code, ...d, description: 'QA fixture' })
      F.coupons[code] = r.status < 300 ? r.body.id : { error: r.status, body: r.body }
    }
    if (typeof F.coupons.PAUSED === 'string') F.coupons.PAUSED_patch = (await call('PATCH', `/coupons/${F.coupons.PAUSED}`, ca.token, { isActive: false })).status
    const other = await call('POST', `/courses/${F.C_OTHER.id}/coupons`, ca.token, { code: 'OTHERCOURSE', discountType: 'PERCENT', discountValue: 10 })
    F.coupons.OTHERCOURSE = other.status < 300 ? other.body.id : { error: other.status, body: other.body }
    const plat = await call('POST', '/admin/coupons', adm.token, { code: 'PLAT10', discountType: 'PERCENT', discountValue: 10, courseId: null })
    F.coupons.PLAT10 = plat.status < 300 ? plat.body.id : { error: plat.status, body: plat.body }
    save()
  }
  F.createdAt = F.createdAt ?? new Date().toISOString(); save()
  expect(F.C_PAID.id).toBeTruthy()
})
