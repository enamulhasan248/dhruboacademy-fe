import fs from 'node:fs'
import { test, expect } from '@playwright/test'
import { P, PW, call, flushRateLimits, fx, login, mailBody, settle, signIn, uid, waitMail } from './lib'
import { sql } from './lib'
import { EVID } from './lib'

const OUT = `${EVID}/auth`
const save = (name: string, data: unknown) => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data, null, 1)) }
test.beforeEach(async () => { await flushRateLimits() })
const NEWPW = 'qa-pass-2026!x'
const reg = (email: string) => call('POST', '/auth/register', undefined, { email, password: NEWPW, fullName: 'QA Auth2', preferredLocale: 'en' })
const tokenFrom = (t: string) => decodeURIComponent(/token=([^&\s"]+)/.exec(t)?.[1] ?? '')

test('AUTH-05 register after UTM landing → signup_touch_id set (FACEBOOK)', async ({ page }) => {
  const email = `qa.a05.${uid()}@email.com`
  await page.goto('/en?utm_source=facebook&utm_medium=cpc&utm_campaign=qa'); await settle(page); await page.waitForTimeout(1500)
  await page.goto('/en/register'); await settle(page)
  await page.getByLabel('Full name').fill('QA UTM'); await page.getByLabel('Email').fill(email)
  await page.locator('input[type=password]').first().fill(NEWPW); await page.getByRole('checkbox').first().check()
  await page.locator('main form button[type=submit]').click()
  await page.waitForURL(/\/verify/, { timeout: 20_000 }).catch(() => {})
  const row = sql(`select coalesce(t.channel,'NULL'), coalesce(t.utm_source,'NULL') from users u left join attribution_touches t on t.id=u.signup_touch_id where u.email_normalized='${email}'`)
  save('auth05', { email, row })
  expect(row.split('\t')[0]).toBe('FACEBOOK')
})

test('AUTH-06 verify link states (retry) incl. expired + locked', async ({ page }) => {
  test.setTimeout(240_000)
  const email = `qa.a06.${uid()}@email.com`; await reg(email)
  const tok = tokenFrom((await mailBody((await waitMail(email, 1))[0].ID)).Text)
  const ok = await call('POST', '/auth/verify-email', undefined, { token: tok })
  const reused = await call('POST', '/auth/verify-email', undefined, { token: tok })
  const tampered = await call('POST', '/auth/verify-email', undefined, { token: tok.slice(0, -3) + 'abc' })
  // expired: second user, backdate its token (dev DB write approved)
  const e2 = `qa.a06x.${uid()}@email.com`; await reg(e2)
  const tok2 = tokenFrom((await mailBody((await waitMail(e2, 1))[0].ID)).Text)
  sql(`update verification_tokens v join users u on u.id=v.user_id set v.expires_at = utc_timestamp() - interval 1 hour where u.email_normalized='${e2}' and v.consumed_at is null`)
  const expired = await call('POST', '/auth/verify-email', undefined, { token: tok2 })
  // locked: many tampered attempts against a fresh token
  const e3 = `qa.a06l.${uid()}@email.com`; await reg(e3)
  const tok3 = tokenFrom((await mailBody((await waitMail(e3, 1))[0].ID)).Text)
  const lockSeq: string[] = []
  for (let i = 0; i < 8; i++) { await flushRateLimits(); lockSeq.push((await call('POST', '/auth/verify-email', undefined, { token: tok3.slice(0, -2) + String(i).padStart(2, 'x') })).body?.code) }
  const afterLock = await call('POST', '/auth/verify-email', undefined, { token: tok3 })
  const ui: Record<string, string> = {}
  for (const [k, t] of [['used', tok], ['bad', 'garbage-token'], ['expired', tok2]]) {
    await page.goto(`/en/verify?token=${encodeURIComponent(t)}`); await settle(page); await page.waitForTimeout(800)
    ui[k] = (await page.locator('#main').last().innerText().catch(() => '')).slice(0, 200)
  }
  save('auth06', { ok: ok.status, reused: reused.body?.code, tampered: [tampered.status, tampered.body?.code], expired: expired.body?.code, lockSeq, afterLock: afterLock.body?.code ?? afterLock.status, ui })
  expect(ok.status).toBe(200)
  expect(reused.body?.code).toBe('TOKEN_ALREADY_USED')
  expect(expired.body?.code).toBe('TOKEN_EXPIRED')
  expect(ui.used).toMatch(/Already verified/)
  expect(ui.bad).toMatch(/does not work/)
  expect(ui.expired).toMatch(/expired/)
})

test('AUTH-08 change email from W1-09: new address gets link; old link invalid', async () => {
  const email = `qa.a08.${uid()}@email.com`; const s = await reg(email)
  const oldTok = tokenFrom((await mailBody((await waitMail(email, 1))[0].ID)).Text)
  const neu = `qa.a08n.${uid()}@email.com`
  const p = await call('PATCH', '/me', s.body.accessToken, { email: neu })
  const nm = await waitMail(neu, 1, 90_000)
  const oldUse = await call('POST', '/auth/verify-email', undefined, { token: oldTok })
  const newUse = await call('POST', '/auth/verify-email', undefined, { token: tokenFrom((await mailBody(nm[0].ID)).Text) })
  save('auth08', { patch: p.status, newMail: nm.length, oldLink: [oldUse.status, oldUse.body?.code], newLink: newUse.status })
  expect(nm.length).toBe(1); expect(oldUse.status).not.toBe(200); expect(newUse.status).toBe(200)
})

test('AUTH-11 lockout honours max_login_failures setting', async () => {
  const adm = await login(P.ADM)
  const set = (v: number) => call('PATCH', '/admin/settings/max_login_failures', adm.token, { value: v, reason: 'QA AUTH-11' })
  const s1 = await set(3)
  const email = `qa.a11.${uid()}@email.com`; await reg(email)
  const codes: string[] = []
  for (let i = 0; i < 3; i++) { await flushRateLimits(); codes.push((await call('POST', '/auth/login', undefined, { email, password: 'wrong-wrong-x' })).body?.code) }
  const s2 = await set(5)
  save('auth11', { set3: s1.status, codes, restore: s2.status })
  expect(codes).toEqual(['INVALID_CREDENTIALS', 'INVALID_CREDENTIALS', 'ACCOUNT_LOCKED'])
  expect(s2.status).toBe(200)
})

test('AUTH-13 suspended login page (en retry)', async ({ page }) => {
  const F = fx(); const out: Record<string, unknown> = {}
  for (const l of ['en', 'bn']) {
    await flushRateLimits()
    await page.goto(`/${l}/login`); await settle(page)
    await page.locator('input[type=email]').fill(F.S_SUSP.email); await page.locator('input[type=password]').fill(F.S_SUSP.password)
    await page.locator('main form button[type=submit]').click()
    await page.waitForURL(/suspended/, { timeout: 15_000 }).catch(() => {}); await settle(page)
    out[l] = { url: new URL(page.url()).pathname, text: (await page.locator('main').innerText()).slice(0, 300) }
  }
  save('auth13', out)
  expect((out.en as any).url).toBe('/en/suspended'); expect((out.bn as any).url).toBe('/bn/suspended')
  expect((out.en as any).text).toMatch(/support@shikhi\.example/)
})

test('AUTH-14 suspended while signed in → sessions revoked, W1-14/login', async ({ browser }) => {
  const adm = await login(P.ADM)
  const email = `qa.a14.${uid()}@email.com`; const s = await reg(email)
  const ctx = await browser.newContext(); await signIn(ctx, email, NEWPW)
  const page = await ctx.newPage(); await page.goto('/en/account'); await settle(page)
  const before = new URL(page.url()).pathname
  await call('POST', `/admin/users/${s.body.user.id}/suspend`, adm.token, { reason: 'QA AUTH-14' })
  const api = await call('GET', '/me', s.body.accessToken)
  await page.getByRole('link', { name: /^Orders$/ }).first().click().catch(() => {})
  await page.waitForTimeout(3000); await settle(page)
  const afterClick = new URL(page.url()).pathname
  await page.goto('/en/account/orders'); await settle(page)
  save('auth14', { before, apiAfterSuspend: [api.status, api.body?.code], afterClick, afterReload: new URL(page.url()).pathname, text: (await page.locator('body').innerText()).slice(0, 300) })
  expect(api.status).toBeGreaterThanOrEqual(401)
  expect(new URL(page.url()).pathname).toMatch(/\/(suspended|login)$/)
})

test('AUTH-16 expired access token → one silent refresh, no visible error', async ({ browser }) => {
  const ctx = await browser.newContext(); await signIn(ctx, P.S2)
  const page = await ctx.newPage(); await page.goto('/en/account'); await settle(page)
  let refreshes = 0; let forced = false
  page.on('request', (r) => { if (r.url().endsWith('/auth/refresh')) refreshes++ })
  await page.route('**/api/v1/me/orders**', async (route) => {
    if (!forced) { forced = true; return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ code: 'UNAUTHORIZED', message: 'UNAUTHORIZED' }) }) }
    return route.continue()
  })
  await page.getByRole('link', { name: /^Orders$/ }).first().click(); await page.waitForTimeout(3000); await settle(page)
  const text = await page.locator('main').innerText()
  save('auth16', { forced, refreshes, url: new URL(page.url()).pathname, errorShown: /something went wrong|please log in/i.test(text), text: text.slice(0, 300) })
  expect(refreshes).toBe(1)
  expect(new URL(page.url()).pathname).toBe('/en/account/orders')
  expect(/something went wrong|please log in/i.test(text)).toBe(false)
})

test('AUTH-20 refresh fails → login with returnTo, no loop', async ({ browser }) => {
  const ctx = await browser.newContext(); await signIn(ctx, P.S2)
  const page = await ctx.newPage(); let refreshes = 0
  await page.route('**/api/v1/auth/refresh', (r) => { refreshes++; return r.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ code: 'SESSION_EXPIRED', message: 'SESSION_EXPIRED' }) }) })
  await page.goto('/en/account/orders'); await settle(page); await page.waitForTimeout(3000)
  save('auth20', { url: page.url(), refreshes })
  expect(new URL(page.url()).pathname).toBe('/en/login')
  expect(new URL(page.url()).searchParams.get('returnTo')).toBe('/account/orders')
  expect(refreshes).toBeLessThanOrEqual(2)
})

test('AUTH-21/30 logout clears cookie; back button; other tab logged out', async ({ browser }) => {
  const ctx = await browser.newContext(); await signIn(ctx, P.S2)
  const a = await ctx.newPage(); await a.goto('/en/account/orders'); await settle(a)
  const b = await ctx.newPage(); await b.goto('/en/account'); await settle(b)
  await a.getByRole('button', { name: 'Account menu' }).first().click()
  await a.getByRole('button', { name: 'Log out' }).click(); await a.waitForTimeout(2000); await settle(a)
  const cookies = (await ctx.cookies()).filter((c) => c.name === 'shikhi_rt')
  await a.goBack(); await a.waitForTimeout(2000); await settle(a)
  const backText = await a.locator('body').innerText()
  await b.getByRole('link', { name: /^Orders$/ }).first().click(); await b.waitForTimeout(3000); await settle(b)
  const bText = await b.locator('body').innerText()
  save('auth21-30', { cookieAfterLogout: cookies.length, backUrl: a.url(), backShowsOrders: /ORD-2026/.test(backText), otherTabUrl: b.url(), otherTabShowsOrders: /ORD-2026/.test(bText) })
  expect(cookies.length).toBe(0)
  expect(/ORD-2026/.test(backText)).toBe(false)
  expect(new URL(b.url()).pathname).toMatch(/\/login$/)
})

test('AUTH-23 reset page: used link shows expired/used state on submit', async ({ page }) => {
  const email = `qa.a23.${uid()}@email.com`; await reg(email)
  await call('POST', '/auth/forgot', undefined, { email })
  const m = await waitMail(email, 2); const bodies = await Promise.all(m.map((x) => mailBody(x.ID)))
  const tok = tokenFrom(bodies.find((b) => /reset/.test(b.Text))!.Text)
  await call('POST', '/auth/reset', undefined, { token: tok, password: 'qa-new-pass-2026!' })
  await page.goto(`/en/reset?token=${encodeURIComponent(tok)}`); await settle(page)
  const onOpen = await page.locator('main').innerText()
  const pw = page.locator('input[type=password]')
  await pw.nth(0).fill('qa-other-pass-2026!'); await pw.nth(1).fill('qa-other-pass-2026!')
  await page.locator('main form button[type=submit]').click(); await page.waitForTimeout(2000)
  const afterSubmit = await page.locator('main').innerText()
  await page.goto(`/en/reset?token=${encodeURIComponent(tok)}`); await settle(page)
  await pw.nth(0).fill('qa-other-pass-2026!'); await pw.nth(1).fill('qa-mismatch-pass-26!')
  await page.locator('main form button[type=submit]').click(); await page.waitForTimeout(800)
  const mismatch = await page.locator('main').innerText()
  save('auth23', { onOpen: onOpen.slice(0, 200), afterSubmit: afterSubmit.slice(0, 300), mismatch: mismatch.slice(0, 300) })
  expect(afterSubmit).toMatch(/expired or was already used/)
  expect(mismatch).toMatch(/do not match/)
})
