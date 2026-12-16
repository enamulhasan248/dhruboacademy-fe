import fs from 'node:fs'
import { test, expect } from '@playwright/test'
import { EVID, P, call, flushRateLimits, fx, login, mails, settle, signIn, uid } from './lib'

const OUT = `${EVID}/ca`
const save = (name: string, data: unknown) => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data, null, 1)) }
test.beforeEach(async () => { await flushRateLimits() })
const code = (r: { status: number; body: any }) => r.status < 300 ? r.status : `${r.status} ${r.body?.code}${r.body?.details?.fields ? ' ' + JSON.stringify(r.body.details.fields) : ''}`

test('CA-01/02/03 team', async ({ browser }) => {
  const F = fx(); const ca = await login(P.CA1); const out: Record<string, unknown> = {}
  const search = (await call('GET', '/studio/teachers?q=tanvir', ca.token)).body
  const searchStudent = (await call('GET', '/studio/teachers?q=ayesha', ca.token)).body
  out.search = { tanvir: JSON.stringify(search).includes('tanvir'), studentListed: JSON.stringify(searchStudent).includes('ayesha') }
  const t2 = await login(P.T2)
  const before = (await mails(P.T2)).length
  out.add = code(await call('POST', `/courses/${F.C_BN.id}/teachers`, ca.token, { userId: t2.user.id }))
  out.accessAfterAdd = (await call('GET', `/courses/${F.C_BN.id}/nodes`, t2.token)).status
  await new Promise((r) => setTimeout(r, 8000))
  const m = await mails(P.T2); out.addedMail = m.length > before ? m[0].Subject : null
  out.remove = code(await call('DELETE', `/courses/${F.C_BN.id}/teachers/${t2.user.id}`, ca.token))
  out.accessAfterRemove = (await call('GET', `/courses/${F.C_BN.id}/nodes`, t2.token)).status
  out.addStudent = code(await call('POST', `/courses/${F.C_BN.id}/teachers`, ca.token, { userId: (await login(P.S1)).user.id }))
  out.removeCA = code(await call('DELETE', `/courses/${F.C_BN.id}/teachers/${ca.user.id}`, ca.token))
  const ctx = await browser.newContext(); await signIn(ctx, P.CA1); const page = await ctx.newPage()
  await page.goto(`/en/studio/courses/${F.C_BN.id}/team`); await settle(page)
  out.teamUi = (await page.locator('#main').last().innerText()).slice(0, 500)
  out.removeButtons = await page.getByRole('button', { name: /Remove/ }).count()
  save('ca01-03', out)
  expect(out.add).toBe(201); expect(out.accessAfterAdd).toBe(200); expect(out.accessAfterRemove).toBe(404)
  expect(String(out.addStudent)).toContain('TEACHER_ROLE_REQUIRED'); expect(String(out.removeCA)).toContain('CANNOT_REMOVE_COURSE_ADMIN')
  expect((out.search as any).studentListed).toBe(false)
})

test('CA-04/05/06 pricing and coupons validation', async () => {
  const F = fx(); const ca = await login(P.CA1); const out: Record<string, unknown> = {}
  const price = async (v: unknown) => { const s = (await call('GET', `/studio/courses/${F.C_OTHER.id}`, ca.token)).body; return code(await call('PATCH', `/courses/${F.C_OTHER.id}`, ca.token, { lockVersion: s.lockVersion, price: v })) }
  for (const v of [0, 5, 10, 999.5, -1, 'abc', 12.345]) out[`price ${v}`] = await price(v)
  out['price restore'] = await price(1200)
  const cp = (d: Record<string, unknown>) => call('POST', `/courses/${F.C_PAID.id}/coupons`, ca.token, { code: `QA${uid().slice(-6).toUpperCase()}`, ...d })
  const day = 86400_000
  out.pct101 = code(await cp({ discountType: 'PERCENT', discountValue: 101 }))
  out.fixedOverPrice = code(await cp({ discountType: 'FIXED', discountValue: 5000 }))
  out.endBeforeStart = code(await cp({ discountType: 'PERCENT', discountValue: 10, startsAt: new Date(Date.now() + 2 * day), endsAt: new Date(Date.now() + day) }))
  out.maxZero = code(await cp({ discountType: 'PERCENT', discountValue: 10, maxRedemptions: 0 }))
  out.editUsedValue = code(await call('PATCH', `/coupons/${F.coupons.PCT20}`, ca.token, { discountValue: 30 }))
  out.lowerBelowUsage = code(await call('PATCH', `/coupons/${F.coupons.PCT20}`, ca.token, { maxRedemptions: 1 }))
  save('ca04-06', out)
  expect(out['price 0']).toBe(200); expect(String(out['price 5'])).toContain('PRICE_BELOW_GATEWAY_MIN'); expect(out['price 10']).toBe(200); expect(out['price 999.5']).toBe(200)
  expect(String(out['price -1'])).toMatch(/^422/); expect(String(out['price abc'])).toMatch(/^422/)
  for (const k of ['pct101', 'fixedOverPrice', 'endBeforeStart', 'maxZero']) expect(String(out[k]), k).toMatch(/^4\d\d/)
  expect(String(out.editUsedValue)).toMatch(/COUPON_IN_USE|COUPON_IMMUTABLE/); expect(String(out.lowerBelowUsage)).toContain('COUPON_LIMIT_BELOW_USAGE')
})

test('CA-07/08/09 publish checklist, unpublish, delete', async () => {
  const F = fx(); const ca = await login(P.CA1); const out: Record<string, unknown> = {}
  out.publishNoLessons = code(await call('POST', `/courses/${F.C_DRAFT.id}/publish`, ca.token, {}))
  // unpublish a throw-away published course
  const c = (await call('POST', '/courses', ca.token, { title: `QA Unpub ${uid()}`, language: 'en' })).body
  const ch = (await call('POST', '/nodes', ca.token, { courseId: c.id, parentId: null, nodeType: 'CHAPTER', title: 'C', sortKey: 'a0' })).body
  const l = (await call('POST', '/nodes', ca.token, { courseId: c.id, parentId: ch.id, nodeType: 'LESSON', title: 'L', sortKey: 'a0' })).body
  await call('POST', `/nodes/${l.id}/draft`, ca.token, { title: 'L', contentKind: 'TEXT', body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x' }] }] } })
  await call('POST', `/nodes/${l.id}/publish`, ca.token, {}); await call('POST', `/nodes/${ch.id}/publish`, ca.token, {})
  const s = (await call('GET', `/studio/courses/${c.id}`, ca.token)).body
  await call('PATCH', `/courses/${c.id}`, ca.token, { lockVersion: s.lockVersion, price: 0 })
  out.publish = code(await call('POST', `/courses/${c.id}/publish`, ca.token, {}))
  const inCat = async () => JSON.stringify((await call('GET', '/courses?pageSize=100')).body).includes(c.id)
  const inSearch = async () => JSON.stringify((await call('GET', `/search?q=${encodeURIComponent(c.title)}`)).body).includes(c.id)
  out.before = { catalog: await inCat(), search: await inSearch() }
  out.unpublish = code(await call('POST', `/courses/${c.id}/unpublish`, ca.token, { reason: 'QA CA-08' }))
  out.after = { catalog: await inCat(), search: await inSearch() }
  out.deleteWithEnrollments = code(await call('DELETE', `/courses/${F.C_PAID.id}`, ca.token, { reason: 'QA CA-09' }))
  out.deleteEmpty = code(await call('DELETE', `/courses/${c.id}`, ca.token, { reason: 'QA CA-09' }))
  out.deletedGone = (await call('GET', `/studio/courses/${c.id}`, ca.token)).status
  save('ca07-09', out)
  expect(String(out.publishNoLessons)).toContain('COURSE_HAS_NO_PUBLISHED_LESSONS')
  expect(out.before).toEqual({ catalog: true, search: true }); expect(out.after).toEqual({ catalog: false, search: false })
  expect(String(out.deleteWithEnrollments)).toContain('COURSE_HAS_ACTIVE_ENROLLMENTS'); expect(out.deleteEmpty).toBe(204)
})

test('CA-10 history shows only content/team/price/coupon rows (UD-14)', async ({ browser }) => {
  const F = fx(); const ca = await login(P.CA1)
  const all: any[] = []
  for (let p = 1; p <= 10; p++) { const r = (await call('GET', `/courses/${F.C_PAID.id}/history?page=${p}&pageSize=100`, ca.token)).body; all.push(...(r.items ?? [])); if (!r.items?.length || all.length >= r.total) break }
  const tables = [...new Set(all.map((x) => x.table))]
  const forbidden = all.filter((x) => /^(orders|payments|refunds|enrollments|coupon_redemptions|teacher_earnings|transaction_logs)$/.test(x.table))
  const ctx = await browser.newContext(); await signIn(ctx, P.CA1); const page = await ctx.newPage()
  await page.goto(`/en/studio/courses/${F.C_PAID.id}/history`); await settle(page)
  const ui = (await page.locator('#main').last().innerText()).slice(0, 800)
  save('ca10', { total: all.length, tables, forbiddenCount: forbidden.length, forbiddenSample: forbidden.slice(0, 3).map((x) => ({ table: x.table, action: x.action, actor: x.actorName })), actorsPresent: all.every((x) => x.actorType), ui })
  expect(forbidden.length).toBe(0)
})
