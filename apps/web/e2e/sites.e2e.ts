import { test, expect, type Page } from '@playwright/test'
import { P, PW, STAFF_WEB, WEB, flushRateLimits, settle, shows404 } from './lib'

// D-066: students and staff each have their own address, login page and session.
test.describe.configure({ mode: 'parallel', timeout: 60_000 })
test.beforeEach(flushRateLimits)

async function logIn(page: Page, site: string, email: string) {
  await page.goto(`${site}/en/login`); await settle(page)
  await page.locator('input[type=email]').fill(email); await page.locator('input[type=password]').fill(PW)
  await page.locator('main form button[type=submit]').click()
}
const at = (url: string) => (u: URL) => u.href === url

test('SITE-01 one browser holds a student and a teacher session; logging out of one keeps the other', async ({ context }) => {
  const student = await context.newPage(); const staff = await context.newPage()
  await logIn(student, WEB, P.S1); await student.waitForURL(at(`${WEB}/en/account`))
  await logIn(staff, STAFF_WEB, P.T1); await staff.waitForURL(at(`${STAFF_WEB}/en/studio`))
  await student.reload(); await settle(student); expect(student.url()).toBe(`${WEB}/en/account`)

  await staff.goto(`${STAFF_WEB}/en/courses`); await settle(staff)
  await staff.getByRole('button', { name: 'Account menu' }).first().click()
  await staff.getByRole('button', { name: 'Log out' }).click()
  await staff.waitForURL(at(`${STAFF_WEB}/en/login`))
  await staff.reload(); await settle(staff); expect(staff.url()).toBe(`${STAFF_WEB}/en/login`)
  await student.reload(); await settle(student); expect(student.url()).toBe(`${WEB}/en/account`)
})

test('SITE-02 an account is refused on the other site like a wrong password', async ({ page }) => {
  for (const [site, email] of [[WEB, P.T1], [WEB, P.ADM], [STAFF_WEB, P.S1]] as const) {
    await flushRateLimits()
    await logIn(page, site, email)
    await expect(page.locator('main [role=alert]')).toContainText(/email or password/i)
    expect(page.url()).toBe(`${site}/en/login`)
  }
})

test('SITE-03 pages of the other site, and what each login page says', async ({ page }) => {
  for (const path of ['/en/admin', '/en/studio/courses']) {
    const res = await page.goto(WEB + path)
    expect(res?.status()).toBe(404); expect(await shows404(page, 'en')).toBe(true)
  }
  await page.goto(`${WEB}/en/login`); await settle(page)
  expect(await page.locator('body').innerText()).not.toMatch(/staff|teacher and admin/i)
  await expect(page.locator('a[href*="/register"]').first()).toBeVisible()

  await page.goto(STAFF_WEB); await settle(page)
  expect(page.url()).toBe(`${STAFF_WEB}/en/login`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Teacher and admin login')
  await expect(page.locator('a[href*="/register"]')).toHaveCount(0)
  for (const path of ['/en/register', '/en/account/orders']) {
    await page.goto(STAFF_WEB + path)
    expect(new URL(page.url()).origin).toBe(WEB)
  }
})
