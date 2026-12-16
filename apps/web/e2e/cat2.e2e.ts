import fs from 'node:fs'
import { test, expect } from '@playwright/test'
import { C, EVID, P, call, flushRateLimits, fx, login, settle, signIn } from './lib'

const OUT = `${EVID}/cat`
const save = (name: string, data: unknown) => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data, null, 1)) }
test.beforeEach(async () => { await flushRateLimits() })

test('CAT-06 catalog at 390: filters in a drawer', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const page = await ctx.newPage()
  await page.goto('/en/courses'); await settle(page)
  const langVisible = await page.getByLabel('Language').first().isVisible().catch(() => false)
  const btn = page.getByRole('button', { name: /filter/i }).first()
  const hasBtn = (await btn.count()) > 0
  if (hasBtn) await btn.click()
  await page.waitForTimeout(600)
  const afterOpen = await page.getByLabel('Language').first().isVisible().catch(() => false)
  await page.screenshot({ path: `${OUT}/cat06-390.png`, fullPage: false })
  save('cat06', { filtersVisibleBeforeOpen: langVisible, filterButton: hasBtn, visibleAfterOpen: afterOpen, dialog: await page.locator('dialog[open], [role=dialog]').count() })
  expect(hasBtn).toBe(true); expect(afterOpen).toBe(true)
})

test('CAT-12 outline icons: preview lessons clickable, paid locked, drafts absent', async ({ page }) => {
  const F = fx()
  // add a draft lesson to C_PAID that must not show
  const ca = await login(P.CA1)
  const n = await call('POST', '/nodes', ca.token, { courseId: F.C_PAID.id, parentId: F.C_PAID.chapterId, nodeType: 'LESSON', title: 'QA DRAFT ONLY LESSON', sortKey: 'z9' })
  await page.goto(`/en/courses/${C.english.slug}`); await settle(page)
  const previewLinks = await page.locator('main a[href*="/preview/"]').evaluateAll((as) => as.map((a) => a.textContent?.trim()))
  const outlineText = await page.locator('main').innerText()
  await page.goto(`/en/courses/${F.C_PAID.slug}`); await settle(page)
  const paidText = await page.locator('main').innerText()
  await page.screenshot({ path: `${OUT}/cat12-outline.png`, fullPage: true })
  save('cat12', { previewLinks, lockMentions: (outlineText.match(/Locked|lock/gi) ?? []).length, draftVisible: paidText.includes('QA DRAFT ONLY LESSON'), draftNode: n.status })
  expect(previewLinks.length).toBeGreaterThanOrEqual(2)
  expect(paidText.includes('QA DRAFT ONLY LESSON')).toBe(false)
})

test('CAT-14 sticky buy bar at 390 and 768; hidden for enrolled', async ({ browser }) => {
  const out: Record<string, unknown> = {}
  for (const w of [390, 768]) for (const who of ['visitor', 'enrolled'] as const) {
    await flushRateLimits()
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 } }); if (who === 'enrolled') await signIn(ctx, P.S2)
    const page = await ctx.newPage(); await page.goto(`/en/courses/${C.english.slug}`); await settle(page)
    await page.mouse.wheel(0, 2500); await page.waitForTimeout(800)
    const visibleBuy = await page.getByRole('link', { name: /^Buy now$/ }).or(page.getByRole('button', { name: /^Buy now$/ })).evaluateAll((els) => els.some((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight && r.width > 0 }))
    await page.screenshot({ path: `${OUT}/cat14-${w}-${who}.png` })
    out[`${w}-${who}`] = { buyInViewportAfterScroll: visibleBuy }
    await ctx.close()
  }
  save('cat14', out)
  expect((out['390-visitor'] as any).buyInViewportAfterScroll).toBe(true)
  expect((out['768-visitor'] as any).buyInViewportAfterScroll).toBe(true)
  expect((out['390-enrolled'] as any).buyInViewportAfterScroll).toBe(false)
})

test('CAT-21 preview signed URL expired → link expired state, refetch, retry', async ({ page }) => {
  const F = fx()
  // make the PDF lesson in C_PAID a free preview
  const ca = await login(P.CA1)
  const nodes = (await call('GET', `/courses/${F.C_PAID.id}/nodes`, ca.token)).body
  const flat: any[] = []; const walk = (a: any[]) => a.forEach((x) => { flat.push(x); walk(x.children ?? []) }); walk(Array.isArray(nodes) ? nodes : nodes.items ?? [])
  const pdf = flat.find((x) => x.id === F.C_PAID.kinds.IMAGE.nodeId)
  const mark = await call('PATCH', `/nodes/${pdf.id}`, ca.token, { lockVersion: pdf.lockVersion, isFreePreview: true })
  let urlCalls = 0; let s3Blocked = 0
  page.on('request', (r) => { if (r.url().includes('/media/') && r.url().includes('/url')) urlCalls++ })
  await page.route('**/edtech-media-local/**', (route) => { s3Blocked++; return route.fulfill({ status: 403, contentType: 'application/xml', body: '<Error><Code>AccessDenied</Code><Message>Request has expired</Message></Error>' }) })
  await page.goto(`/en/courses/${F.C_PAID.slug}/preview/${pdf.id}`); await settle(page); await page.waitForTimeout(4000)
  const text = await page.locator('main').innerText()
  await page.screenshot({ path: `${OUT}/cat21.png`, fullPage: true })
  save('cat21', { markPreview: mark.status, urlCalls, s3Blocked, expiredText: /expired/i.test(text), retryButton: await page.getByRole('button', { name: /retry|try again/i }).count(), text: text.slice(0, 400) })
  expect(urlCalls).toBeGreaterThanOrEqual(2)
  expect(/expired/i.test(text)).toBe(true)
})

test('CAT-24 public page reflects CA price change after revalidate', async ({ page }) => {
  const F = fx(); const ca = await login(P.CA1)
  await page.goto(`/en/courses/${F.C_BN.slug}`); await settle(page)
  const before = (await page.locator('main').innerText()).match(/(BDT|৳)\s?[\d,]+/g)?.join(' | ')
  const s = (await call('GET', `/studio/courses/${F.C_BN.id}`, ca.token)).body
  const newPrice = Number(s.price) === 800 ? 850 : 800
  const p = await call('PATCH', `/courses/${F.C_BN.id}`, ca.token, { lockVersion: s.lockVersion, price: newPrice })
  await page.waitForTimeout(3000)
  await page.reload(); await settle(page)
  const after1 = (await page.locator('main').innerText()).match(/(BDT|৳)\s?[\d,]+/g)?.join(' | ')
  await page.reload(); await settle(page)
  const after2 = (await page.locator('main').innerText()).match(/(BDT|৳)\s?[\d,]+/g)?.join(' | ')
  const cat = await call('GET', `/courses/${F.C_BN.slug}`)
  save('cat24', { before, patch: p.status, newPrice, after1, after2, api: cat.body.price })
  expect(after2).toContain(newPrice.toLocaleString('en-US'))
})
