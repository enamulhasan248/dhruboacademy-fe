/** @jest-environment node */
import { NextRequest } from 'next/server'
import proxy from './proxy'

beforeAll(() => {
  process.env.STAFF_HOST = 'staff.example.com'
  process.env.WEB_ORIGIN = 'https://example.com'
})

const open = (host: string, path: string) => {
  const res = proxy(new NextRequest(`https://${host}${path}`, { headers: { host } }))
  return {
    to: res.headers.get('location'),
    shows: res.headers.get('x-middleware-rewrite'),
  }
}

it.each(['/en/admin', '/en/admin/users', '/en/studio', '/en/studio/courses/c1'])(
  'the student site answers %s with the ordinary 404',
  (path) => expect(open('example.com', path).shows).toBe('https://example.com/en/not-found'),
)

it('the student site keeps its own pages, and a first login with a temporary password', () => {
  for (const path of [
    '/en',
    '/en/register',
    '/en/account',
    '/en/first-login',
    '/en/administration',
  ])
    expect(open('example.com', path)).toEqual({ to: null, shows: null })
})

it('the staff site starts at the login page', () => {
  for (const path of ['/', '/en'])
    expect(open('staff.example.com', path).to).toBe('https://staff.example.com/en/login')
})

it.each(['/en/register', '/en/checkout/physics?coupon=1', '/en/account/orders'])(
  'the staff site sends %s to the student site',
  (path) => expect(open('staff.example.com', path).to).toBe(`https://example.com${path}`),
)

it('teachers and admins open their areas, courses and previews on the staff site, on any port', () => {
  for (const path of ['/en/admin', '/en/studio', '/en/courses/physics', '/en/learn/physics/n1'])
    for (const host of ['staff.example.com', 'staff.example.com:3000'])
      expect(open(host, path)).toEqual({ to: null, shows: null })
})
