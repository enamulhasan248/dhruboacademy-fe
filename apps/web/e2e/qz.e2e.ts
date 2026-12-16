import fs from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { EVID, P, call, flushRateLimits, fx, login, settle, signIn, sql, uid } from './lib'

// Student attempts fail with 500 (DEF-002), so attempt behaviour is exercised through teacher-preview
// attempts by CA1 (same AttemptsService code path; the trigger skips only the enrolment check).
const OUT = `${EVID}/qz`
const save = (name: string, data: unknown) => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data, null, 1)) }
test.beforeEach(async () => { await flushRateLimits() })
const main = (page: Page) => page.locator('#main').last().innerText()
const doc = (text: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })

/** Fresh quiz in C-PAID: single (1 pt), multi A+B (1 pt), TF (1 pt). */
async function freshQuiz(ca: { token: string }, settings: Record<string, unknown>) {
  const F = fx()
  const n = (await call('POST', '/nodes', ca.token, { courseId: F.C_PAID.id, parentId: F.C_PAID.chapterId, nodeType: 'QUIZ', title: `QZ ${uid()}`, sortKey: `c0${uid().slice(0, 6)}` })).body
  const tree = (await call('GET', `/courses/${F.C_PAID.id}/nodes`, ca.token)).body
  const flat: any[] = []; const w = (a: any[]) => a.forEach((x) => { flat.push(x); w(x.children ?? []) }); w(Array.isArray(tree) ? tree : tree.items ?? [])
  const quizId = n.quizId ?? flat.find((x) => x.id === n.id)?.quizId
  const s = (await call('GET', `/studio/quizzes/${quizId}`, ca.token)).body
  await call('PATCH', `/quizzes/${quizId}`, ca.token, { lockVersion: s.lockVersion, ...settings })
  const qs = [
    { questionType: 'SINGLE_CHOICE', options: [['Right', true], ['Wrong', false]] },
    { questionType: 'MULTIPLE_CHOICE', options: [['A', true], ['B', true], ['C', false]] },
    { questionType: 'TRUE_FALSE', options: [['True', true], ['False', false]] },
  ]
  let k = 0
  for (const q of qs) await call('POST', `/quizzes/${quizId}/questions`, ca.token, { questionType: q.questionType, prompt: doc(`${q.questionType} prompt`), explanation: doc(`Because ${q.questionType}`), points: 1, sortKey: `a${k++}`, options: q.options.map(([label, isCorrect], j) => ({ label, isCorrect, sortKey: `a${j}` })) })
  const pub = await call('POST', `/nodes/${n.id}/publish`, ca.token, {})
  return { nodeId: n.id, quizId, publish: pub.status }
}
const opt = (a: any, type: string, labels: string[]) => { const q = a.questions.find((x: any) => x.questionType === type); return { questionId: q.id, selectedOptionIds: q.options.filter((o: any) => labels.includes(o.label)).map((o: any) => o.id) } }

test('QZ-05/07/08/09/12/13/14/17 API scoring and rules (teacher preview)', async () => {
  const ca = await login(P.CA1); const out: Record<string, unknown> = {}
  const q = await freshQuiz(ca, { passPercent: 60, showCorrectAnswers: true })
  const a = (await call('POST', `/quizzes/${q.quizId}/attempts`, ca.token, {})).body
  const again = (await call('POST', `/quizzes/${q.quizId}/attempts`, ca.token, {})).body
  out.doubleStart = { first: a.id, second: again.id, same: a.id === again.id }
  // UD-10: multi with only A (missing B) → 0
  await call('PUT', `/attempts/${a.id}/answers`, ca.token, { answers: [opt(a, 'SINGLE_CHOICE', ['Right']), opt(a, 'MULTIPLE_CHOICE', ['A']), opt(a, 'TRUE_FALSE', ['True'])] })
  const other = (await call('POST', `/quizzes/${fx().Q_OPEN.quizId}/attempts`, ca.token, {})).body
  out.foreignOption = (await call('PUT', `/attempts/${a.id}/answers`, ca.token, { answers: [{ questionId: a.questions[0].id, selectedOptionIds: [a.questions[1].options[0].id] }] })).body?.code
  out.foreignQuestion = (await call('PUT', `/attempts/${a.id}/answers`, ca.token, { answers: [{ questionId: other.questions?.[0]?.id, selectedOptionIds: [other.questions?.[0]?.options?.[0]?.id] }] })).body?.code
  const r1 = (await call('POST', `/attempts/${a.id}/submit`, ca.token, {})).body
  out.missingOne = r1
  out.replay = (await call('PUT', `/attempts/${a.id}/answers`, ca.token, { answers: [opt(a, 'SINGLE_CHOICE', ['Right'])] })).body?.code
  const view = (await call('GET', `/attempts/${a.id}`, ca.token)).body
  out.review = { hasCorrect: JSON.stringify(view).includes('isCorrect'), hasExplanation: JSON.stringify(view).includes('Because') }
  // multi with A+B+C (extra wrong) → 0; exact A+B → full
  const b = (await call('POST', `/quizzes/${q.quizId}/attempts`, ca.token, {})).body
  await call('PUT', `/attempts/${b.id}/answers`, ca.token, { answers: [opt(b, 'MULTIPLE_CHOICE', ['A', 'B', 'C'])] })
  out.extraWrong = (await call('POST', `/attempts/${b.id}/submit`, ca.token, {})).body
  const c = (await call('POST', `/quizzes/${q.quizId}/attempts`, ca.token, {})).body
  await call('PUT', `/attempts/${c.id}/answers`, ca.token, { answers: [opt(c, 'SINGLE_CHOICE', ['Right']), opt(c, 'MULTIPLE_CHOICE', ['A', 'B']), opt(c, 'TRUE_FALSE', ['True'])] })
  out.exact = (await call('POST', `/attempts/${c.id}/submit`, ca.token, {})).body
  // QZ-14: teacher edits the quiz; past attempt unchanged
  const qq = (await call('GET', `/studio/quizzes/${q.quizId}`, ca.token)).body
  const single = qq.questions?.find((x: any) => x.questionType === 'SINGLE_CHOICE')
  if (single) await call('PATCH', `/questions/${single.id}`, ca.token, { questionType: 'SINGLE_CHOICE', prompt: doc('EDITED prompt'), points: 5, sortKey: single.sortKey, options: single.options.map((o: any) => ({ id: o.id, label: o.label + ' (edited)', isCorrect: !o.isCorrect, sortKey: o.sortKey })) })
  await call('POST', `/nodes/${q.nodeId}/publish`, ca.token, {})
  const pastAfter = (await call('GET', `/attempts/${c.id}`, ca.token)).body
  out.snapshot = { scoreBefore: out.exact, scoreAfter: pastAfter.result, promptStill: !JSON.stringify(pastAfter).includes('EDITED') }
  // QZ-08 / 09: no pass mark + review off
  const q2 = await freshQuiz(ca, { passPercent: 0, showCorrectAnswers: false })
  const d = (await call('POST', `/quizzes/${q2.quizId}/attempts`, ca.token, {})).body
  out.noPassMark = (await call('POST', `/attempts/${d.id}/submit`, ca.token, {})).body
  const dv = (await call('GET', `/attempts/${d.id}`, ca.token)).body
  out.reviewOff = { hasCorrect: JSON.stringify(dv).includes('isCorrect'), hasExplanation: JSON.stringify(dv).includes('Because') }
  out.previewFlag = sql(`select concat(count(*),'/',sum(is_teacher_preview)) from quiz_attempts where user_id='${ca.user.id}'`)
  out.quiz = q
  save('qz-api', out)
  expect((out.doubleStart as any).same).toBe(true)
  expect(Number((out.missingOne as any).result.scorePoints)).toBe(2) // single + TF; multi missing one = 0 (UD-10)
  expect(Number((out.extraWrong as any).result.scorePoints)).toBe(0)
  expect(Number((out.exact as any).result.scorePoints)).toBe(3)
  expect(out.replay).toBe('ATTEMPT_FINAL'); expect(out.foreignOption).toBe('INVALID_ANSWER'); expect(out.foreignQuestion).toBe('QUESTION_NOT_IN_QUIZ')
})

test('QZ-01/03/04/06/15/16/18 attempt UI (teacher preview)', async ({ browser }) => {
  const F = fx(); const ca = await login(P.CA1); const out: Record<string, unknown> = {}
  const q = await freshQuiz(ca, { passPercent: 60, showCorrectAnswers: true, maxAttempts: 3 })
  const ctx = await browser.newContext(); await signIn(ctx, P.CA1); const page = await ctx.newPage()
  page.setDefaultTimeout(10_000)
  try {
  await page.goto(`/en/learn/${F.C_PAID.slug}/${q.nodeId}`); await settle(page)
  out.intro = (await main(page)).slice(0, 500)
  out.skipHref = await page.getByRole('link', { name: 'Skip for now' }).getAttribute('href').catch(() => null)
  await page.getByRole('button', { name: /^(Start|Resume attempt)$/ }).click(); await page.waitForTimeout(1500)
  out.q1 = { text: (await main(page)).slice(0, 300), radios: await page.getByRole('radio').count(), dots: await page.getByRole('button', { name: /Go to question/ }).count() }
  await page.getByRole('radio', { name: 'Right' }).check(); await page.waitForTimeout(1500)
  await page.getByRole('button', { name: 'Next', exact: true }).first().click(); await page.waitForTimeout(500)
  out.q2 = { checkboxes: await page.getByRole('checkbox').count(), text: (await main(page)).slice(0, 200) }
  // QZ-04 autosave → reload
  await page.reload(); await settle(page)
  out.afterReload = (await main(page)).slice(0, 300)
  const resume = page.getByRole('button', { name: 'Resume attempt' }); if (await resume.count()) await resume.click()
  await page.waitForTimeout(1000)
  out.restoredRight = await page.getByRole('radio', { name: 'Right' }).isChecked().catch(() => null)
  // QZ-15 leave confirmation
  let dialog: string | null = null; page.once('dialog', async (d) => { dialog = d.type() + ':' + d.message(); await d.dismiss() })
  await page.getByRole('link', { name: /My learning|Course page|Back/ }).first().click({ timeout: 3000 }).catch(() => {})
  await page.waitForTimeout(1000); out.leaveDialog = dialog ?? (await main(page)).match(/leave|unsaved/i)?.[0] ?? null
  out.leftTo = page.url()
  if (!page.url().includes(q.nodeId)) { await page.goto(`/en/learn/${F.C_PAID.slug}/${q.nodeId}`); await settle(page); const r2 = page.getByRole('button', { name: 'Resume attempt' }); if (await r2.count()) await r2.click(); await page.waitForTimeout(1000) }
  // QZ-16 offline
  await ctx.setOffline(true)
  await page.getByRole('radio', { name: 'Wrong' }).check().catch(() => {}); await page.waitForTimeout(2000)
  out.offline = (await main(page)).match(/Connection lost[^\n]*/)?.[0] ?? null
  await ctx.setOffline(false); await page.waitForTimeout(3000)
  // QZ-06 submit with unanswered
  const dots = page.getByRole('button', { name: /Go to question 3/ }); if (await dots.count()) await dots.click()
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Submit' }).click(); await page.waitForTimeout(1500)
  out.submitUnanswered = (await main(page)).slice(0, 400)
  const anyway = page.getByRole('button', { name: /Submit anyway/ }); if (await anyway.count()) { await anyway.click(); await page.waitForTimeout(1500) }
  out.result = (await main(page)).slice(0, 500)
  out.buttons = await page.getByRole('button').allInnerTexts()
  out.links = await page.getByRole('link').allInnerTexts()
  } finally { save('qz-ui', out) }
  expect(String(out.submitUnanswered)).toMatch(/unanswered/i)
})
