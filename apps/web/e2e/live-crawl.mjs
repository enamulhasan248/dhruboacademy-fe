// Phase 1: open every page per role on the live site; record HTTP >= 400 (except the anonymous refresh 401),
// JS errors, error screens and pages that never finish loading.
import { chromium } from '@playwright/test'
import fs from 'node:fs'
const S = 'https://shikhi-edtech-frontend-3myc.vercel.app'
const API = S + '/api/v1'
const OUT = process.argv[2]
const PW = 'shikhi-demo-2026'
const api = async (method, path, token, body) => {
  const r = await fetch(API + path, { method, headers: { ...(body && { 'content-type': 'application/json' }), ...(token && { authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body) })
  const t = await r.text(); if (!r.ok) throw new Error(`${method} ${path} ${r.status} ${t.slice(0, 200)}`); return t ? JSON.parse(t) : null
}
const tok = async (email) => (await api('POST', '/auth/login', null, { email, password: PW })).accessToken

// IDs for parameterised routes
const admTok = await tok('admin@shikhi.example'), tTok = await tok('nusrat@shikhi.example'), sTok = await tok('ayesha@email.com')
const courses = (await api('GET', '/courses?pageSize=50')).items
const course = courses.find((c) => c.slug === 'spoken-english-foundations') ?? courses[0]
const flat = (n) => n.flatMap((x) => [x, ...flat(x.children ?? [])])
const outline = flat(await api('GET', `/courses/${course.slug}/outline`))
const free = outline.find((n) => n.isFreePreview)
const lesson = outline.find((n) => n.nodeType === 'LESSON')
const quiz = outline.find((n) => n.nodeType === 'QUIZ')
const teacherId = (await api('GET', '/teachers?pageSize=5')).items[0].id
const myOrders = await api('GET', '/me/orders', sTok).catch(() => ({ items: [] }))
const order = (myOrders.items ?? myOrders)[0]
const users = await api('GET', '/admin/users?pageSize=5', admTok)
const admOrders = await api('GET', '/admin/orders?pageSize=5', admTok)
const studio = await api('GET', '/studio/courses', tTok)
const sc = (studio.items ?? studio).find((c) => c.slug === course.slug) ?? (studio.items ?? studio)[0]
const ids = { slug: course.slug, courseId: course.id, free: free?.id, lesson: lesson?.id, quiz: quiz?.id, teacherId, order: order?.id, user: (users.items ?? users)[0].id, admOrder: (admOrders.items ?? admOrders)[0]?.id, studioCourse: sc.id }
console.log('ids', JSON.stringify(ids))

const R = {
  visitor: ['', '/courses', '/courses?language=bn', '/courses?price=free&sort=price_asc', '/search?q=python', '/search?q=zzzz', `/courses/${ids.slug}`, ids.free && `/courses/${ids.slug}/preview/${ids.free}`, '/teachers', `/teachers/${ids.teacherId}`, '/about', '/contact', '/terms', '/privacy', '/refund-policy', '/login', '/register', '/forgot', '/reset?token=x', '/verify', '/suspended', '/this-does-not-exist'],
  student: ['/account', '/account/orders', ids.order && `/account/orders/${ids.order}`, '/account/profile', `/learn/${ids.slug}`, ids.lesson && `/learn/${ids.slug}/${ids.lesson}`, ids.quiz && `/learn/${ids.slug}/${ids.quiz}`, `/learn/${ids.slug}/certificate`, `/checkout/python-for-beginners`, `/courses/${ids.slug}`],
  teacher: ['/studio', '/studio/courses', '/studio/courses/new', `/studio/courses/${ids.studioCourse}`, ...['content', 'details', 'students', 'media', 'deleted', 'team', 'pricing', 'history', 'settings'].map((t) => `/studio/courses/${ids.studioCourse}/${t}`), ids.lesson && `/studio/courses/${ids.studioCourse}/lessons/${ids.lesson}`, ids.quiz && `/studio/courses/${ids.studioCourse}/quizzes/${ids.quiz}`, '/studio/earnings', '/studio/help/uploads', '/studio/account'],
  admin: ['/admin', '/admin/users', `/admin/users/${ids.user}`, '/admin/teachers/new', '/admin/courses', `/admin/courses/${ids.courseId}`, '/admin/deleted', '/admin/enrollments', '/admin/orders', ids.admOrder && `/admin/orders/${ids.admOrder}`, '/admin/payments', '/admin/refunds', '/admin/coupons', '/admin/revenue-shares', '/admin/payouts', '/admin/ledger', '/admin/analytics', '/admin/analytics/acquisition', '/admin/analytics/courses', '/admin/analytics/sales', '/admin/analytics/engagement', '/admin/settings', '/admin/audit', '/admin/jobs', '/admin/monitoring', '/admin/account'],
}
const WHO = { student: 'ayesha@email.com', teacher: 'nusrat@shikhi.example', admin: 'admin@shikhi.example' }

const b = await chromium.launch({ channel: 'msedge' })
// Connection to Vercel from this machine drops at times: retry page loads before calling it a failure.
const goto = async (p, url, opt) => { for (let i = 0; ; i++) { try { return await p.goto(url, opt) } catch (e) { if (i === 2 || !/TIMED_OUT|CONNECTION|RESET/.test(e.message)) throw e; await p.waitForTimeout(20000) } } }
const issues = []
for (const [role, routes] of Object.entries(R)) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } })
  await ctx.addInitScript(() => localStorage.setItem('cookie-ok', '1'))
  const p = await ctx.newPage()
  let cur = ''
  p.on('pageerror', (e) => issues.push({ role, page: cur, kind: 'js', msg: e.message.slice(0, 200) }))
  p.on('response', async (r) => {
    const u = r.url()
    if (r.status() < 400 || u.endsWith('/auth/refresh') || u.includes('favicon') || u.includes('/_vercel')) return
    let t = ''; try { t = (await r.text()).slice(0, 160) } catch {}
    issues.push({ role, page: cur, kind: `http ${r.status()}`, msg: `${r.request().method()} ${u.replace(S, '')} ${t}` })
  })
  if (role !== 'visitor') {
    await goto(p, S + '/en/login', { waitUntil: 'networkidle' })
    await p.fill('input[type=email]', WHO[role]); await p.fill('input[type=password]', PW)
    await p.click('form button[type=submit]'); await p.waitForURL((u) => !u.pathname.endsWith('/login'), { timeout: 30000 })
  }
  for (const route of routes.filter(Boolean)) for (const loc of ['en', 'bn']) {
    cur = `/${loc}${route}`
    try {
      await goto(p, S + cur, { waitUntil: 'networkidle', timeout: 45000 })
      await p.waitForTimeout(1200)
      const state = await p.evaluate(() => ({
        skeleton: !!document.querySelector('[role=status][aria-label]') && !document.querySelector('main h1, main h2'),
        error: [...document.querySelectorAll('[role=alert] h3')].map((x) => x.textContent).join(' | '),
        h1: document.querySelector('h1')?.textContent ?? '',
        url: location.pathname,
      }))
      if (state.error) issues.push({ role, page: cur, kind: 'error screen', msg: state.error })
      if (state.skeleton) issues.push({ role, page: cur, kind: 'stuck loading', msg: '' })
      if (/not found|পাওয়া যায়নি/i.test(state.h1) && !route.includes('does-not-exist')) issues.push({ role, page: cur, kind: '404 page', msg: state.h1 })
      if (state.url.replace(/^\/(en|bn)/, '') !== route.split('?')[0] && !['/reset', '/verify', '/suspended'].includes(route.split('?')[0])) issues.push({ role, page: cur, kind: 'redirected', msg: '→ ' + state.url })
      if (loc === 'en') await p.screenshot({ path: `${OUT}/${role}${route.replace(/[^a-z0-9]+/gi, '_').slice(0, 80) || '_home'}.png` })
    } catch (e) { issues.push({ role, page: cur, kind: 'timeout/crash', msg: e.message.split('\n')[0].slice(0, 160) }) }
  }
  await ctx.close()
}
await b.close()
fs.writeFileSync(`${OUT}/issues.json`, JSON.stringify(issues, null, 1))
const seen = new Set()
for (const i of issues) { const k = i.kind + i.msg.replace(/[0-9a-f-]{36}/g, ':id'); if (seen.has(k + i.role)) continue; seen.add(k + i.role); console.log(`[${i.role}] ${i.page} — ${i.kind}: ${i.msg}`) }
console.log(`\n${issues.length} raw issues`)
