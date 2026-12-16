import fs from 'node:fs'
import { test, expect } from '@playwright/test'
import { API, C, P, call, flushRateLimits, login } from './lib'
import { EVID } from './lib'

const OUT = `${EVID}/rbac-api`
test.beforeEach(async () => { await flushRateLimits(); fs.mkdirSync(OUT, { recursive: true }) })

type Op = { method: string; path: string; secured: boolean }
async function ops(): Promise<Op[]> {
  const spec = await (await fetch(API.replace('/api/v1', '') + '/api/docs-json')).json()
  const out: Op[] = []
  for (const [p, o] of Object.entries<any>(spec.paths))
    for (const [m, d] of Object.entries<any>(o))
      if (['get', 'post', 'put', 'patch', 'delete'].includes(m))
        out.push({ method: m.toUpperCase(), path: p.replace('/api/v1', ''), secured: !!d.security?.length })
  return out
}
const fill = (p: string) => p.replace(/\{courseId\}|\{id\}/g, C.english.id).replace(/\{[^}]+\}/g, '01a2381c-7c9f-769f-892f-4f77edd05ce5')
const STUDIO = /^\/(studio|admin)|^\/courses\/\{(courseId|id)\}\/(nodes|coupons|history|enrollments|teachers|media|deleted|publish|unpublish)|^\/courses\/\{courseId\}$|^\/nodes(\/|$)|^\/quizzes\/\{id\}\/questions|^\/questions|^\/coupons\/\{id\}|^\/media\/uploads|^\/media\/\{id\}$/

test('RBAC-09 anon 401 / student 404 on studio+admin, no 5xx', async () => {
  const s = await login(P.S1)
  const rows: string[] = []
  const bad: string[] = []
  for (const o of await ops()) {
    const isPriv = STUDIO.test(o.path) && !(o.method === 'GET' && /^\/courses\/\{courseId\}$/.test(o.path))
    const body = ['POST', 'PUT', 'PATCH'].includes(o.method) ? {} : undefined
    const anon = await call(o.method, fill(o.path), undefined, body)
    let stu = { status: 0 } as { status: number }
    if (isPriv) stu = await call(o.method, fill(o.path), s.token, body)
    const row = `${o.method} ${o.path}\tsecured=${o.secured}\tanon=${anon.status}\tstudent=${stu.status || '-'}`
    rows.push(row)
    if (anon.status >= 500 || stu.status >= 500) bad.push('5xx ' + row)
    if (o.secured && anon.status !== 401) bad.push('anon!=401 ' + row)
    if (isPriv && stu.status !== 404) bad.push('student!=404 ' + row)
    await flushRateLimits()
  }
  fs.writeFileSync(`${OUT}/rbac09.tsv`, rows.join('\n'))
  fs.writeFileSync(`${OUT}/rbac09-bad.txt`, bad.join('\n'))
  expect(bad).toEqual([])
})

test('RBAC-10 IDOR another student\'s order/attempt/progress/media → 404', async () => {
  const s1 = await login(P.S1)
  const quiz = await call('GET', '/nodes/01a2381c-9e45-7667-ab4b-059c26075f16', s1.token) // python "Basics quiz"
  const attempt = await call('POST', `/quizzes/${quiz.body?.node?.quizId}/attempts`, s1.token, {})
  const s2 = await login(P.S2) // mahfuz: not enrolled in the bn course
  const r = {
    order: await call('GET', '/orders/01a2381c-ac67-75cd-bcf2-4ba022e7ff7e', s2.token), // ayesha's order
    attempt: await call('GET', `/attempts/${attempt.body?.id}`, s2.token),
    progress: await call('GET', `/me/courses/${C.bn.id}/progress`, s2.token),
    media: await call('GET', `/media/01a2381c-9452-70b5-8fb0-fefb52addafd/url?nodeId=01a2381c-9417-74e8-84af-ab07d8627f34`, s2.token),
  }
  fs.writeFileSync(`${OUT}/rbac10.json`, JSON.stringify({ attemptCreated: attempt.status, attemptId: attempt.body?.id, ...Object.fromEntries(Object.entries(r).map(([k, v]) => [k, { status: v.status, body: v.body }])) }, null, 1))
  for (const v of Object.values(r)) expect(v.status).toBe(404)
})

test('RBAC-11 teacher of course A on course B studio endpoints → 404', async () => {
  const t2 = await login(P.T2) // tanvir: only "course" (bn)
  const B = C.english.id
  const paths = [`/courses/${B}/nodes`, `/courses/${B}/coupons`, `/courses/${B}/history`, `/courses/${B}/enrollments`, `/courses/${B}/teachers`, `/courses/${B}/media`, `/courses/${B}/deleted`, `/studio/courses/${B}`, `/nodes/01a2381c-7c9f-769f-892f-4f77edd05ce5/revisions`, `/studio/quizzes/01a2381c-8043-7142-9f9d-e1e43ae479f0`]
  const res: Record<string, number> = {}
  for (const p of paths) res[p] = (await call('GET', p, t2.token)).status
  res['PATCH /courses/B'] = (await call('PATCH', `/courses/${B}`, t2.token, { lockVersion: 0, title: 'x' })).status
  res['POST /nodes in B'] = (await call('POST', '/nodes', t2.token, { courseId: B, parentId: null, nodeType: 'CHAPTER', title: 'x', sortKey: 'zz' })).status
  fs.writeFileSync(`${OUT}/rbac11.json`, JSON.stringify(res, null, 1))
  expect(Object.values(res).every((s) => s === 404)).toBe(true)
})
