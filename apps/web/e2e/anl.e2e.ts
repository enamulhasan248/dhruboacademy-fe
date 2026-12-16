import fs from 'node:fs'
import { randomUUID } from 'node:crypto'
import { test, expect } from '@playwright/test'
import { EVID, P, call, flushRateLimits, login, settle, signIn, sql } from './lib'

const OUT = `${EVID}/anl`
const save = (name: string, data: unknown) => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data, null, 1)) }
test.beforeEach(async ({}, info) => { if (!/ANL-04/.test(info.title)) await flushRateLimits() })

test('ANL-01/03/06 first visit: anon cookie, one touch, events, cookie notice', async ({ browser }) => {
  const ctx = await browser.newContext(); const page = await ctx.newPage(); const out: Record<string, unknown> = {}
  await page.goto('/en/courses?utm_source=facebook&utm_medium=social&utm_campaign=qa-anl01&fbclid=QAFB', { referer: 'https://l.facebook.com/' }); await settle(page); await page.waitForTimeout(2000)
  const anon = (await ctx.cookies()).find((c) => /anon/i.test(c.name))
  out.cookie = anon ? { name: anon.name, httpOnly: anon.httpOnly, sameSite: anon.sameSite, expiresDays: Math.round((anon.expires * 1000 - Date.now()) / 86400000) } : null
  out.touches = anon ? sql(`select concat(channel,'|',coalesce(utm_campaign,''),'|',coalesce(fbclid,''),'|',coalesce(referrer,''),'|',landing_path,'|',length(ip_hash)) from attribution_touches where anonymous_id='${anon.value}'`).split('\n') : []
  out.noticeShown = (await page.locator('body').innerText()).includes('first-party cookie')
  await page.getByRole('button', { name: 'OK' }).click().catch(() => {})
  await page.goto('/en/teachers'); await settle(page)
  out.noticeAfterDismiss = (await page.locator('body').innerText()).includes('first-party cookie')
  await page.goto('/en/about'); await settle(page); await page.waitForTimeout(1500)
  await page.close() // page_leave via sendBeacon
  await new Promise((r) => setTimeout(r, 2500))
  out.events = anon ? sql(`select concat(event_name,'|',coalesce(page_path,''),'|',coalesce(engaged_ms,'')) from analytics_events where anonymous_id='${anon.value}' order by id`).split('\n') : []
  save('anl01-03-06', out)
  expect(out.cookie).not.toBeNull(); expect((out.touches as string[]).length).toBe(1)
  expect(out.noticeShown).toBe(true); expect(out.noticeAfterDismiss).toBe(false)
  expect((out.events as string[]).some((e) => e.startsWith('page_leave') && /\|\d+$/.test(e))).toBe(true)
})

test('ANL-02 channel mapping', async () => {
  const cases: [Record<string, string>, string][] = [
    [{ utmSource: 'facebook' }, 'FACEBOOK'], [{ utmSource: 'fb' }, 'FACEBOOK'], [{ utmSource: 'instagram' }, 'INSTAGRAM'], [{ utmSource: 'youtube' }, 'YOUTUBE'], [{ utmSource: 'tiktok' }, 'TIKTOK'],
    [{ utmSource: 'google', utmMedium: 'cpc' }, 'GOOGLE_ADS'], [{ gclid: 'x' }, 'GOOGLE_ADS'], [{ utmSource: 'email' }, 'EMAIL'], [{ referrer: 'https://someblog.example/post' }, 'REFERRAL'], [{}, 'DIRECT'], [{ referrer: 'https://www.google.com/' }, 'ORGANIC_SEARCH'],
  ]
  const out: string[] = []
  for (const [d, want] of cases) {
    await flushRateLimits()
    const anonId = randomUUID()
    const r = await call('POST', '/analytics/touch', undefined, { anonId, landingPath: '/en', ...d })
    const got = sql(`select channel from attribution_touches where anonymous_id='${anonId}'`)
    out.push(`${JSON.stringify(d)} → ${got} (want ${want}) [${r.status}]`)
  }
  save('anl02', out)
  expect(out.filter((l) => !l.includes(`→ ${/want (\w+)/.exec(l)![1]} `))).toEqual([])
})

test('ANL-04 batch limits, dedupe, bots, clamping (REAL limits)', async () => {
  const anonId = randomUUID(); const out: Record<string, unknown> = {}
  const ev = (o: Record<string, unknown> = {}) => ({ eventUid: randomUUID(), name: 'page_view', anonId, occurredAt: new Date().toISOString(), pagePath: '/en/qa-anl04', ...o })
  out.batch51 = (await call('POST', '/analytics/events', undefined, { events: Array.from({ length: 51 }, () => ev()) })).status
  const dup = ev()
  out.dupFirst = (await call('POST', '/analytics/events', undefined, { events: [dup, dup] })).status
  out.future = (await call('POST', '/analytics/events', undefined, { events: [ev({ occurredAt: new Date(Date.now() + 86400000 * 3).toISOString(), pagePath: '/en/qa-anl04-future' })] })).status
  out.bot = (await call('POST', '/analytics/events', undefined, { events: [ev({ pagePath: '/en/qa-anl04-bot' })] }, { 'user-agent': 'Googlebot/2.1' })).status
  await new Promise((r) => setTimeout(r, 1500))
  out.rows = sql(`select concat(count(*),'/',sum(page_path='/en/qa-anl04-bot'),'/',coalesce(max(case when page_path='/en/qa-anl04-future' then timestampdiff(second, received_at, occurred_at) end),'none')) from analytics_events where anonymous_id='${anonId}'`)
  out.dupStored = sql(`select count(*) from analytics_events where event_uid='${dup.eventUid}'`)
  const statuses: number[] = []
  for (let i = 0; i < 62; i++) statuses.push((await call('POST', '/analytics/events', undefined, { events: [ev()] })).status)
  out.perMinute = { first429At: statuses.indexOf(429) + 1 }
  await flushRateLimits()
  save('anl04', out)
  expect(out.batch51).toBe(422); expect(out.dupStored).toBe('1'); expect(String(out.rows).split('/')[1]).toBe('0')
  expect((out.perMinute as any).first429At).toBeGreaterThan(0)
})

test('ANL-05/07/08/09 studio not tracked, rollups, metrics spot checks', async ({ browser }) => {
  const adm = await login(P.ADM); const out: Record<string, unknown> = {}
  out.studioAdminEvents = sql("select count(*) from analytics_events where page_path like '%/studio%' or page_path like '%/admin%'")
  const today = new Date().toISOString().slice(0, 10)
  const q = `from=2026-12-01&to=${today}`
  for (const p of ['overview', 'acquisition', 'courses', 'sales', 'engagement']) { const r = await call('GET', `/admin/analytics/${p}?${q}`, adm.token); out[p] = { status: r.status, keys: Object.keys(r.body ?? {}), sample: JSON.stringify(r.body).slice(0, 500) } }
  // #12: zero-result searches listed first
  out.dbZeroSearches = sql("select normalized_query, count(*) c from search_logs where result_count=0 group by normalized_query order by c desc limit 3")
  // #8 quiz fail rate must exclude teacher previews: all attempts so far are previews
  out.dbQuizAttemptsNonPreview = sql('select count(*) from quiz_attempts where is_teacher_preview=0')
  // #4 revenue net of refunds vs DB
  out.dbRevenue = sql(`select concat(sum(total_amount),'/',sum(refunded_amount)) from orders where paid_at >= '2026-11-30 18:00:00'`)
  // Dhaka day: an event at 18:30 UTC belongs to the next Dhaka day
  out.dhakaRollupDays = sql("select group_concat(distinct day order by day) from analytics_daily_source")
  out.freshness = (out.overview as any)?.sample?.includes('lastRollup') || null
  const ctx = await browser.newContext(); await signIn(ctx, P.ADM); const page = await ctx.newPage()
  for (const p of ['/en/admin/analytics', '/en/admin/analytics/acquisition', '/en/admin/analytics/sales', '/en/admin/analytics/engagement', '/en/admin/analytics/courses']) {
    await page.goto(p); await settle(page)
    out[`ui ${p}`] = (await page.locator('#main').last().innerText()).slice(0, 600)
    await page.screenshot({ path: `${OUT}/${p.split('/').pop()}.png`, fullPage: true })
  }
  save('anl05-10', out)
  expect(out.studioAdminEvents).toBe('0')
})
