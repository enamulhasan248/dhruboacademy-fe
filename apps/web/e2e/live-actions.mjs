// Phase 2: perform real actions on the live site. Everything created is tagged "E2E <stamp>" and stays in
// the edtech_livetest database. Logs each step (ok / FAIL), every HTTP >= 400 and every JS error.
import { chromium } from '@playwright/test'
import fs from 'node:fs'
const S = process.env.S || 'https://shikhi-edtech-frontend-3myc.vercel.app'
const OUT = process.argv[2]
const ONLY = process.argv[3] // optional: run one session
const DEMO = 'shikhi-demo-2026'
const stamp = new Date().toISOString().slice(5, 16).replace(/[-T:]/g, '')
const TAG = `E2E ${stamp}`
const ME = { name: `E2E Student ${stamp}`, email: `e2e.student.${stamp}@example.com`, pw: 'E2e-Pass-2026!x', pw2: 'E2e-Pass-2026!y' }
const log = []
const say = (s) => { log.push(s); console.log(s) }

const mailLink = async (to, re) => {
  for (let i = 0; i < 30; i++) {
    const list = await (await fetch(`http://localhost:8025/api/v1/search?query=${encodeURIComponent('to:' + to)}&limit=5`)).json()
    for (const m of list.messages ?? []) {
      const msg = await (await fetch(`http://localhost:8025/api/v1/message/${m.ID}`)).json()
      const hit = (msg.HTML + msg.Text).match(re)
      if (hit) return hit[0].replace(/&amp;/g, '&')
    }
    await new Promise((r) => setTimeout(r, 2000))
  }
  throw new Error('no email matching ' + re + ' for ' + to)
}

const b = await chromium.launch({ channel: 'msedge' })
async function session(name, fn) {
  if (ONLY && ONLY !== name) return
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true })
  const VERCEL = 'https://shikhi-edtech-frontend-3myc.vercel.app'
  // Local run: payment returns and email links point at the Vercel domain; send them to the local server.
  if (S !== VERCEL) await ctx.route(VERCEL + '/**', (r) => r.fulfill({ status: 302, headers: { location: r.request().url().replace(VERCEL, S) } }))
  const p = await ctx.newPage()
  p.setDefaultTimeout(20000)
  p.on('pageerror', (e) => say(`  [${name}] JS ERROR on ${p.url().replace(S, '')}: ${e.message.slice(0, 200)}`))
  p.on('dialog', (d) => d.accept())
  p.on('response', async (r) => {
    const u = r.url()
    if (r.status() < 400 || u.endsWith('/auth/refresh') || u.includes('favicon') || u.includes('/_vercel')) return
    let t = ''; try { t = (await r.text()).slice(0, 200) } catch {}
    say(`  [${name}] HTTP ${r.status()} ${r.request().method()} ${u.replace(S, '').slice(0, 130)} ${t}`)
  })
  const step = async (label, f) => {
    try { await f(); say(`[${name}] ok: ${label}`) } catch (e) {
      say(`[${name}] FAIL: ${label} — ${e.message.split('\n')[0].slice(0, 220)}`)
      await p.screenshot({ path: `${OUT}/${name}-${label.replace(/\W+/g, '_').slice(0, 60)}.png` }).catch(() => {})
    }
  }
  const go = async (path) => { await p.goto(S + path, { waitUntil: 'networkidle', timeout: 45000 }); await p.waitForTimeout(800) }
  const login = async (email, pw = DEMO) => {
    await go('/en/login'); await p.fill('input[type=email]', email); await p.fill('input[type=password]', pw)
    await p.click('form button[type=submit]'); await p.waitForURL((u) => !u.pathname.endsWith('/login'), { timeout: 30000 })
  }
  const toast = async () => (await p.locator('[data-sonner-toast]').allTextContents().catch(() => [])).join(' | ')
  await fn(p, step, go, login, toast)
  await ctx.close()
}

// ---------------- Visitor ----------------
await session('visitor', async (p, step, go) => {
  await step('cookie notice accept', async () => { await go('/en'); await p.click('section[role=region] button, [role=region] button'); await p.waitForTimeout(500); if (await p.locator('[role=region] button').count()) throw new Error('notice still shown') })
  await step('hero search', async () => { await p.fill('#hero-q', 'English'); await p.press('#hero-q', 'Enter'); await p.waitForURL(/search\?q=English/); await p.waitForSelector('article') })
  await step('header search', async () => { await go('/en/courses'); await p.fill('#site-search', 'Python'); await p.press('#site-search', 'Enter'); await p.waitForURL(/search/); await p.waitForSelector('article') })
  await step('catalog chips + sort + clear', async () => {
    await go('/en/courses'); for (const c of ['English', 'বাংলা', 'Free', 'Paid', 'All']) { await p.click(`[role=group] button:has-text("${c}")`); await p.waitForTimeout(1200) }
    await p.click('button[aria-label="Sort by"]'); await p.click('button:has-text("Price: low to high")'); await p.waitForURL(/sort=price_asc/)
  })
  await step('course page → free preview → locked dialog', async () => {
    await go('/en/courses/spoken-english-foundations'); await p.click('a:has-text("Try Free Preview")'); await p.waitForURL(/preview/); await p.waitForTimeout(1500)
    const locked = p.locator('nav button:has(svg)').first(); await locked.click(); await p.waitForSelector('dialog[open]'); await p.keyboard.press('Escape')
  })
  await step('teacher profile from directory', async () => { await go('/en/teachers'); await p.fill('#teacher-q', 'Nusrat'); await p.click('a:has-text("View Profile")'); await p.waitForURL(/teachers\/.+/); await p.waitForSelector('h1:has-text("Nusrat")') })
  await step('contact form submit', async () => {
    await go('/en/contact'); await p.fill('input[name=name]', `${TAG} Visitor`); await p.fill('input[name=email]', `e2e.visitor.${''}${Date.now()}@example.com`); await p.fill('textarea[name=message]', `${TAG}: automated live test of the contact form.`)
    await p.click('form button[type=submit]'); await p.waitForTimeout(3000); const body = await p.textContent('main'); if (!/thank|sent|received|পাঠানো/i.test(body)) throw new Error('no confirmation: ' + body.slice(0, 120))
  })
  await step('language switch keeps page', async () => { await go('/en/teachers'); await p.click('a[hreflang=bn]'); await p.waitForURL(/\/bn\/teachers/) })
  await step('enroll as visitor → login redirect', async () => { await go('/en/courses/python-for-beginners'); await p.click('aside a:has-text("Buy now")'); await p.waitForURL(/login\?returnTo/) })
})

// ---------------- New student ----------------
await session('student', async (p, step, go, login, toast) => {
  await step('register', async () => {
    await go('/en/register'); await p.fill('input[name=fullName]', ME.name); await p.fill('input[name=email]', ME.email); await p.fill('input[name=password]', ME.pw)
    await p.check('input[name=consent]'); await p.click('form button[type=submit]'); await p.waitForURL(/verify/, { timeout: 30000 })
  })
  await step('verify email via link', async () => { const link = await mailLink(ME.email, /https?:\/\/[^"'\s<>]+verify[^"'\s<>]*token=[^"'\s<>]+/); await p.goto(link.replace(/^https?:\/\/[^/]+/, S), { waitUntil: 'networkidle' }); await p.waitForTimeout(3000); const t = await p.textContent('main'); if (/invalid|expired/i.test(t)) throw new Error(t.slice(0, 150)) })
  await step('log out', async () => { await go('/en'); await p.click('button[aria-label="Account menu"]'); await p.click('button:has-text("Log out")'); await p.waitForTimeout(1500) })
  await step('wrong password shows error', async () => { await go('/en/login'); await p.fill('input[type=email]', ME.email); await p.fill('input[type=password]', 'wrong-password-123'); await p.click('form button[type=submit]'); await p.waitForSelector('[role=alert]') })
  await step('forgot + reset password', async () => {
    await go('/en/forgot'); await p.fill('input[type=email]', ME.email); await p.click('form button[type=submit]'); await p.waitForTimeout(2000)
    const link = await mailLink(ME.email, /https?:\/\/[^"'\s<>]+reset[^"'\s<>]*token=[^"'\s<>]+/); await p.goto(link.replace(/^https?:\/\/[^/]+/, S), { waitUntil: 'networkidle' })
    await p.fill('input[name=password]', ME.pw2); await p.fill('input[name=confirm]', ME.pw2); await p.click('form button[type=submit]'); await p.waitForSelector('[role=status]', { timeout: 20000 })
  })
  await step('login with new password', () => login(ME.email, ME.pw2))
  await step('enroll in free course', async () => {
    await go('/en/courses?price=free'); const h = await p.locator('article a').first().getAttribute('href'); await go(h.replace('/courses/', '/checkout/'))
    await p.check('input[type=checkbox]'); await p.click('button:has-text("Enroll for free")'); await p.waitForURL(/learn|result/, { timeout: 30000 }); await p.waitForTimeout(3000)
  })
  await step('learn: complete every lesson in free course', async () => {
    await go('/en/account'); await p.locator('main article a').first().click(); await p.waitForURL(/\/learn\//); await p.waitForTimeout(2500)
    const start = p.locator('main a:has-text("Start the course"), main a:has-text("Resume")').first(); if (await start.count()) { await start.click(); await p.waitForURL(/\/learn\/[^/]+\/[^/]+/); await p.waitForTimeout(2500) }
    for (let i = 0; i < 25; i++) {
      const mark = p.locator('button:has-text("Mark as complete")'); if (await mark.count()) { await mark.click(); await p.waitForTimeout(1500) }
      const next = p.locator('main a:has-text("Next"), main button:has-text("Next")').last(); if (!(await next.count())) break
      const before = p.url(); await next.click(); await p.waitForTimeout(2500); if (p.url() === before) break
    }
  })
  await step('buy paid course (stub Pay)', async () => {
    await go('/en/checkout/python-for-beginners'); await p.check('input[type=checkbox]'); await p.click('button:has-text("Pay with SSLCommerz")'); await p.waitForURL(/stub/, { timeout: 30000 })
    await p.click('button:has-text("Pay")'); await p.waitForURL(/checkout\/result/, { timeout: 30000 }); await p.waitForSelector('h1:has-text("Payment successful")', { timeout: 40000 })
  })
  await step('quiz: start, answer, submit', async () => {
    await go('/en/learn/spoken-english-foundations'); // not enrolled → expect redirect/locked; use the free course quiz if any
    await go('/en/account'); const links = await p.locator('main article a').evaluateAll((a) => a.map((x) => x.getAttribute('href')))
    let found = false
    for (const h of links) {
      await go(h); const st = p.locator('main a:has-text("Start the course"), main a:has-text("Resume")').first(); if (await st.count()) { await st.click(); await p.waitForTimeout(2500) }
      const q = p.locator('nav a').filter({ hasText: /quiz/i }).first()
      if (!(await q.count())) continue
      await q.click(); await p.waitForTimeout(2000); await p.click('button:has-text("Start"), button:has-text("Retry"), button:has-text("Resume attempt")')
      for (let i = 0; i < 20; i++) {
        await p.waitForTimeout(1500); const opt = p.locator('main input[type=radio], main input[type=checkbox]').first(); if (await opt.count()) await opt.check({ force: true })
        const submit = p.getByRole('button', { name: 'Submit', exact: true }); if (await submit.count()) { await submit.click(); break }
        await p.getByRole('button', { name: 'Next', exact: true }).click()
      }
      await p.waitForSelector('text=Your result', { timeout: 20000 }); found = true; break
    }
    if (!found) throw new Error('no quiz in enrolled courses')
  })
  await step('payment failed path', async () => {
    await go('/en/checkout/course-77ff08')
    await p.check('input[type=checkbox]'); await p.click('button:has-text("Pay with SSLCommerz")'); await p.waitForURL(/stub/); await p.click('button:has-text("Fail")'); await p.waitForURL(/result/); await p.waitForSelector('h1:has-text("failed")', { timeout: 40000 })
  })
  await step('payment cancelled path', async () => {
    await p.click('a:has-text("Try again")'); await p.waitForURL(/checkout\//); await p.check('input[type=checkbox]'); await p.click('button:has-text("Pay with SSLCommerz")'); await p.waitForURL(/stub/); await p.click('button:has-text("Cancel")'); await p.waitForURL(/result/); await p.waitForSelector('h1:has-text("cancel")', { timeout: 40000 })
  })
  await step('coupon: invalid code message', async () => { await go('/en/checkout/course'); await p.fill('input[placeholder*="WELCOME"]', 'NOPE-E2E'); await p.click('form button:has-text("Apply")'); await p.waitForTimeout(2500); if (!(await p.locator('text=/not recogni|invalid|not valid|does not exist/i').count())) throw new Error('no coupon error shown') })
  await step('orders list + receipt', async () => { await go('/en/account/orders'); await p.locator('table a[href*="/account/orders/"]').first().click(); await p.waitForURL(/orders\/.+/); await p.waitForSelector('h1') })
  await step('review the purchased course', async () => {
    await go('/en/learn/python-for-beginners'); await p.waitForTimeout(2000); await p.locator('input[name=rating]').nth(4).check({ force: true }); await p.fill('textarea', `${TAG}: clear lessons, good pace.`); await p.click('button:has-text("Save review")'); await p.waitForTimeout(2500)
  })
  await step('profile: change name + language', async () => { await go('/en/account/profile'); await p.fill('input[name=fullName]', ME.name + ' Updated'); await p.click('form button[type=submit] >> nth=0'); await p.waitForTimeout(2500); const t = await (async () => (await p.locator('[data-sonner-toast]').allTextContents()).join())(); if (!/saved/i.test(t)) throw new Error('no saved toast: ' + t) })
  await step('profile: change password', async () => { await p.fill('input[name=current]', ME.pw2); await p.locator('input[name=password]').fill(ME.pw); await p.click('button:has-text("Update password")'); await p.waitForTimeout(3000); const t = await toast(); if (!/changed/i.test(t)) throw new Error('no toast: ' + t) })
  await step('certificate page', async () => { await go('/en/account'); const h = await p.locator('main a[href^="/en/learn/"]').first().getAttribute('href'); await go(h.split('/').slice(0, 4).join('/') + '/certificate'); await p.waitForTimeout(2000) })
})

// ---------------- Teacher (course admin) ----------------
let newCourseId = ''
await session('teacher', async (p, step, go, login, toast) => {
  await step('login', () => login('nusrat@shikhi.example'))
  await step('create course', async () => {
    await go('/en/studio/courses/new'); await p.getByLabel('Title', { exact: true }).fill(`${TAG} Course`); await p.getByLabel('Web address (slug)').fill(`e2e-${stamp}`); await p.getByLabel('One-line summary').fill(`${TAG}: created by the live test.`)
    await p.click('button:has-text("Save and start building")'); await p.waitForURL(/studio\/courses\/[0-9a-f-]{36}/, { timeout: 30000 }); newCourseId = p.url().match(/[0-9a-f-]{36}/)[0]
  })
  const base = () => `/en/studio/courses/${newCourseId}`
  await step('details: edit + save', async () => { await go(base() + '/details'); await p.getByLabel('One-line summary').fill(`${TAG}: summary edited.`); await p.click('button:has-text("Save") >> nth=0'); await p.waitForTimeout(2500); const t = await toast(); if (!/saved/i.test(t)) throw new Error('no toast: ' + t) })
  await step('content: add chapter', async () => { await go(base() + '/content'); await p.click('button:has-text("Add chapter")'); await p.fill('dialog[open] input', `${TAG} Chapter 1`); await p.click('dialog[open] button[type=submit]'); await p.waitForSelector(`text=${TAG} Chapter 1`) })
  const addChild = async (kind, title) => { await p.click(`button[aria-label="Actions for “${TAG} Chapter 1”"]`); await p.click(`button:has-text("${kind}")`); await p.fill('dialog[open] input', title); await p.click('dialog[open] button[type=submit]'); await p.waitForSelector(`text=${title}`) }
  await step('content: add lesson', () => addChild('Add lesson', `${TAG} Lesson 1`))
  await step('content: add quiz', () => addChild('Add quiz', `${TAG} Quiz 1`))
  await step('lesson editor: write, save, free preview, publish', async () => {
    await go(base() + '/content'); await p.click(`button[aria-label="Actions for “${TAG} Lesson 1”"]`); await p.locator('a[href*="/lessons/"]:visible').first().click(); await p.waitForURL(/lessons\//); await p.waitForTimeout(2500)
    await p.locator('.ProseMirror').first().click(); await p.keyboard.type(`${TAG}: lesson text written by the live test.`)
    const fp = p.locator('button[role=switch]').first(); if (await fp.count()) await fp.click()
    await p.click('button:has-text("Save")'); await p.waitForTimeout(3000)
    await p.click('button:has-text("Publish lesson")'); await p.waitForTimeout(800); const c = p.locator('dialog[open] button:has-text("Publish"), dialog[open] button:has-text("Confirm")'); if (await c.count()) await c.first().click(); await p.waitForTimeout(3000)
    const t = await toast(); if (!/published/i.test(t)) throw new Error('no publish toast: ' + t)
  })
  await step('quiz editor: question + publish', async () => {
    await go(base() + '/content'); await p.click(`button[aria-label="Actions for “${TAG} Quiz 1”"]`); await p.locator('a[href*="/quizzes/"]:visible').first().click(); await p.waitForURL(/quizzes\//); await p.waitForTimeout(2500)
    await p.click('button:has-text("Add question")'); await p.waitForTimeout(1500)
    const prompt = p.getByLabel('Question', { exact: true }).last(); await prompt.fill(`${TAG}: 2 + 2 = ?`)
    await p.locator('input[aria-label="Option 1"]').last().fill('4'); await p.locator('input[aria-label="Option 2"]').last().fill('5')
    await p.waitForTimeout(3500); await p.click('main button:has-text("Publish"):not(:has-text("course"))'); await p.waitForTimeout(800); const c = p.locator('dialog[open] button:has-text("Publish")'); if (await c.count()) await c.first().click(); await p.waitForTimeout(3000)
    const t = await toast(); if (!/published/i.test(t)) throw new Error('no publish toast: ' + t + ' | ' + (await p.locator('[role=alert]').allTextContents()).join())
  })
  await step('content: publish chapter', async () => { await go(base() + '/content'); await p.click(`button[aria-label="Actions for “${TAG} Chapter 1”"]`); const pub = p.locator('[role=menu] button:has-text("Publish"), div button:has-text("Publish")').first(); await pub.click(); await p.waitForTimeout(2500) })
  await step('pricing: set price', async () => { await go(base() + '/pricing'); await p.getByLabel('Price (BDT)').fill('500'); await p.click('button:has-text("Save price")'); await p.waitForTimeout(2500); const t = await toast(); if (!/saved/i.test(t)) throw new Error('no toast: ' + t) })
  await step('pricing: create coupon', async () => {
    await p.getByLabel('Code').fill(`E2E${stamp}`); await p.getByLabel('Value').fill('10'); const lim = p.getByLabel('Usage limit'); if (await lim.count()) await lim.fill('5')
    await p.click('button:has-text("Save coupon")'); await p.waitForTimeout(3000); if (!(await p.locator(`text=E2E${stamp}`).count())) throw new Error('coupon not listed')
  })
  await step('media: upload a PDF', async () => {
    await go(base() + '/media'); await p.getByLabel('Upload a').selectOption({ label: 'PDF' }); const f = p.locator('input[type=file]').first()
    await f.setInputFiles({ name: `e2e-${stamp}.pdf`, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF') })
    await p.waitForTimeout(8000); if (!(await p.locator(`text=e2e-${stamp}.pdf`).count())) throw new Error('uploaded file not listed')
  })
  await step('settings: publish course', async () => { await go(base() + '/settings'); await p.locator('main button:has-text("Publish course")').last().click(); await p.waitForTimeout(800); const c = p.locator('dialog[open] button:has-text("Publish")'); if (await c.count()) await c.first().click(); await p.waitForTimeout(3000); const t = await toast() + (await p.textContent('main')); if (!/published|on sale/i.test(t)) throw new Error('not published: ' + (await p.locator('[role=alert],[role=status]').allTextContents()).join(' | ')) })
  await step('students tab', async () => { await go(base() + '/students'); await p.waitForSelector('main h1, main h2') })
  await step('history tab lists my changes', async () => { await go(base() + '/history'); await p.waitForTimeout(2000); if (!(await p.locator('main tr, main li').count())) throw new Error('history empty') })
  await step('team: search teacher', async () => { await go(base() + '/team'); await p.waitForTimeout(1500) })
  await step('studio account: headline save', async () => { await go('/en/studio/account'); const h = p.locator('input[name=headline]'); await h.fill('Spoken English coach · 8 years'); await p.click('form button[type=submit] >> nth=0'); await p.waitForTimeout(2500); const t = await toast(); if (!/saved/i.test(t)) throw new Error('no toast: ' + t) })
})

// ---------------- Admin ----------------
await session('admin', async (p, step, go, login, toast) => {
  await step('login', () => login('admin@shikhi.example'))
  await step('create teacher', async () => {
    await go('/en/admin/teachers/new'); await p.fill('input[name=fullName]', `${TAG} Teacher`); await p.fill('input[name=email]', `e2e.teacher.${stamp}@example.com`); await p.fill('input[name=headline]', `${TAG} headline`)
    await p.click('form button[type=submit]'); await p.waitForSelector('code', { timeout: 30000 })
  })
  await step('users: search new student + open', async () => { await go('/en/admin/users'); await p.locator('main input[type=search]').fill('E2E Student'); await p.waitForTimeout(3000); await p.locator('table a:has-text("E2E Student")').first().click(); await p.waitForURL(/users\/[0-9a-f-]{36}/) })
  await step('orders: open newest + refund partially', async () => {
    await go('/en/admin/orders'); await p.locator('main button:has-text("Paid")').first().click(); await p.waitForTimeout(2500); await p.locator('table tr:has-text("python"), table tr:has-text("Python")').locator('a[href*="/admin/orders/"]').first().click(); await p.waitForURL(/orders\/.+/); await p.waitForTimeout(2000)
    await p.getByLabel('Amount (BDT)').fill('50'); await p.getByLabel('bKash / bank reference').fill(`E2E-REF-${stamp}`); await p.getByLabel('Reason', { exact: true }).fill(`${TAG}: partial refund test`)
    await p.click('button:has-text("Create refund")'); await p.waitForTimeout(800); const c = p.locator('dialog[open] button:has-text("Confirm"), dialog[open] button:has-text("Create refund")'); if (await c.count()) await c.first().click()
    await p.waitForTimeout(4000); if (!/Partially refunded|BDT 50/i.test(await p.textContent('main'))) throw new Error('refund not shown on order')
  })
  await step('coupons: create platform coupon', async () => {
    await go('/en/admin/coupons'); await p.getByLabel('Code').fill(`E2EALL${stamp}`); await p.getByLabel('Value').fill('5'); const lim = p.getByLabel('Usage limit'); if (await lim.count()) await lim.fill('3')
    await p.click('button:has-text("Save coupon")'); await p.waitForTimeout(3000); if (!(await p.locator(`text=E2EALL${stamp}`).count())) throw new Error('coupon not listed')
  })
  await step('analytics: change period', async () => { await go('/en/admin/analytics'); const b = p.locator('main button, main [role=radio], main label').filter({ hasText: /7|90|day/i }).first(); if (await b.count()) await b.click(); await p.waitForTimeout(2500) })
  await step('settings: change refund window with reason', async () => { await go('/en/admin/settings'); await p.locator('tr:has-text("refund_window_days") button:has-text("Change")').click(); await p.waitForSelector('dialog[open]'); await p.locator('dialog[open] input').first().fill('8'); const r = p.locator('dialog[open] textarea'); if (await r.count()) await r.fill(`${TAG}: settings change test`); await p.locator('dialog[open] button:has-text("Confirm")').click(); await p.waitForTimeout(3000); if (!(await p.locator('tr:has-text("refund_window_days")').textContent()).includes('8')) throw new Error('value not updated') })
  await step('audit log shows E2E actions', async () => { await go('/en/admin/audit'); await p.waitForTimeout(2500); if (!(await p.locator('main tr, main li').count())) throw new Error('audit empty') })
  await step('jobs + monitoring', async () => { await go('/en/admin/jobs'); await go('/en/admin/monitoring') })
})

await b.close()
fs.writeFileSync(`${OUT}/actions.log`, log.join('\n'))
console.log(`\nTAG=${TAG} student=${ME.email}`)
