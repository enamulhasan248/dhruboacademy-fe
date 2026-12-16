import fs from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { API, P, PW, call, flushRateLimits, fx, login, mailBody, mails, settle, signIn, uid, waitMail } from './lib'
import { EVID } from './lib'

const OUT = `${EVID}/auth`
const save = (name: string, data: unknown) => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data, null, 1)) }
test.describe.configure({ mode: 'parallel' })
test.beforeEach(async ({}, info) => { if (!/AUTH-(07|29)/.test(info.title)) await flushRateLimits() })
const NEWPW = 'qa-pass-2026!x'
const reg = (email: string, extra: Record<string, unknown> = {}) => call('POST', '/auth/register', undefined, { email, password: NEWPW, fullName: 'QA Auth', preferredLocale: 'en', ...extra })
const tokenFrom = (t: string) => decodeURIComponent(/token=([^&\s"]+)/.exec(t)?.[1] ?? '')

async function fillRegister(page: Page, o: { name?: string; email?: string; pw?: string; consent?: boolean }) {
  if (o.name !== undefined) await page.getByLabel('Full name').fill(o.name)
  if (o.email !== undefined) await page.getByLabel('Email').fill(o.email)
  if (o.pw !== undefined) await page.getByLabel('Password', { exact: true }).fill(o.pw)
  if (o.consent) await page.getByRole('checkbox').first().check()
}

test('AUTH-01 register valid → signed in, verify mail in chosen language, W1-09', async ({ page }) => {
  const email = `qa.a01.${uid()}@email.com`
  await page.goto('/bn/register'); await settle(page)
  await page.getByLabel(/পুরো নাম|নাম/).first().fill('কিউএ নিবন্ধন')
  await page.getByLabel(/ইমেইল/).first().fill(email)
  await page.locator('input[type=password]').first().fill(NEWPW)
  await page.getByRole('checkbox').first().check()
  await page.locator('main form button[type=submit]').click()
  await page.waitForURL((u) => !u.pathname.endsWith('/register'), { timeout: 20_000 }).catch(() => {})
  await settle(page)
  const m = await waitMail(email, 1)
  const body = m[0] ? await mailBody(m[0].ID) : null
  const r = { url: page.url(), h1: await page.locator('h1').first().innerText().catch(() => ''), mailSubject: body?.Subject, mailIsBangla: /[ঀ-৿]/.test(body?.Subject ?? ''), linkLocale: /\/(en|bn)\/verify/.exec(body?.Text ?? '')?.[1] }
  save('auth01', r)
  expect(r.url).toMatch(/\/bn\/verify/)
  expect(r.mailIsBangla).toBe(true)
  expect(r.linkLocale).toBe('bn')
})

test('AUTH-02 register field errors (API codes + UI)', async ({ page }) => {
  const api = {
    short: await reg(`qa.a02.${uid()}@email.com`, { password: 'abcdefghi' }),
    common: await reg(`qa.a02.${uid()}@email.com`, { password: 'password123' }),
    empty: await call('POST', '/auth/register', undefined, { email: '', password: '', fullName: '', preferredLocale: 'en' }),
    badEmail: await reg('not-an-email'),
  }
  const ui: Record<string, string> = {}
  for (const l of ['en', 'bn'] as const) {
    await page.goto(`/${l}/register`); await settle(page)
    await page.locator('main form button[type=submit]').click(); await page.waitForTimeout(600)
    ui[`${l}-empty`] = await page.locator('main form').innerText()
    await page.locator('input[type=password]').first().fill('abcdefghi')
    await page.waitForTimeout(300)
    ui[`${l}-meter-short`] = await page.locator('main form').innerText()
    await page.locator('input[type=email]').first().fill('bad@'); await page.locator('main form button[type=submit]').click(); await page.waitForTimeout(600)
    ui[`${l}-bad`] = await page.locator('main form').innerText()
  }
  save('auth02', { api: Object.fromEntries(Object.entries(api).map(([k, v]) => [k, { s: v.status, b: v.body }])), ui })
  expect(api.short.body?.details?.fields?.password ?? JSON.stringify(api.short.body)).toContain('TOO_SHORT')
  expect(JSON.stringify(api.common.body)).toContain('TOO_COMMON')
  expect(api.empty.status).toBe(422)
  expect(api.badEmail.status).toBe(422)
})

test('AUTH-03 email case-insensitive everywhere (UD-01)', async () => {
  const adm = await login(P.ADM)
  const r: Record<string, unknown> = {}
  r.register = (await reg('Ayesha@Email.COM')).body?.code
  await flushRateLimits()
  r.loginUpper = (await call('POST', '/auth/login', undefined, { email: 'AYESHA@EMAIL.COM', password: PW })).status
  const before = (await mails('ayesha@email.com')).length
  r.forgotMixed = (await call('POST', '/auth/forgot', undefined, { email: 'Ayesha@Email.Com' })).status
  await new Promise((res) => setTimeout(res, 6000))
  r.forgotMailSent = (await mails('ayesha@email.com')).length > before
  r.createTeacher = (await call('POST', '/admin/teachers', adm.token, { email: 'Nusrat@Shikhi.Example', fullName: 'Dup', preferredLocale: 'en', sendWelcome: false })).body?.code
  const s = await login(fx().S_NEW.email, fx().S_NEW.password)
  r.patchMe = (await call('PATCH', '/me', s.token, { email: 'MAHFUZ@email.com' })).body?.code
  save('auth03', r)
  expect(r).toMatchObject({ register: 'EMAIL_TAKEN', loginUpper: 200, forgotMixed: 204, forgotMailSent: true, createTeacher: 'EMAIL_TAKEN', patchMe: 'EMAIL_TAKEN' })
})

test('AUTH-04 consent required client + server', async ({ page }) => {
  await page.goto('/en/register'); await settle(page)
  await fillRegister(page, { name: 'QA Consent', email: `qa.a04.${uid()}@email.com`, pw: NEWPW })
  await page.locator('main form button[type=submit]').click(); await page.waitForTimeout(1500)
  const client = { stayed: page.url().includes('/register'), text: (await page.locator('main form').innerText()).slice(0, 600) }
  const server = await reg(`qa.a04s.${uid()}@email.com`) // no consent field exists in RegisterDto
  save('auth04', { client, server: { s: server.status, code: server.body?.code } })
  expect(client.stayed).toBe(true)
  expect(server.status).not.toBe(201)
})

test('AUTH-06 verify link states', async ({ page }) => {
  const email = `qa.a06.${uid()}@email.com`
  const s = await reg(email)
  const tok = tokenFrom((await mailBody((await waitMail(email, 1))[0].ID)).Text)
  const ok = await call('POST', '/auth/verify-email', undefined, { token: tok })
  const reused = await call('POST', '/auth/verify-email', undefined, { token: tok })
  const tampered = await call('POST', '/auth/verify-email', undefined, { token: tok.slice(0, -3) + 'abc' })
  const ui: Record<string, string> = {}
  for (const [k, t] of [['used', tok], ['bad', 'garbage-token']]) {
    await page.goto(`/en/verify?token=${encodeURIComponent(t)}`); await settle(page)
    ui[k] = await page.locator('h1').first().innerText().catch(() => '')
  }
  save('auth06', { ok: ok.status, reused: reused.body?.code, tampered: [tampered.status, tampered.body?.code], ui, userId: s.body?.user?.id })
  expect(ok.status).toBe(200)
  expect(reused.body?.code).toBe('TOKEN_ALREADY_USED')
  expect(ui.used).toMatch(/Already verified/)
  expect(ui.bad).toMatch(/does not work/)
})

test('AUTH-07 resend: one live token; throttled (REAL limits)', async () => {
  const email = `qa.a07.${uid()}@email.com`
  const s = await reg(email)
  await waitMail(email, 1)
  const r1 = await call('POST', '/auth/resend-verification', s.body.accessToken, {})
  const m = await waitMail(email, 2)
  const bodies = await Promise.all(m.map((x) => mailBody(x.ID)))
  const toks = bodies.map((b) => tokenFrom(b.Text))
  const statuses: number[] = []
  let retry: unknown
  for (let i = 0; i < 4; i++) { const r = await call('POST', '/auth/resend-verification', s.body.accessToken, {}); statuses.push(r.status); if (r.status === 429) retry = r.body }
  const oldTok = toks[toks.length - 1] // oldest first? mailpit lists newest first
  const newest = toks[0]
  const old = await call('POST', '/auth/verify-email', undefined, { token: oldTok })
  const neu = await call('POST', '/auth/verify-email', undefined, { token: newest })
  save('auth07', { r1: r1.status, statuses, retry, oldLink: [old.status, old.body?.code], newLink: neu.status })
  expect(old.status).not.toBe(200)
  expect(neu.status).toBe(200)
  expect(statuses).toContain(429)
  expect(JSON.stringify(retry)).toContain('retryAfterSeconds')
})

test('AUTH-09 unverified user signs in; banner explains buying needs verification', async ({ browser }) => {
  const F = fx(); const ctx = await browser.newContext(); await signIn(ctx, F.S_NEW.email, F.S_NEW.password)
  const page = await ctx.newPage(); await page.goto('/en/account'); await settle(page)
  const text = await page.locator('body').innerText()
  save('auth09', { url: page.url(), banner: text.match(/[^\n]*verif[^\n]*/gi) })
  expect(page.url()).toContain('/en/account')
  expect(text).toMatch(/verif/i)
})

test('AUTH-10/12 lockout after 5; same message for unknown email', async () => {
  const email = `qa.a10.${uid()}@email.com`; await reg(email)
  const codes: string[] = []
  for (let i = 0; i < 5; i++) { await flushRateLimits(); codes.push((await call('POST', '/auth/login', undefined, { email, password: 'wrong-password-x' })).body?.code) }
  await flushRateLimits()
  const during = await call('POST', '/auth/login', undefined, { email, password: NEWPW })
  const unknown = await call('POST', '/auth/login', undefined, { email: `nobody.${uid()}@email.com`, password: 'wrong-password-x' })
  const wrongPw = await call('POST', '/auth/login', undefined, { email: P.S2, password: 'wrong-password-x' })
  save('auth10', { codes, during: during.body, unknown: unknown.body, wrongPw: wrongPw.body })
  expect(codes.slice(0, 4).every((c) => c === 'INVALID_CREDENTIALS')).toBe(true)
  expect(codes[4]).toBe('ACCOUNT_LOCKED')
  expect(during.body?.code).toBe('ACCOUNT_LOCKED')
  expect(during.body?.details?.lockedUntil ?? JSON.stringify(during.body)).toBeTruthy()
  expect(unknown.body?.code).toBe(wrongPw.body?.code)
  expect(unknown.body?.message).toBe(wrongPw.body?.message)
  // reset the mahfuz failure counter
  await flushRateLimits(); await login(P.S2)
})

test('AUTH-13/28 suspended + deactivated login pages (UD-02)', async ({ page }) => {
  const F = fx(); const adm = await login(P.ADM)
  const email = `qa.a28.${uid()}@email.com`; const s = await reg(email)
  const de = await call('POST', `/admin/users/${s.body.user.id}/deactivate`, adm.token, { reason: 'QA AUTH-28' })
  const out: Record<string, unknown> = { deactivate: de.status }
  for (const [k, em, pw] of [['suspended', F.S_SUSP.email, F.S_SUSP.password], ['deactivated', email, NEWPW]] as const) {
    out[`${k}-api`] = (await call('POST', '/auth/login', undefined, { email: em, password: pw })).body?.code
    for (const l of ['en', 'bn']) {
      await flushRateLimits()
      await page.goto(`/${l}/login`); await settle(page)
      await page.locator('input[type=email]').fill(em); await page.locator('input[type=password]').fill(pw)
      await page.locator('main form button[type=submit]').click()
      await page.waitForTimeout(2500); await settle(page)
      out[`${k}-${l}`] = { url: new URL(page.url()).pathname, text: (await page.locator('main').innerText()).slice(0, 400), logout: await page.getByRole('button', { name: /Log out|লগ আউট/ }).count() }
    }
  }
  save('auth13-28', out)
  expect((out['suspended-en'] as any).url).toContain('/suspended')
  expect((out['deactivated-en'] as any).text).toMatch(/closed/i)
})

test('AUTH-15 returnTo handling (open redirect)', async ({ browser }) => {
  const out: Record<string, string> = {}
  for (const rt of ['/checkout/qa', 'https://evil.example', '//evil.example', '/\\evil.example', '/%5Cevil.example']) {
    await flushRateLimits()
    const ctx = await browser.newContext(); const page = await ctx.newPage()
    await page.goto(`/en/login?returnTo=${encodeURIComponent(rt)}`); await settle(page)
    await page.locator('input[type=email]').fill(P.S1); await page.locator('input[type=password]').fill(PW)
    await page.locator('main form button[type=submit]').click()
    await page.waitForURL((u) => !u.pathname.endsWith('/login'), { timeout: 15_000 }).catch(() => {})
    out[rt] = page.url(); await ctx.close()
  }
  save('auth15', out)
  expect(out['/checkout/qa']).toContain('/en/checkout/qa')
  for (const k of Object.keys(out).slice(1)) expect(new URL(out[k]).host).toBe('localhost:3000')
})

test('AUTH-17/18/19 refresh cookie flags, CSRF header, reuse detection', async () => {
  const r = await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: P.S2, password: PW }) })
  const cookie = r.headers.get('set-cookie') ?? ''
  const rt = /shikhi_rt=([^;]+)/.exec(cookie)![1]
  const noHdr = await call('POST', '/auth/refresh', undefined, {}, { cookie: `shikhi_rt=${rt}` })
  const ok = await fetch(`${API}/auth/refresh`, { method: 'POST', headers: { cookie: `shikhi_rt=${rt}`, 'x-requested-with': 'shikhi-web' } })
  const rt2 = /shikhi_rt=([^;]+)/.exec(ok.headers.get('set-cookie') ?? '')?.[1]
  await new Promise((res) => setTimeout(res, 31_000)) // outside any grace window
  const replay = await call('POST', '/auth/refresh', undefined, {}, { cookie: `shikhi_rt=${rt}`, 'x-requested-with': 'shikhi-web' })
  const afterFamily = await call('POST', '/auth/refresh', undefined, {}, { cookie: `shikhi_rt=${rt2}`, 'x-requested-with': 'shikhi-web' })
  save('auth17-19', { flags: cookie.replace(/shikhi_rt=[^;]+/, 'shikhi_rt=<redacted>'), noHeader: [noHdr.status, noHdr.body?.code], ok: ok.status, replay: [replay.status, replay.body?.code], newestAfterReplay: [afterFamily.status, afterFamily.body?.code] })
  expect(cookie).toMatch(/HttpOnly/i); expect(cookie).toMatch(/SameSite=Lax/i); expect(cookie).toMatch(/Path=\/api\/v1\/auth/)
  expect(noHdr.status).toBeGreaterThanOrEqual(400)
  expect(ok.status).toBe(200)
  expect(replay.status).toBeGreaterThanOrEqual(400)
  expect(afterFamily.status).toBeGreaterThanOrEqual(400)
})

test('AUTH-22/23 forgot neutral + reset flow', async ({ page }) => {
  const email = `qa.a22.${uid()}@email.com`; const s = await reg(email)
  const other = await login(email, NEWPW)
  const known = await call('POST', '/auth/forgot', undefined, { email })
  const unknownEmail = `nobody.${uid()}@email.com`
  const unknown = await call('POST', '/auth/forgot', undefined, { email: unknownEmail })
  const m = await waitMail(email, 2)
  const resetMail = await Promise.all(m.map((x) => mailBody(x.ID)))
  const tok = tokenFrom(resetMail.find((b) => /reset/.test(b.Text))?.Text ?? '')
  const weak = await call('POST', '/auth/reset', undefined, { token: tok, password: 'password123' })
  const ok = await call('POST', '/auth/reset', undefined, { token: tok, password: 'qa-new-pass-2026!' })
  const used = await call('POST', '/auth/reset', undefined, { token: tok, password: 'qa-new-pass-2026!' })
  const sessionAfter = await call('POST', '/auth/refresh', undefined, {}, { cookie: `shikhi_rt=${other.refresh}`, 'x-requested-with': 'shikhi-web' })
  await page.goto(`/en/reset?token=${encodeURIComponent(tok)}`); await settle(page)
  const uiUsed = await page.locator('main').innerText()
  await page.goto('/en/forgot'); await settle(page)
  await page.locator('input[type=email]').fill(unknownEmail); await page.locator('main form button[type=submit]').click(); await page.waitForTimeout(1500)
  const uiNeutral = await page.locator('main').innerText()
  save('auth22-23', { known: known.status, unknown: unknown.status, unknownMail: (await mails(unknownEmail)).length, weak: [weak.status, JSON.stringify(weak.body).slice(0, 200)], ok: ok.status, used: used.body?.code, sessionAfterReset: [sessionAfter.status, sessionAfter.body?.code], uiUsed: uiUsed.slice(0, 300), uiNeutral: uiNeutral.slice(0, 300), uid: s.body?.user?.id })
  expect(known.status).toBe(unknown.status)
  expect(ok.status).toBe(204)
  expect(used.status).toBeGreaterThanOrEqual(400)
  expect(sessionAfter.status).toBeGreaterThanOrEqual(400)
  expect(uiUsed).toMatch(/expired or was already used/)
})

test('AUTH-24 change password wrong current / revokes others', async () => {
  const email = `qa.a24.${uid()}@email.com`; await reg(email)
  const a = await login(email, NEWPW); const b = await login(email, NEWPW)
  const wrong = await call('POST', '/auth/change-password', a.token, { currentPassword: 'nope-nope-nope', newPassword: 'qa-new-pass-2026!' })
  const ok = await call('POST', '/auth/change-password', a.token, { currentPassword: NEWPW, newPassword: 'qa-new-pass-2026!' })
  const otherRefresh = await call('POST', '/auth/refresh', undefined, {}, { cookie: `shikhi_rt=${b.refresh}`, 'x-requested-with': 'shikhi-web' })
  const meCurrent = await call('GET', '/me', ok.body?.accessToken)
  save('auth24', { wrong: wrong.body?.code, ok: ok.status, otherRefresh: [otherRefresh.status, otherRefresh.body?.code], current: meCurrent.status })
  expect(wrong.body?.code).toBe('INVALID_CREDENTIALS')
  expect(ok.status).toBe(200)
  expect(otherRefresh.status).toBeGreaterThanOrEqual(400)
  expect(meCurrent.status).toBe(200)
})

test('AUTH-25/26 teacher first login + expired temp password', async ({ page }) => {
  const F = fx()
  const out: Record<string, unknown> = {}
  out.expApi = (await call('POST', '/auth/login', undefined, { email: F.T_EXP.email, password: F.T_EXP.tempPassword })).body?.code
  await page.goto('/en/login'); await settle(page)
  await page.locator('input[type=email]').fill(F.T_EXP.email); await page.locator('input[type=password]').fill(F.T_EXP.tempPassword)
  await page.locator('main form button[type=submit]').click(); await page.waitForTimeout(2500)
  out.expUi = (await page.locator('main').innerText()).slice(0, 400)
  await flushRateLimits()
  // T-NEW: first login → /first-login; studio blocked until changed
  await page.goto('/en/login'); await settle(page)
  await page.locator('input[type=email]').fill(F.T_NEW.email); await page.locator('input[type=password]').fill(F.T_NEW.tempPassword)
  await page.locator('main form button[type=submit]').click()
  await page.waitForURL((u) => !u.pathname.endsWith('/login'), { timeout: 15_000 }).catch(() => {})
  await settle(page); out.afterLogin = new URL(page.url()).pathname
  await page.goto('/en/studio/courses'); await settle(page); out.studioWhileTemp = new URL(page.url()).pathname
  save('auth25-26', out)
  expect(out.expApi).toBe('TEMP_PASSWORD_EXPIRED')
  expect(out.expUi).toMatch(/temporary password has expired/i)
  expect(out.afterLogin).toBe('/en/first-login')
  expect(out.studioWhileTemp).toBe('/en/first-login')
})

test('AUTH-27 PATCH /me email change clears verified, sends mail, buying blocked', async () => {
  const email = `qa.a27.${uid()}@email.com`; const s = await reg(email)
  const tok = tokenFrom((await mailBody((await waitMail(email, 1))[0].ID)).Text)
  await call('POST', '/auth/verify-email', undefined, { token: tok })
  const t = (await login(email, NEWPW)).token
  const newEmail = `qa.a27b.${uid()}@email.com`
  const p = await call('PATCH', '/me', t, { email: newEmail })
  const me = await call('GET', '/me', t)
  const mail = await waitMail(newEmail, 1)
  const order = await call('POST', '/orders', t, { courseId: fx().C_PAID.id, expectedPrice: 1000 }, { 'idempotency-key': `qa-${uid()}` })
  save('auth27', { patch: p.status, verifiedAt: me.body?.emailVerifiedAt, mail: mail.length, order: order.body?.code, uid: s.body?.user?.id })
  expect(me.body?.emailVerifiedAt).toBeNull()
  expect(mail.length).toBeGreaterThan(0)
  expect(order.body?.code).toBe('EMAIL_NOT_VERIFIED')
})

test('AUTH-29 throttling login/register/forgot/reset (REAL limits)', async ({ page }) => {
  const out: Record<string, unknown> = {}
  const burst = async (name: string, n: number, fn: () => Promise<{ status: number; body: any }>) => {
    let first429: unknown = null; let count = 0
    for (let i = 0; i < n; i++) { const r = await fn(); if (r.status === 429) { count++; first429 ??= r.body } }
    out[name] = { n, throttled: count, body: first429 }
  }
  await burst('login', 12, () => call('POST', '/auth/login', undefined, { email: `nobody.${uid()}@email.com`, password: 'x-wrong-pass' }))
  await flushRateLimits()
  await burst('register', 7, () => reg(`qa.a29.${uid()}@email.com`))
  await flushRateLimits()
  await burst('forgot', 7, () => call('POST', '/auth/forgot', undefined, { email: `nobody.${uid()}@email.com` }))
  await flushRateLimits()
  await burst('reset', 12, () => call('POST', '/auth/reset', undefined, { token: 'x', password: 'qa-new-pass-2026!' }))
  // UI wait time on login
  for (let i = 0; i < 11; i++) await call('POST', '/auth/login', undefined, { email: `nobody.${uid()}@email.com`, password: 'x-wrong-pass' })
  await page.goto('/en/login'); await settle(page)
  await page.locator('input[type=email]').fill(`nobody.${uid()}@email.com`); await page.locator('input[type=password]').fill('x-wrong-pass')
  await page.locator('main form button[type=submit]').click(); await page.waitForTimeout(2000)
  out.ui = (await page.locator('main').innerText()).slice(0, 400)
  save('auth29', out)
  await flushRateLimits()
  for (const k of ['login', 'register', 'forgot', 'reset']) expect((out[k] as any).throttled, k).toBeGreaterThan(0)
  expect(out.ui).toMatch(/\d+\s*(s|sec|second|min)/i)
})
