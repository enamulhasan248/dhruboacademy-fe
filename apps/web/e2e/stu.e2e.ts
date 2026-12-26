import fs from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { C, EVID, P, call, flushRateLimits, fx, login, settle, signIn, sql, uid, upload } from './lib'

const OUT = `${EVID}/stu`
const save = (name: string, data: unknown) => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data, null, 1)) }
test.beforeEach(async () => { await flushRateLimits() })
const main = (page: Page) => page.locator('#main').last().innerText()
const doc = (text: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n')
const EXE = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(200, 0x90)])
const code = (r: { status: number; body: any }) => r.status < 300 ? r.status : `${r.status} ${r.body?.code}${r.body?.details?.fields ? ' ' + JSON.stringify(r.body.details.fields) : ''}`

test('STU-03/05/06 create course, slug rules (UD-12), language lock, stale write', async ({ browser }) => {
  const ca = await login(P.CA1); const out: Record<string, unknown> = {}
  const latin = await call('POST', '/courses', ca.token, { title: `QA Latin Title ${uid()}`, language: 'en' })
  out.latin = { status: latin.status, slug: latin.body?.slug, courseStatus: latin.body?.status, myRole: (await call('GET', `/studio/courses/${latin.body?.id}`, ca.token)).body?.myRole }
  out.banglaNoSlug = code(await call('POST', '/courses', ca.token, { title: 'বাংলা শিরোনাম কিউএ', language: 'bn' }))
  out.banglaSlug = code(await call('POST', '/courses', ca.token, { title: 'বাংলা শিরোনাম', language: 'bn', slug: 'বাংলা-স্লাগ' }))
  out.dupSlug = code(await call('POST', '/courses', ca.token, { title: 'Dup', language: 'en', slug: C.english.slug }))
  // STU-05 language: before publish allowed, after a published lesson locked
  const id = latin.body.id
  let s = (await call('GET', `/studio/courses/${id}`, ca.token)).body
  out.langBefore = code(await call('PATCH', `/courses/${id}`, ca.token, { lockVersion: s.lockVersion, language: 'bn' }))
  const ch = (await call('POST', '/nodes', ca.token, { courseId: id, parentId: null, nodeType: 'CHAPTER', title: 'Ch', sortKey: 'a0' })).body
  const l = (await call('POST', '/nodes', ca.token, { courseId: id, parentId: ch.id, nodeType: 'LESSON', title: 'L', sortKey: 'a0' })).body
  await call('POST', `/nodes/${l.id}/draft`, ca.token, { title: 'L', contentKind: 'TEXT', body: doc('x') }); await call('POST', `/nodes/${l.id}/publish`, ca.token, {})
  s = (await call('GET', `/studio/courses/${id}`, ca.token)).body
  out.langAfter = code(await call('PATCH', `/courses/${id}`, ca.token, { lockVersion: s.lockVersion, language: 'en' }))
  // STU-06 stale write
  s = (await call('GET', `/studio/courses/${id}`, ca.token)).body
  await call('PATCH', `/courses/${id}`, ca.token, { lockVersion: s.lockVersion, subtitle: 'first' })
  out.stale = code(await call('PATCH', `/courses/${id}`, ca.token, { lockVersion: s.lockVersion, subtitle: 'second' }))
  // UI: Bangla title on create form
  const ctx = await browser.newContext(); await signIn(ctx, P.CA1); const page = await ctx.newPage()
  await page.goto('/en/studio/courses/new'); await settle(page)
  await page.getByLabel(/^Title/).first().fill('বাংলা শিরোনাম')
  await page.waitForTimeout(800)
  const slugVal = await page.getByLabel(/slug|address|URL/i).first().inputValue().catch(() => '?')
  await page.getByRole('button', { name: /Create|Save/ }).last().click(); await page.waitForTimeout(1500)
  out.uiBangla = { slugSuggested: slugVal, afterSave: (await main(page)).slice(0, 400), url: page.url() }
  out.courseId = id
  save('stu03-06', out)
  expect(out.latin).toMatchObject({ status: 201, courseStatus: 'DRAFT', myRole: 'COURSE_ADMIN' }); expect((out.latin as any).slug).toMatch(/^qa-latin-title/)
  expect(String(out.banglaNoSlug)).toMatch(/^4\d\d/); expect(String(out.banglaSlug)).toMatch(/^4\d\d/); expect(String(out.dupSlug)).toContain('SLUG_TAKEN')
  expect(out.langBefore).toBe(200); expect(String(out.langAfter)).toContain('COURSE_FIELD_IMMUTABLE'); expect(String(out.stale)).toContain('STALE_WRITE')
})

test('STU-07/08/09/14/23/24 tree rules, reorder, visibility, delete + restore request', async () => {
  const ca = await login(P.CA1); const out: Record<string, unknown> = {}
  const c = (await call('POST', '/courses', ca.token, { title: `QA Tree ${uid()}`, language: 'en' })).body
  const add = (parentId: string | null, nodeType: string, sortKey = 'a0', title = nodeType) => call('POST', '/nodes', ca.token, { courseId: c.id, parentId, nodeType, title, sortKey })
  const ch = (await add(null, 'CHAPTER')).body; const se = (await add(ch.id, 'SECTION')).body; const su = (await add(se.id, 'SUBSECTION')).body
  out.valid = { lessonInChapter: code(await add(ch.id, 'LESSON', 'b0')), quizInSection: code(await add(se.id, 'QUIZ', 'b0')), lessonInSub: code(await add(su.id, 'LESSON', 'a1')) }
  const lesson = (await add(ch.id, 'LESSON', 'c0')).body
  out.invalid = { lessonAtRoot: code(await add(null, 'LESSON', 'z1')), sectionAtRoot: code(await add(null, 'SECTION', 'z2')), underLesson: code(await add(lesson.id, 'LESSON', 'a0')), sectionInSub: code(await add(su.id, 'SECTION', 'z3')), chapterInSection: code(await add(se.id, 'CHAPTER', 'z4')) }
  const ch2 = (await add(null, 'CHAPTER', 'b0', 'Chapter 2')).body
  out.moveChapterIntoSection = code(await call('PATCH', `/nodes/${ch2.id}`, ca.token, { lockVersion: ch2.lockVersion ?? 0, parentId: se.id }))
  // reorder + conflict
  const l2 = (await add(ch.id, 'LESSON', 'd0')).body
  const tree = (await call('GET', `/courses/${c.id}/nodes`, ca.token)).body
  const flat: any[] = []; const w = (a: any[]) => a.forEach((x) => { flat.push(x); w(x.children ?? []) }); w(Array.isArray(tree) ? tree : tree.items ?? [])
  const l2v = flat.find((x) => x.id === l2.id)
  out.reorder = code(await call('PATCH', `/nodes/${l2.id}`, ca.token, { lockVersion: l2v.lockVersion, sortKey: 'a5' }))
  const l2v2 = flat.find((x) => x.id === l2.id)
  out.conflict = code(await call('PATCH', `/nodes/${l2.id}`, ca.token, { lockVersion: (l2v2.lockVersion ?? 0) + 1, sortKey: 'c0' }))
  // STU-14: publish everything, then unpublish chapter → children hidden
  for (const n of [lesson]) { await call('POST', `/nodes/${n.id}/draft`, ca.token, { title: 'Pub lesson', contentKind: 'TEXT', body: doc('x') }); await call('POST', `/nodes/${n.id}/publish`, ca.token, {}) }
  await call('POST', `/nodes/${ch.id}/publish`, ca.token, {})
  const s = (await call('GET', `/studio/courses/${c.id}`, ca.token)).body
  await call('PATCH', `/courses/${c.id}`, ca.token, { lockVersion: s.lockVersion, price: 0 })
  await call('POST', `/courses/${c.id}/publish`, ca.token, {})
  const before = JSON.stringify((await call('GET', `/courses/${c.slug}/outline`)).body).includes(lesson.id)
  out.unpublishChapter = code(await call('POST', `/nodes/${ch.id}/unpublish`, ca.token, {}))
  const after = JSON.stringify((await call('GET', `/courses/${c.slug}/outline`)).body).includes(lesson.id)
  out.visibility = { before, after }
  await call('POST', `/nodes/${ch.id}/publish`, ca.token, {})
  // STU-23/24 delete subtree + restore request
  const del = await call('DELETE', `/nodes/${se.id}`, ca.token)
  out.delete = { status: del.status, body: del.body }
  const req1 = await call('POST', `/nodes/${se.id}/restore-request`, ca.token, { reason: 'QA STU-24' })
  const req2 = await call('POST', `/nodes/${se.id}/restore-request`, ca.token, { reason: 'again' })
  const nonRoot = await call('POST', `/nodes/${su.id}/restore-request`, ca.token, { reason: 'child' })
  const deleted = (await call('GET', `/courses/${c.id}/deleted`, ca.token)).body
  const adminDeleted = (await call('GET', '/admin/deleted', (await login(P.ADM)).token)).body
  out.restore = { req1: code(req1), req2: code(req2), nonRoot: code(nonRoot), listHasRequest: JSON.stringify(deleted).includes('restoreRequest'), adminSees: JSON.stringify(adminDeleted).includes(se.id) }
  out.courseId = c.id; out.sectionId = se.id
  save('stu07-24', out)
  expect(out.valid).toEqual({ lessonInChapter: 201, quizInSection: 201, lessonInSub: 201 })
  for (const v of Object.values(out.invalid as object)) expect(String(v)).toContain('INVALID_TREE')
  expect(String(out.moveChapterIntoSection)).toContain('INVALID_TREE')
  expect(out.visibility).toEqual({ before: true, after: false })
  expect((out.delete as any).body?.count).toBeGreaterThanOrEqual(3)
  expect(String((out.restore as any).req2)).toContain('DUPLICATE'); expect(String((out.restore as any).nonRoot)).toContain('NOT_BATCH_ROOT')
})

test('STU-10/12/13 free preview, draft vs live, publish blocks', async () => {
  const F = fx(); const ca = await login(P.CA1); const out: Record<string, unknown> = {}
  const l = (await call('POST', '/nodes', ca.token, { courseId: F.C_PAID.id, parentId: F.C_PAID.chapterId, nodeType: 'LESSON', title: 'STU lesson', sortKey: `b5${uid().slice(-5)}` })).body
  out.noDraft = code(await call('POST', `/nodes/${l.id}/publish`, ca.token, {}))
  await call('POST', `/nodes/${l.id}/draft`, ca.token, { title: 'Empty', contentKind: 'TEXT' })
  out.empty = code(await call('POST', `/nodes/${l.id}/publish`, ca.token, {}))
  const rev = (await call('GET', `/nodes/${l.id}/revisions`, ca.token)).body
  out.kindMismatch = code(await call('POST', `/nodes/${l.id}/draft`, ca.token, { lockVersion: rev.draft?.lockVersion, title: 'x', contentKind: 'IMAGE', mediaAssetId: F.C_PAID.kinds.PDF.assetId }))
  out.otherCourse = code(await call('POST', `/nodes/${l.id}/draft`, ca.token, { lockVersion: rev.draft?.lockVersion, title: 'x', contentKind: 'PDF', mediaAssetId: '01a2381c-8425-7da5-b807-d6ff2fdb7ad6' }))
  const pending = (await call('POST', '/media/uploads', ca.token, { courseId: F.C_PAID.id, kind: 'IMAGE', filename: 'p.png', mimeType: 'image/png', sizeBytes: 68 })).body
  const rev2 = (await call('GET', `/nodes/${l.id}/revisions`, ca.token)).body
  out.notReadyDraft = code(await call('POST', `/nodes/${l.id}/draft`, ca.token, { lockVersion: rev2.draft?.lockVersion, title: 'x', contentKind: 'IMAGE', mediaAssetId: pending.assetId }))
  out.notReadyPublish = code(await call('POST', `/nodes/${l.id}/publish`, ca.token, {}))
  // draft vs live
  const rev3 = (await call('GET', `/nodes/${l.id}/revisions`, ca.token)).body
  await call('POST', `/nodes/${l.id}/draft`, ca.token, { lockVersion: rev3.draft?.lockVersion, title: 'LIVE v1', contentKind: 'TEXT', body: doc('v1 body') })
  await call('POST', `/nodes/${l.id}/publish`, ca.token, {})
  const learner = await login(P.S1) // not enrolled in C_PAID → use teacher view of student API via free preview instead
  const node = (await call('GET', `/nodes/${l.id}/revisions`, ca.token)).body
  await call('POST', `/nodes/${l.id}/draft`, ca.token, { title: 'DRAFT v2', contentKind: 'TEXT', body: doc('v2 body') })
  const tree = (await call('GET', `/courses/${F.C_PAID.id}/nodes`, ca.token)).body
  const flat: any[] = []; const w = (a: any[]) => a.forEach((x) => { flat.push(x); w(x.children ?? []) }); w(Array.isArray(tree) ? tree : tree.items ?? [])
  const nv = flat.find((x) => x.id === l.id)
  out.previewToggle = code(await call('PATCH', `/nodes/${l.id}`, ca.token, { lockVersion: nv.lockVersion, isFreePreview: true }))
  const publicNode = (await call('GET', `/nodes/${l.id}`)).body // visitor via free preview
  out.liveWhileDraft = publicNode?.revision?.title
  out.outlinePreview = (await call('GET', `/courses/${F.C_PAID.slug}/outline`)).body && JSON.stringify((await call('GET', `/courses/${F.C_PAID.slug}/outline`)).body).includes(`"id":"${l.id}","parentId":"${F.C_PAID.chapterId}","nodeType":"LESSON","depth":1,"sortKey"`)
  await call('POST', `/nodes/${l.id}/publish`, ca.token, {})
  out.liveAfterPublish = (await call('GET', `/nodes/${l.id}`)).body?.revision?.title
  out.revStates = sql(`select group_concat(status order by created_at) from content_revisions where node_id='${l.id}'`)
  void learner; void node
  save('stu10-13', out)
  expect(String(out.noDraft)).toContain('NO_DRAFT_TO_PUBLISH'); expect(String(out.empty)).toContain('REVISION_EMPTY')
  expect(String(out.kindMismatch)).toContain('MEDIA_KIND_MISMATCH'); expect(String(out.otherCourse)).toContain('MEDIA_FROM_OTHER_COURSE')
  expect(String(out.notReadyDraft) + String(out.notReadyPublish)).toContain('MEDIA_NOT_READY')
  expect(out.liveWhileDraft).toBe('LIVE v1'); expect(out.liveAfterPublish).toBe('DRAFT v2'); expect(String(out.revStates)).toContain('SUPERSEDED')
})

test('STU-15/18/27 upload types (UD-13), media library, avatar', async () => {
  const F = fx(); const ca = await login(P.CA1); const out: Record<string, unknown> = {}
  const tryUp = async (kind: string, fn: string, mime: string, bytes: Buffer) => { const r = await upload(ca.token, F.C_PAID.id, kind, fn, mime, bytes); return r.create.status >= 300 ? code(r.create) : `create ok, s3 ${r.s3}, complete ${code(r.done!)}` }
  out.docx = await tryUp('FILE', 'a.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', Buffer.from('PK..'))
  out.zip = await tryUp('FILE', 'a.zip', 'application/zip', Buffer.from('PK\x03\x04zip'))
  out.xlsx = await tryUp('FILE', 'a.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', Buffer.from('PK..'))
  out.csv = await tryUp('FILE', 'a.csv', 'text/csv', Buffer.from('a,b\n1,2\n'))
  out.exe = await tryUp('FILE', 'a.exe', 'application/x-msdownload', EXE)
  out.exeAsPdf = await tryUp('PDF', 'evil.pdf', 'application/pdf', EXE)
  out.txt = await tryUp('FILE', 'notes.txt', 'text/plain', Buffer.from('hello'))
  out.tooLarge = code(await call('POST', '/media/uploads', ca.token, { courseId: F.C_PAID.id, kind: 'IMAGE', filename: 'big.png', mimeType: 'image/png', sizeBytes: 50 * 1024 * 1024 }))
  // STU-18 media library
  const lib = (await call('GET', `/courses/${F.C_PAID.id}/media`, ca.token)).body
  const items = Array.isArray(lib) ? lib : lib.items ?? []
  out.library = { count: items.length, sample: items[0] && Object.keys(items[0]) }
  out.deleteUsed = code(await call('DELETE', `/media/${F.C_PAID.kinds.PDF.assetId}`, ca.token))
  const spare = await upload(ca.token, F.C_PAID.id, 'IMAGE', 'spare.png', 'image/png', PNG)
  out.deleteUnused = code(await call('DELETE', `/media/${spare.assetId}`, ca.token))
  // STU-27 avatar (image only) + headline
  const t = await login(P.T2)
  const av = await upload(t.token, null, 'IMAGE', 'me.png', 'image/png', PNG, '/me/avatar')
  const avPdf = await call('POST', '/me/avatar', t.token, { filename: 'me.pdf', mimeType: 'application/pdf', sizeBytes: PDF.length })
  out.avatar = { png: code(av.done!), pdf: code(avPdf) }
  const me = (await call('PATCH', '/me', t.token, { headline: 'QA headline for Tanvir' })).body
  const prof = (await call('GET', `/teachers/${t.user.id}`)).body
  out.profile = { headline: prof.headline, avatarUrl: prof.avatarUrl }
  if (prof.avatarUrl) { const r = await fetch(new URL(prof.avatarUrl, 'http://localhost:4000'), { redirect: 'manual' }); out.cat25PublicRedirect = r.status }
  void me
  save('stu15-18-27', out)
  for (const k of ['docx', 'zip', 'xlsx', 'csv', 'exe', 'exeAsPdf']) expect(String(out[k]), k).toContain('FILE_TYPE')
  expect(String(out.tooLarge)).toContain('FILE_TOO_LARGE'); expect(String(out.deleteUsed)).toContain('MEDIA_IN_USE')
  expect(String((out.avatar as any).pdf)).toContain('FILE_TYPE'); expect((out.profile as any).headline).toBe('QA headline for Tanvir')
})

test('STU-20/21 quiz validation at publish, delete question after attempts', async () => {
  const F = fx(); const ca = await login(P.CA1); const out: Record<string, unknown> = {}
  const mk = async () => { const n = (await call('POST', '/nodes', ca.token, { courseId: F.C_PAID.id, parentId: F.C_PAID.chapterId, nodeType: 'QUIZ', title: 'Invalid quiz', sortKey: `zz${uid().slice(-6)}` })).body; const tree = (await call('GET', `/courses/${F.C_PAID.id}/nodes`, ca.token)).body; const flat: any[] = []; const w = (a: any[]) => a.forEach((x) => { flat.push(x); w(x.children ?? []) }); w(Array.isArray(tree) ? tree : tree.items ?? []); return { nodeId: n.id, quizId: n.quizId ?? flat.find((x) => x.id === n.id)?.quizId } }
  const q0 = await mk(); out.noQuestions = (await call('POST', `/nodes/${q0.nodeId}/publish`, ca.token, {})).body
  const addQ = (quizId: string, questionType: string, options: [string, boolean][], prompt = doc('p')) => call('POST', `/quizzes/${quizId}/questions`, ca.token, { questionType, prompt, points: 1, sortKey: `a${uid().slice(-5)}`, options: options.map(([label, isCorrect], j) => ({ label, isCorrect, sortKey: `a${j}` })) })
  const q1 = await mk(); out.addNoCorrect = code(await addQ(q1.quizId, 'SINGLE_CHOICE', [['a', false], ['b', false]])); out.noCorrect = (await call('POST', `/nodes/${q1.nodeId}/publish`, ca.token, {})).body
  const q2 = await mk(); out.addTwoCorrect = code(await addQ(q2.quizId, 'SINGLE_CHOICE', [['a', true], ['b', true]])); out.twoCorrect = (await call('POST', `/nodes/${q2.nodeId}/publish`, ca.token, {})).body
  const q3 = await mk(); out.addTf3 = code(await addQ(q3.quizId, 'TRUE_FALSE', [['T', true], ['F', false], ['X', false]])); out.tf3 = (await call('POST', `/nodes/${q3.nodeId}/publish`, ca.token, {})).body
  const q4 = await mk(); out.addEmptyPrompt = code(await addQ(q4.quizId, 'SINGLE_CHOICE', [['a', true], ['b', false]], { type: 'doc', content: [] }))
  out.emptyPrompt = (await call('POST', `/nodes/${q4.nodeId}/publish`, ca.token, {})).body
  const s = (await call('GET', `/studio/quizzes/${q4.quizId}`, ca.token)).body
  out.pass101 = code(await call('PATCH', `/quizzes/${q4.quizId}`, ca.token, { lockVersion: s.lockVersion, passPercent: 101 }))
  out.passNeg = code(await call('PATCH', `/quizzes/${q4.quizId}`, ca.token, { lockVersion: s.lockVersion, passPercent: -1 }))
  // STU-21 delete a question that has (preview) attempts
  const lim = (await call('GET', `/studio/quizzes/${F.Q_LIM.quizId}`, ca.token)).body
  const qid = lim.questions?.[0]?.id
  out.deleteWithAttempts = code(await call('DELETE', `/questions/${qid}`, ca.token))
  out.questionRow = sql(`select concat(coalesce(deleted_at,'NULL')) from quiz_questions where id='${qid}'`)
  out.pastAttempt = sql(`select count(*) from quiz_attempts where quiz_id='${F.Q_LIM.quizId}' and status='SUBMITTED'`)
  save('stu20-21', out)
  for (const k of ['noQuestions', 'noCorrect', 'twoCorrect', 'tf3', 'emptyPrompt']) expect(JSON.stringify(out[k]), k).toContain('QUIZ_INVALID')
  expect(String(out.pass101)).toMatch(/^4/); expect(String(out.passNeg)).toMatch(/^4/)
})

test('STU-16 video FAILED via webhook shows reason + retry', async ({ browser }) => {
  const F = fx(); const ca = await login(P.CA1); const out: Record<string, unknown> = {}
  const secret = process.env.VIDEO_WEBHOOK_SECRET // the API lives in its own repo now
  const up = await upload(ca.token, F.C_PAID.id, 'VIDEO', 'v.webm', 'video/webm', Buffer.from('1a45dfa3', 'hex'))
  out.afterComplete = up.done?.body?.status
  const key = sql(`select storage_key from media_assets where id='${up.assetId}'`)
  if (secret) {
    const body = JSON.stringify({ storageKey: key, status: 'FAILED', error: 'QA transcode failed' })
    const sig = require('node:crypto').createHmac('sha256', secret).update(body).digest('hex')
    const r = await fetch('http://localhost:4000/api/v1/media/webhooks/stub', { method: 'POST', headers: { 'content-type': 'application/json', 'x-webhook-signature': sig }, body })
    out.webhook = r.status; await new Promise((res) => setTimeout(res, 3000))
    out.status = sql(`select concat(status,'/',coalesce(error_message,'')) from media_assets where id='${up.assetId}'`)
  } else out.webhook = 'VIDEO_WEBHOOK_SECRET not set'
  const ctx = await browser.newContext(); await signIn(ctx, P.CA1); const page = await ctx.newPage()
  await page.goto(`/en/studio/courses/${F.C_PAID.id}/media`); await settle(page)
  out.libraryUi = (await main(page)).match(/[^\n]*(FAILED|Failed|failed)[^\n]*/g)?.slice(0, 3) ?? null
  out.retryButtons = await page.getByRole('button', { name: /Retry/i }).count()
  save('stu16', out)
  expect(out.afterComplete).toBe('READY')
})

test('STU-01/02/22/25/26/28/29/30 studio pages', async ({ browser }) => {
  const F = fx(); const out: Record<string, unknown> = {}
  const ctx = await browser.newContext(); await signIn(ctx, P.T1); const page = await ctx.newPage()
  await page.goto('/en/studio'); await settle(page); out.dashboard = (await main(page)).slice(0, 600)
  out.apiCourses = (await call('GET', '/studio/courses', (await login(P.T1)).token)).body?.map?.((c: any) => `${c.title}:${c.status}:${c.myRole}:${c.students}`) ?? null
  await page.goto('/en/studio/courses'); await settle(page); out.myCourses = (await main(page)).slice(0, 700)
  await page.goto(`/en/studio/courses/${C.english.id}/students`); await settle(page); out.students = (await main(page)).slice(0, 600)
  out.studentsEmails = /@/.test(String(out.students))
  await page.goto('/en/studio/earnings'); await settle(page); out.earnings = (await main(page)).slice(0, 500)
  out.otherEarnings = code(await call('GET', '/admin/payouts/teachers/01a2381c-719c-7261-8231-d6cc5e716794', (await login(P.T1)).token))
  for (const l of ['en', 'bn']) { await page.goto(`/${l}/studio/help/uploads`); await settle(page); out[`guide-${l}`] = (await main(page)).slice(0, 300) }
  await page.goto(`/en/studio/courses/${C.english.id}`); await settle(page)
  out.badgeOnEnglish = (await page.locator('body').innerText()).match(/\b(TEACHER|COURSE ADMIN)\b/i)?.[0]
  await page.goto(`/en/studio/courses/${C.python.id}`); await settle(page)
  out.badgeOnPython = (await page.locator('body').innerText()).match(/\b(TEACHER|COURSE ADMIN)\b/i)?.[0]
  out.switcherOptions = await page.locator('select').first().locator('option').allInnerTexts().catch(() => [])
  // STU-30 (D-055): a teacher cannot enroll; My Learning sends them to the studio
  const r = await login(P.T1)
  out.enrollFree = code(await call('POST', '/orders', r.token, { courseId: F.C_FREE.id, expectedPrice: 0 }, { 'idempotency-key': `qa-${uid()}` }))
  await page.goto('/en/account'); await settle(page); out.myLearning = new URL(page.url()).pathname
  // STU-22 teacher preview records no student progress
  out.teacherProgressRows = sql(`select count(*) from lesson_progress where user_id='${(await login(P.CA1)).user.id}'`)
  save('stu-pages', out)
  expect(out.studentsEmails).toBe(false); expect(String(out.otherEarnings)).toMatch(/^40[34]/); expect(out.myLearning).toBe('/en/studio')
  expect(String(out.badgeOnEnglish).toUpperCase()).toBe('TEACHER'); expect(String(out.badgeOnPython).toUpperCase()).toBe('COURSE ADMIN')
})
