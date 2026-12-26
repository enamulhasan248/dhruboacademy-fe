import fs from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { C, P, call, flushRateLimits, login, settle, shows404, signIn } from './lib'
import { EVID } from './lib'

const OUT = `${EVID}/rbac-ui`
const save = (name: string, data: unknown) => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data, null, 1)) }
test.describe.configure({ mode: 'parallel' })
test.beforeEach(async () => { await flushRateLimits() })

async function menuItems(page: Page) {
  const btn = page.getByRole('button', { name: /Account menu|অ্যাকাউন্ট মেনু/ }).first()
  await btn.click()
  await page.waitForTimeout(400)
  const menu = page.locator(`[id="${await btn.getAttribute('aria-controls')}"]`)
  return (await menu.innerText()).split('\n').map((s) => s.trim()).filter(Boolean)
}

test('RBAC-02 avatar menu variants', async ({ browser }) => {
  const out: Record<string, string[]> = {}
  for (const [k, email] of [['student', P.S1], ['teacher', P.T1], ['admin', P.ADM]] as const) {
    await flushRateLimits()
    const ctx = await browser.newContext(); await signIn(ctx, email)
    const page = await ctx.newPage(); await page.goto('/en/courses'); await settle(page)
    out[k] = await menuItems(page); await ctx.close()
  }
  save('rbac02', out)
  const has = (k: string, s: string) => out[k].some((x) => x === s)
  for (const s of ['My learning', 'Orders', 'Profile', 'Log out']) for (const k of ['student', 'teacher', 'admin']) expect(has(k, s), `${k} ${s}`).toBe(true)
  expect(has('student', 'Studio') || has('student', 'Admin console') || has('student', 'Student view')).toBe(false)
  expect(has('teacher', 'Studio') && has('teacher', 'Student view') && !has('teacher', 'Admin console')).toBe(true)
  expect(has('admin', 'Admin console') && has('admin', 'Studio') && has('admin', 'Student view')).toBe(true)
})

const PUBLIC = ['/', '/courses', `/courses/${C.english.slug}`, '/teachers', '/teachers/01a2381c-719c-7261-8231-d6cc5e716794', '/about', '/contact', '/terms', '/privacy', '/refund-policy', '/search?q=english', `/courses/${C.english.slug}/preview/01a2381c-7c9f-769f-892f-4f77edd05ce5`, '/login', '/register', '/forgot']
const STUDENT = ['/account', '/account/orders', '/account/orders/01a2381c-ac67-75cd-bcf2-4ba022e7ff7e', '/account/profile', `/checkout/${C.bn.slug}`, `/learn/${C.english.slug}`, `/learn/${C.english.slug}/01a2381c-8b65-77c3-9886-b7bc1c4cf25a`]
for (const locale of ['en', 'bn'] as const)
  test(`RBAC-03 no studio/admin words or links (${locale})`, async ({ browser }) => {
    test.setTimeout(5 * 60_000)
    const hits: string[] = []
    for (const [who, paths] of [['visitor', PUBLIC], ['student', [...PUBLIC.slice(0, 12), ...STUDENT]]] as const) {
      await flushRateLimits()
      const ctx = await browser.newContext(); if (who === 'student') await signIn(ctx, P.S1)
      const page = await ctx.newPage()
      for (const p of paths) {
        await flushRateLimits()
        await page.goto(`/${locale}${p}`); await settle(page); await page.waitForTimeout(300)
        const html = await page.content()
        const text = await page.locator('body').innerText()
        const words = text.match(/\b(studio|admin\w*)\b|স্টুডিও|অ্যাডমিন/gi) ?? []
        const links = html.match(/href="[^"]*\/(studio|admin)[^"]*"/g) ?? []
        if (words.length || links.length) hits.push(`${who} ${p}: words=${[...new Set(words)].join(',')} links=${[...new Set(links)].join(',')}`)
      }
      await ctx.close()
    }
    save(`rbac03-${locale}`, hits)
    expect(hits).toEqual([])
  })

test('RBAC-04 login page has no teacher login / role picker', async ({ page }) => {
  const res: Record<string, unknown> = {}
  for (const l of ['en', 'bn']) {
    await page.goto(`/${l}/login`); await settle(page)
    const t = await page.locator('main').innerText()
    res[l] = { teacherWord: /teacher|শিক্ষক/i.test(t), selects: await page.locator('main select, main [role=radiogroup], main input[type=radio]').count(), text: t.slice(0, 400) }
  }
  save('rbac04', res)
  expect((res.en as any).teacherWord || (res.bn as any).teacherWord).toBe(false)
  expect((res.en as any).selects + (res.bn as any).selects).toBe(0)
})

test('RBAC-05 plain teacher: CA tabs + publish not rendered', async ({ browser }) => {
  const out: Record<string, unknown> = {}
  for (const [k, email] of [['teacher', P.T1], ['ca', P.CA1]] as const) {
    await flushRateLimits()
    const ctx = await browser.newContext(); await signIn(ctx, email)
    const page = await ctx.newPage(); await page.goto(`/en/studio/courses/${C.english.id}`); await settle(page)
    await page.waitForTimeout(800)
    const html = await page.content()
    out[k] = {
      tabs: await page.locator('nav[aria-label] a, [role=tablist] a').allInnerTexts(),
      teamHrefInDom: html.includes(`/studio/courses/${C.english.id}/team`), pricingHrefInDom: html.includes('/pricing'), historyInDom: html.includes('/history'), settingsInDom: html.includes('/settings'),
    }
    await ctx.close()
  }
  save('rbac05', out)
  const t = out.teacher as any
  expect(t.teamHrefInDom || t.pricingHrefInDom || t.historyInDom || t.settingsInDom).toBe(false)
  expect((out.ca as any).teamHrefInDom).toBe(true)
})

test('RBAC-06 return banner for teacher/admin in student view / preview', async ({ browser }) => {
  const out: Record<string, unknown> = {}
  for (const [k, email] of [['student', P.S1], ['teacher', P.T1], ['admin', P.ADM]] as const) {
    const r: Record<string, string> = {}
    for (const path of ['/en/account', `/en/courses/${C.english.slug}`, `/en/learn/${C.english.slug}`, `/en/courses/${C.python.slug}/preview/01a2381c-9800-757f-827a-89515f7a8061`]) {
      await flushRateLimits()
      const ctx = await browser.newContext(); await signIn(ctx, email)
      const page = await ctx.newPage(); await page.goto(path); await settle(page); await page.waitForTimeout(500)
      const main = await page.locator('body').innerText()
      r[path] = (main.match(/Back to Studio|Back to Admin console|Preview mode[^\n]*/g) ?? []).join(' | ') || '(none)'
      await ctx.close()
    }
    out[k] = r
  }
  save('rbac06', out)
})

test('RBAC-07 noindex on studio/admin, absent from sitemap', async ({ browser, request }) => {
  const out: Record<string, unknown> = {}
  const ctx = await browser.newContext(); await signIn(ctx, P.ADM)
  const page = await ctx.newPage()
  for (const p of ['/en/studio', '/en/studio/courses', '/en/admin', '/en/admin/users', '/bn/admin', '/en/courses']) {
    await flushRateLimits()
    const resp = await page.goto(p); await settle(page)
    out[p] = { robotsMeta: await page.locator('meta[name=robots]').evaluateAll((m) => m.map((x) => x.getAttribute('content'))), xRobots: resp?.headers()['x-robots-tag'] ?? null }
  }
  const sm = await request.get('/sitemap.xml'); const rb = await request.get('/robots.txt')
  const smText = await sm.text()
  out.sitemap = { status: sm.status(), studioOrAdmin: /\/(studio|admin)/.test(smText), urls: (smText.match(/<loc>/g) ?? []).length }
  out.robots = { status: rb.status(), body: (await rb.text()).slice(0, 500) }
  save('rbac07', out)
  for (const p of ['/en/studio', '/en/studio/courses', '/en/admin', '/en/admin/users', '/bn/admin']) expect(JSON.stringify(out[p])).toContain('noindex')
  expect((out.sitemap as any).studioOrAdmin).toBe(false)
})

test('RBAC-08 login redirect by role', async ({ browser }) => {
  const out: Record<string, string> = {}
  for (const [k, email] of [['student', P.S1], ['teacher', P.T1], ['admin', P.ADM]] as const) {
    await flushRateLimits()
    const ctx = await browser.newContext(); const page = await ctx.newPage()
    await page.goto('/en/login'); await settle(page)
    await page.getByLabel(/^Email/i).fill(email)
    await page.getByLabel(/^Password/i).fill('shikhi-demo-2026')
    await page.locator('main').getByRole('button', { name: /^Log in$/ }).click()
    await page.waitForURL((u) => !u.pathname.endsWith('/login'), { timeout: 15_000 }).catch(() => {})
    await settle(page)
    out[k] = new URL(page.url()).pathname
    await ctx.close()
  }
  save('rbac08', out)
  expect(out).toEqual({ student: '/en/account', teacher: '/en/studio', admin: '/en/admin' })
})

test('RBAC-13 admin cannot open or change a course in the studio, but reads its history', async () => {
  const a = await login(P.ADM)
  const c = await call('GET', `/studio/courses/${C.english.id}`, a.token)
  const r = await call('PATCH', `/courses/${C.english.id}`, a.token, { lockVersion: 0, subtitle: 'x' })
  const h = await call('GET', `/courses/${C.english.id}/history?page=1`, a.token)
  const me = await call('GET', '/me', a.token)
  save('rbac13', { studio: c.status, patch: r.status, history: h.status, me: { id: me.body.id, role: me.body.role }, latestHistory: h.body?.items?.slice(0, 2) })
  expect([c.status, r.status, h.status]).toEqual([404, 403, 200])
  expect(me.body.role).toBe('PLATFORM_ADMIN')
})

test('RBAC-12 teacher removed from course while tab open → next action 404', async ({ browser }) => {
  const ca = await login(P.CA1); const t1 = await login(P.T1)
  const ctx = await browser.newContext(); await signIn(ctx, P.T1)
  const page = await ctx.newPage(); await page.goto(`/en/studio/courses/${C.english.id}/content`); await settle(page)
  const before = await shows404(page, 'en')
  const rm = await call('DELETE', `/courses/${C.english.id}/teachers/${t1.user.id}`, ca.token)
  const api = await call('GET', `/courses/${C.english.id}/nodes`, t1.token)
  await page.getByRole('link', { name: 'Details' }).first().click(); await page.waitForTimeout(2500); await settle(page)
  const after = await shows404(page, 'en')
  const back = await call('POST', `/courses/${C.english.id}/teachers`, ca.token, { userId: t1.user.id })
  save('rbac12', { before404: before, remove: rm.status, apiImmediately: api.status, uiAfterNextAction404: after, url: page.url(), reAdd: back.status })
  expect(rm.status).toBeLessThan(300); expect(api.status).toBe(404); expect(after).toBe(true); expect(back.status).toBeLessThan(300)
})
