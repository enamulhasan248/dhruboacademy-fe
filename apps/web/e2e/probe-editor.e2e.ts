import fs from 'node:fs'
import { test } from '@playwright/test'
import { EVID, P, call, fx, login, settle, signIn, uid } from './lib'

// STU-11: lesson editor autosave indicator, offline warning, no data loss.
test('STU-11 lesson editor autosave/offline', async ({ browser }) => {
  const F = fx(); const ca = await login(P.CA1); const out: Record<string, unknown> = {}
  const n = (await call('POST', '/nodes', ca.token, { courseId: F.C_PAID.id, parentId: F.C_PAID.chapterId, nodeType: 'LESSON', title: 'Editor test', sortKey: `e${uid().slice(-6)}` })).body
  const ctx = await browser.newContext(); await signIn(ctx, P.CA1); const page = await ctx.newPage(); page.setDefaultTimeout(10_000)
  await page.goto(`/en/studio/courses/${F.C_PAID.id}/lessons/${n.id}`); await settle(page)
  out.open = (await page.locator('#main').last().innerText()).slice(0, 400)
  const editor = page.locator('[contenteditable="true"]').first()
  await editor.click(); await page.keyboard.type('Online text. '); await page.waitForTimeout(4000)
  out.afterType = (await page.locator('body').innerText()).match(/Saved[^\n]*|Saving[^\n]*|Draft saved[^\n]*/g)
  await ctx.setOffline(true)
  await editor.click(); await page.keyboard.type('Offline text. '); await page.waitForTimeout(5000)
  out.offline = (await page.locator('body').innerText()).match(/[^\n]*(offline|not saved|could not save|connection)[^\n]*/gi)
  await ctx.setOffline(false); await page.waitForTimeout(6000)
  out.afterReconnect = (await page.locator('body').innerText()).match(/Saved[^\n]*|Saving[^\n]*/g)
  const rev = (await call('GET', `/nodes/${n.id}/revisions`, ca.token)).body
  out.savedBody = JSON.stringify(rev?.draft?.body ?? null).slice(0, 300)
  fs.mkdirSync(`${EVID}/stu`, { recursive: true }); fs.writeFileSync(`${EVID}/stu/stu11.json`, JSON.stringify(out, null, 1))
})
