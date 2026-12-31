import net from 'node:net'
import { execFileSync } from 'node:child_process'
import { expect, type BrowserContext, type Page } from '@playwright/test'

/** Evidence lives outside apps/web so next dev does not recompile on every write. */
export const EVID = require('node:path').resolve(__dirname, '../../../Agentic_AI_Docs/QA/evidence')
export const API = process.env.API_URL ?? 'http://localhost:4000/api/v1'
export const PW = 'shikhi-demo-2026'
/** Students and staff log in on separate sites (D-066). All staff in these tests are @shikhi.example. */
export const WEB = process.env.WEB_URL ?? 'http://localhost:3000'
export const STAFF_WEB = process.env.STAFF_URL ?? 'http://staff.localhost:3000'
export const siteOf = (email: string) => (email.endsWith('@shikhi.example') ? STAFF_WEB : WEB)

export const P = {
  ADM: 'admin@shikhi.example',
  CA1: 'nusrat@shikhi.example', // CA of spoken-english-foundations + digital-marketing-basics
  T1: 'rafiq@shikhi.example', // plain teacher on spoken-english-foundations, CA of python-for-beginners
  T2: 'tanvir@shikhi.example', // CA of "course" (bn) only
  S1: 'ayesha@email.com',
  S2: 'mahfuz@email.com',
} as const

export const C = {
  english: { id: '01a2381c-7b8f-75d8-a941-f62339e7ddc0', slug: 'spoken-english-foundations' },
  python: { id: '01a2381c-971e-77cb-a5b4-a8d44ccd29f9', slug: 'python-for-beginners' },
  bn: { id: '01a2381c-8ec6-71fc-a9d6-ab26255fa3f4', slug: 'course' },
  draft: { id: '01a2381c-ac16-753f-86ce-d7d32e010822', slug: 'web-design-with-html-css' },
}

/** Rate-limit counters live in Redis db 0 as rl:*; plan ENV-8 option (a) clears them between tests. */
export function flushRateLimits(): Promise<void> {
  const cmd = `for _,k in ipairs(redis.call('keys','rl:*')) do redis.call('del',k) end return 1`
  const resp = `*3\r\n$4\r\nEVAL\r\n$${Buffer.byteLength(cmd)}\r\n${cmd}\r\n$1\r\n0\r\n`
  return new Promise((res, rej) => {
    const s = net.connect(6380, '127.0.0.1', () => s.write(resp))
    s.once('data', () => (s.end(), res()))
    s.once('error', rej)
  })
}

export type Session = { token: string; refresh: string; user: { id: string; role: string; email: string } & Record<string, unknown> }

export async function login(email: string, password = PW): Promise<Session> {
  const r = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: siteOf(email) },
    body: JSON.stringify({ email, password }),
  })
  if (!r.ok) throw new Error(`login ${email}: ${r.status} ${await r.text()}`)
  const body = await r.json()
  const refresh = /shikhi_rt=([^;]+)/.exec(r.headers.get('set-cookie') ?? '')?.[1] ?? ''
  return { token: body.accessToken, refresh, user: body.user }
}

export type Res = { status: number; body: any; headers: Headers }
export async function call(method: string, path: string, token?: string, body?: unknown, extra: Record<string, string> = {}): Promise<Res> {
  return callOnce(method, path, token, body, extra)
}
export async function callOnce(method: string, path: string, token?: string, body?: unknown, extra: Record<string, string> = {}): Promise<Res> {
  const r = await fetch(API + path, {
    method,
    headers: {
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...extra,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  })
  const text = await r.text()
  let parsed: unknown = text
  try { parsed = JSON.parse(text) } catch { /* non-JSON */ }
  return { status: r.status, body: parsed, headers: r.headers }
}

/** Signed-in browser context: the web restores the session from the refresh cookie on load. Staff pages open on the staff site. */
export async function signIn(ctx: BrowserContext, email: string, password = PW): Promise<Session> {
  const s = await login(email, password)
  const site = siteOf(email)
  await ctx.addCookies([{ name: 'shikhi_rt', value: s.refresh, domain: new URL(site).hostname, path: '/api/v1/auth', httpOnly: true, secure: true, sameSite: 'Lax' }])
  if (site === STAFF_WEB) {
    const newPage = ctx.newPage.bind(ctx)
    ctx.newPage = async () => {
      const page = await newPage()
      const goto = page.goto.bind(page)
      page.goto = (url, o) => goto(new URL(url, site).href, o)
      return page
    }
  }
  return s
}

export const NOT_FOUND = { en: 'We could not find that page.', bn: 'পৃষ্ঠাটি খুঁজে পাওয়া যায়নি।' }

/** Waits for the client gates to settle, then tells whether the ordinary 404 page is shown. */
/** Page settled: loaded, no shimmer skeleton left, an h1 or a redirect done (pages poll, so no networkidle). */
export async function settle(page: Page, timeout = 12_000) {
  await page.waitForLoadState('load', { timeout }).catch(() => {})
  await page
    .waitForFunction(() => !document.querySelector('.animate-shimmer') && !!document.querySelector('h1'), undefined, { timeout, polling: 250 })
    .catch(() => {})
  await page.waitForTimeout(250)
}
export async function shows404(page: Page, locale: 'en' | 'bn') {
  await settle(page)
  return (await page.getByRole('heading', { level: 1, name: NOT_FOUND[locale] }).count()) > 0
}
export { expect }

// ---- Mailpit (ENV-6) ----
export const MAILPIT = 'http://localhost:8025/api/v1'
export type Mail = { ID: string; Subject: string; To: { Address: string }[]; Created: string }
export async function mails(to: string): Promise<Mail[]> {
  const r = await (await fetch(`${MAILPIT}/search?query=${encodeURIComponent(`to:"${to}"`)}&limit=50`)).json()
  return r.messages ?? []
}
export async function mailBody(id: string): Promise<{ Text: string; HTML: string; Subject: string }> {
  return (await fetch(`${MAILPIT}/message/${id}`)).json()
}
/** Waits for the n-th mail to an address (the worker sends from the outbox). */
export async function waitMail(to: string, n = 1, timeoutMs = 30_000): Promise<Mail[]> {
  const end = Date.now() + timeoutMs
  for (;;) {
    const m = await mails(to)
    if (m.length >= n || Date.now() > end) return m
    await new Promise((r) => setTimeout(r, 1000))
  }
}
export const linkIn = (text: string, re: RegExp) => text.match(re)?.[0] ?? null

// ---- fixtures written by fixtures.e2e.ts ----
export function fx(): Record<string, any> {
  return JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, 'results', 'fixtures.json'), 'utf8'))
}
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

/** Uploads a file through the real presigned flow and completes it. */
export async function upload(token: string, courseId: string | null, kind: string, filename: string, mimeType: string, bytes: Buffer, path = '/media/uploads') {
  const c = await call('POST', path, token, courseId ? { courseId, kind, filename, mimeType, sizeBytes: bytes.length } : { filename, mimeType, sizeBytes: bytes.length })
  if (c.status >= 300) return { create: c }
  const post = c.body.upload?.post ?? c.body.upload
  const form = new FormData()
  for (const [k, v] of Object.entries<string>(post.fields ?? {})) form.append(k, v)
  form.append('file', new Blob([new Uint8Array(bytes)], { type: mimeType }), filename)
  const s3 = await fetch(post.url, { method: 'POST', body: form })
  const done = await call('POST', `${path}/${c.body.assetId}/complete`, token, {})
  return { create: c, s3: s3.status, done, assetId: c.body.assetId as string }
}

/** SQL on the dev DB (docker exec). */
export function sql(q: string): string {
  return execFileSync('docker', ['exec', 'zahidedtechplatformproject-mysql-1', 'sh', '-c', `mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -N -B edtech -e "${q.replace(/"/g, '\\"')}" 2>&1 | grep -v Warning`], { encoding: 'utf8' }).trim()
}
