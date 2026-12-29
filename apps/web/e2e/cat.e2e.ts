import fs from 'node:fs'
import { test, expect } from '@playwright/test'
import { C, EVID, P, call, flushRateLimits, fx, login, settle, shows404, signIn, sql, uid } from './lib'

const OUT = `${EVID}/cat`
const save = (name: string, data: unknown) => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data, null, 1)) }
test.beforeEach(async () => { await flushRateLimits() })
const body = async (page: import('@playwright/test').Page) => page.locator('body').innerText()

test('CAT-01 home as visitor', async ({ page }) => {
  await page.goto('/en'); await settle(page)
  const t = await body(page)
  const api = (await call('GET', '/courses?sort=newest&pageSize=50')).body
  const cards = await page.locator('main a[href*="/courses/"]').evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute('href')))].filter((h) => h && /\/courses\/[^/]+$/.test(h)))
  const r = {
    search: await page.getByRole('search').count(), cards, apiNewest: api.items.slice(0, 6).map((c: any) => c.slug), total: api.total,
    sections: Object.fromEntries(['How it works', 'Meet the teachers', 'What students say', 'SSLCommerz', 'Lifetime access', '7-day refund', 'FAQ', 'Sign up'].map((k) => [k, t.includes(k)])),
    carousel: await page.locator('[aria-roledescription=carousel], .swiper, [data-carousel]').count(),
  }
  save('cat01', r)
  expect(r.search).toBeGreaterThan(0)
  expect(Object.values(r.sections).every(Boolean)).toBe(true)
  expect(r.carousel).toBe(0)
})

test('CAT-02 home as enrolled student: continue learning bar', async ({ browser }) => {
  const ctx = await browser.newContext(); await signIn(ctx, P.S1)
  const page = await ctx.newPage(); await page.goto('/en'); await settle(page); await page.waitForTimeout(1000)
  const t = await body(page)
  const cont = page.locator('a', { hasText: /Continue|Resume/ }).first()
  const href = await cont.getAttribute('href').catch(() => null)
  await page.screenshot({ path: `${OUT}/cat02.png` })
  save('cat02', { hasContinue: /Continue learning|Resume/.test(t), href, snippet: t.slice(0, 500) })
  expect(href).toMatch(/\/learn\/[^/]+\/[0-9a-f-]{36}/)
})

test('CAT-04/05 cards + catalog filters, URL state, zero → clear filters', async ({ page }) => {
  const out: Record<string, unknown> = {}
  await page.goto('/en/courses'); await settle(page)
  out.free = (await body(page)).includes('Free')
  out.bdt = /BDT|৳/.test(await body(page))
  for (const q of ['price=free', 'price=paid', `teacher=01a2381c-71ea-70f8-ba6f-60812f632bb4`, 'sort=price_asc', 'sort=newest']) {
    await page.goto(`/en/courses?${q}`); await settle(page)
    const api = (await call('GET', `/courses?${q.replace('teacher=', 'teacherId=')}&pageSize=50`)).body
    const hrefs = await page.locator('main a[href*="/courses/"]').evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute('href')))].filter((h) => h && /\/courses\/[^/?]+$/.test(h!)).map((h) => h!.split('/').pop()))
    out[q] = { url: page.url(), apiTotal: api.total, apiSlugs: api.items?.map((c: any) => c.slug), uiSlugs: hrefs, countText: (await body(page)).match(/\d+ courses?/)?.[0] }
  }
  // Several ticks: any of the subjects, all of “includes”.
  await page.goto('/en/courses?subject=physics,math&has=quizzes'); await settle(page)
  const all = (await call('GET', '/courses?pageSize=100')).body.items as any[]
  const asked = ['physics', 'math'].filter((s) => all.some((c) => c.subject?.slug === s)) // the page ignores a subject no course has
  out.multi = { ui: (await page.locator('main article h3').allInnerTexts()).sort(), want: all.filter((c) => c.counts.quizzes > 0 && (!asked.length || asked.includes(c.subject?.slug))).map((c) => c.title).sort() }
  await page.goto('/en/courses?price=free&teacher=01a2381c-71b7-718a-b2c5-db857170d9fe'); await settle(page)
  out.zero = { text: (await body(page)).match(/No courses match these filters|Clear filters/g) }
  save('cat04-05', out)
  expect((out.multi as any).ui).toEqual((out.multi as any).want)
  for (const q of ['price=free', 'price=paid', 'sort=price_asc', 'teacher=01a2381c-71ea-70f8-ba6f-60812f632bb4']) expect((out[q] as any).uiSlugs.slice(0, 5)).toEqual((out[q] as any).apiSlugs.slice(0, 5))
  expect(JSON.stringify(out.zero)).toContain('Clear filters')
})

test('CAT-07/08/09 search cases + search_logs', async ({ page }) => {
  const qs = ['Spoken English', 'nusrat', 'বাংলা', 'sPoKeN', '  python  ', '%', '_', "'", 'x'.repeat(200), 'freeze when they have to speak']
  const before = Number(sql('select count(*) from search_logs'))
  const out: Record<string, unknown> = {}
  for (const q of qs) { await flushRateLimits(); const r = await call('GET', `/search?q=${encodeURIComponent(q)}&pageSize=50`); out[q.slice(0, 20)] = { s: r.status, total: r.body?.total, slugs: r.body?.items?.map((c: any) => c.slug).slice(0, 4) } }
  const after = Number(sql('select count(*) from search_logs'))
  const last = sql("select query, result_count, locale from search_logs order by created_at desc limit 3")
  await page.goto('/en/search?q=zzqqxxnothing'); await settle(page)
  const zero = await body(page)
  save('cat07-09', { out, logged: after - before, last, zeroPage: { friendly: zero.includes('We could not find that yet'), tellUs: await page.getByRole('link', { name: /Tell us what you want to learn/ }).getAttribute('href').catch(() => null), fullCatalog: zero.includes('Full catalog') } })
  for (const [k, v] of Object.entries(out)) if (k !== 'x'.repeat(20)) expect((v as any).s).toBe(200)
  expect((out['Spoken English'] as any).total).toBeGreaterThan(0)
  expect((out['nusrat'] as any).total).toBeGreaterThan(0)
  expect((out['sPoKeN'] as any).total).toBeGreaterThan(0)
  expect((out['  python  '] as any).total).toBeGreaterThan(0)
  expect((out['freeze when they hav'] as any).total).toBe(0)
  expect(after - before).toBeGreaterThanOrEqual(qs.length)
})

test('CAT-10/11/12/13 course page sections, counts, icons, variants', async ({ browser }) => {
  const out: Record<string, unknown> = {}
  const d = (await call('GET', `/courses/${C.english.slug}`)).body
  const outline = (await call('GET', `/courses/${C.english.slug}/outline`)).body
  const flat: any[] = []; const walk = (a: any[]) => a.forEach((x) => { flat.push(x); walk(x.children ?? []) }); walk(outline)
  const db = sql(`select node_type, count(*) from content_nodes where course_id='${C.english.id}' and deleted_at is null and status='PUBLISHED' group by node_type`)
  out.counts = { api: d.counts, outlineLessons: flat.filter((n) => n.nodeType === 'LESSON').length, outlineQuizzes: flat.filter((n) => n.nodeType === 'QUIZ').length, db }
  for (const [k, email] of [['visitor', ''], ['student', P.S2 /* enrolled */], ['nonEnrolled', fx().S_FRESH.email], ['teacher', P.T1], ['admin', P.ADM]] as const) {
    await flushRateLimits()
    const ctx = await browser.newContext(); if (email) await signIn(ctx, email, k === 'nonEnrolled' ? fx().S_FRESH.password : undefined)
    const page = await ctx.newPage(); await page.goto(`/en/courses/${C.english.slug}`); await settle(page); await page.waitForTimeout(800)
    const t = await body(page)
    const buy = page.getByRole('link', { name: /^(Buy now|Enroll for free)$/ }).or(page.getByRole('button', { name: /^(Buy now|Enroll for free)$/ })).first()
    const nBuy = await buy.count()
    out[k] = { buy: nBuy, buyHref: nBuy ? await buy.getAttribute('href', { timeout: 2000 }).catch(() => null) : null, coupon: t.includes('Have a coupon?'), cont: /Go to course|Resume|Continue/.test(t), studio: /Open in Studio|Back to Studio|Back to Admin|You teach this course/.test(t), snippet: t.slice(0, 300) }
    if (k === 'visitor') {
      const crumb = (await page.getByRole('navigation', { name: 'Breadcrumb' }).count()) > 0
      out.sections = Object.fromEntries(['Breadcrumb', 'This course includes', 'Overview', 'Course outline', 'Teachers', '7-day refund', 'Student reviews'].map((s) => [s, t.includes(s) || (s === 'Breadcrumb' && crumb)]))
      out.teacherLinks = await page.locator('main a[href*="/teachers/"]').count()
      if (nBuy) { await buy.click(); await page.waitForTimeout(2000); out.visitorBuyGoesTo = page.url() }
    }
    await ctx.close()
  }
  save('cat10-13', out)
  expect((out.visitor as any).coupon).toBe(true)
  expect(out.visitorBuyGoesTo as string).toMatch(/\/login\?returnTo=.*checkout/)
  expect((out.student as any).cont).toBe(true)
  expect((out.student as any).buy).toBe(0)
})

test('CAT-15/16/17/20 old slug, unpublished, draft, preview on unpublished (UD-03)', async ({ browser }) => {
  const F = fx(); const out: Record<string, unknown> = {}
  const ca = await login(P.CA1)
  // CAT-15: change C_OTHER slug, then hit the old one
  const s = (await call('GET', `/studio/courses/${F.C_OTHER.id}`, ca.token)).body
  const newSlug = `qa-other-renamed-${uid()}`
  out.rename = (await call('PATCH', `/courses/${F.C_OTHER.id}`, ca.token, { lockVersion: s.lockVersion, slug: newSlug })).status
  const page0 = await (await browser.newContext()).newPage()
  await page0.goto(`/en/courses/${F.C_OTHER.slug}`); await settle(page0)
  out.oldSlug = { url: page0.url(), is404: await shows404(page0, 'en') }
  // CAT-16 / 17 / 20
  for (const [k, email, pw] of [['visitor', '', ''], ['nonEnrolled', F.S_FRESH.email, F.S_FRESH.password], ['enrolled', P.S2, undefined], ['ca', P.CA1, undefined]] as const) {
    await flushRateLimits()
    const ctx = await browser.newContext(); if (email) await signIn(ctx, email, pw || undefined)
    const page = await ctx.newPage()
    await page.goto(`/en/courses/${F.C_UNPUB.slug}`); await settle(page); await page.waitForTimeout(800)
    const t = await body(page)
    out[`unpub-${k}`] = { is404: await shows404(page, 'en'), notOnSale: t.includes('no longer on sale'), cont: /Continue learning|Go to course|Resume/.test(t), buy: /Buy now/.test(t) }
    await ctx.close()
  }
  const v = await (await browser.newContext()).newPage()
  await v.goto(`/en/courses/${F.C_DRAFT.slug}`); await settle(v); out.draftVisitor404 = await shows404(v, 'en')
  await v.goto(`/en/courses/${F.C_UNPUB.slug}/preview/${F.C_UNPUB.lessonId}`); await settle(v); out.previewUnpub404 = await shows404(v, 'en')
  out.previewUnpubApi = (await call('GET', `/nodes/${F.C_UNPUB.lessonId}`)).status
  F.C_OTHER.slug = newSlug; fs.writeFileSync(require('node:path').join(__dirname, 'results', 'fixtures.json'), JSON.stringify(F, null, 1))
  save('cat15-17-20', out)
  expect(out.oldSlug as any).toMatchObject({ is404: false }); expect((out.oldSlug as any).url).toContain(newSlug)
  expect((out['unpub-visitor'] as any).is404).toBe(true)
  expect((out['unpub-nonEnrolled'] as any).is404).toBe(true)
  expect(out['unpub-enrolled'] as any).toMatchObject({ is404: false, notOnSale: true, cont: true, buy: false })
  expect((out['unpub-ca'] as any).notOnSale).toBe(true)
  expect(out.draftVisitor404).toBe(true); expect(out.previewUnpub404).toBe(true)
})

test('CAT-18/19 free preview as visitor; paid node → paywall', async ({ page }) => {
  const F = fx(); const out: Record<string, unknown> = {}
  await page.goto(`/en/courses/${C.english.slug}/preview/01a2381c-7c9f-769f-892f-4f77edd05ce5`); await settle(page)
  let t = await body(page)
  out.free = { url: page.url(), banner: t.includes('You are previewing this course'), buy: /Buy now/.test(t), locked: t.includes('This lesson is locked') }
  // a free-preview PDF/IMAGE lesson renders via signed URL: mark C_PAID PDF node as preview
  await page.goto(`/en/courses/${C.english.slug}/preview/01a2381c-8b65-77c3-9886-b7bc1c4cf25a`); await settle(page)
  t = await body(page)
  await page.screenshot({ path: `${OUT}/cat19.png` })
  out.paid = { url: page.url(), locked: t.includes('This lesson is locked'), leaked: t.includes('Greetings') && !t.includes('This lesson is locked'), api: (await call('GET', '/nodes/01a2381c-8b65-77c3-9886-b7bc1c4cf25a')).body?.code }
  save('cat18-19', out)
  expect((out.free as any).locked).toBe(false); expect((out.free as any).banner).toBe(true)
  expect((out.paid as any).locked).toBe(true); expect((out.paid as any).api).toBe('NOT_ENROLLED')
})

test('CAT-22 teachers directory, profile, unknown id, suspended teacher hidden (UD-04)', async ({ page }) => {
  const adm = await login(P.ADM); const F = fx(); const out: Record<string, unknown> = {}
  // make T_NEW a teacher on C_FREE (so a course page lists them), then suspend
  const ca = await login(P.CA1)
  out.addTeam = (await call('POST', `/courses/${F.C_FREE.id}/teachers`, ca.token, { userId: F.T_NEW.id })).status
  out.suspend = (await call('POST', `/admin/users/${F.T_NEW.id}/suspend`, adm.token, { reason: 'QA CAT-22' })).status
  const dir = (await call('GET', '/teachers?pageSize=100')).body
  const qd = (await call('GET', `/teachers?q=QA%20T_NEW`)).body
  const prof = await call('GET', `/teachers/${F.T_NEW.id}`)
  const coursePage = (await call('GET', `/courses/${F.C_FREE.slug}`)).body
  await page.goto(`/en/teachers/${F.T_NEW.id}`); await settle(page); out.profile404 = await shows404(page, 'en')
  await page.goto('/en/teachers/01a2381c-0000-7000-8000-000000000000'); await settle(page); out.unknown404 = await shows404(page, 'en')
  await page.goto('/en/teachers/01a2381c-719c-7261-8231-d6cc5e716794'); await settle(page)
  const t = await body(page)
  out.nusratProfile = { name: t.includes('Nusrat Jahan'), courses: (await page.locator('main a[href*="/courses/"]').count()) }
  out.inDirectory = dir.items.some((x: any) => x.id === F.T_NEW.id); out.inSearch = qd.items?.some((x: any) => x.id === F.T_NEW.id); out.profileApi = prof.status
  out.listedOnCourse = coursePage.teachers?.some((x: any) => x.id === F.T_NEW.id)
  out.reactivate = (await call('POST', `/admin/users/${F.T_NEW.id}/reactivate`, adm.token, { reason: 'QA CAT-22 restore' })).status
  save('cat22', out)
  expect(out).toMatchObject({ inDirectory: false, profileApi: 404, profile404: true, unknown404: true, listedOnCourse: true })
})

test('CAT-23 reviews: rating null → no stars / no 0.0', async ({ page }) => {
  const F = fx()
  const d = (await call('GET', `/courses/${F.C_PAID.slug}`)).body
  await page.goto(`/en/courses/${F.C_PAID.slug}`); await settle(page)
  const t = await body(page)
  save('cat23', { rating: d.rating, shows00: /0\.0/.test(t), noReviews: t.includes('No reviews yet') })
  expect(d.rating).toBeNull(); expect(/0\.0/.test(t)).toBe(false)
})

test('CAT-25 public media: PUBLIC → 302, PRIVATE → 404', async () => {
  const priv = await call('GET', '/media/01a2381c-8425-7da5-b807-d6ff2fdb7ad6/public')
  const pubId = sql("select id from media_assets where visibility='PUBLIC' limit 1")
  const pub = pubId ? await call('GET', `/media/${pubId}/public`) : null
  save('cat25', { private: priv.status, publicId: pubId || null, public: pub?.status, location: pub?.headers.get('location')?.replace(/X-Amz-Signature=[^&]+/, 'X-Amz-Signature=<r>') })
  expect(priv.status).toBe(404)
  if (pub) expect(pub.status).toBe(302)
})
