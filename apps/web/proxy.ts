import createMiddleware from 'next-intl/middleware'
import { NextResponse, type NextRequest } from 'next/server'
import { routing } from './i18n/routing'
import { isStaffHost } from './lib/site'

const intl = createMiddleware(routing)

// Pages of one site only (D-066). UX only: the API decides who can log in where.
// `/first-login` stays on both: an admin can give a student a temporary password too.
const STAFF_ONLY = /^\/en\/(admin|studio)(\/|$)/
const STUDENT_ONLY = /^\/en\/(register|checkout|account)(\/|$)/

export default function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl
  if (!isStaffHost(req.headers.get('host'))) {
    if (!STAFF_ONLY.test(pathname)) return intl(req)
    return NextResponse.rewrite(new URL('/en/not-found', req.url)) // the ordinary 404 (D-011)
  }
  if (pathname === '/' || pathname === '/en')
    return NextResponse.redirect(new URL('/en/login', req.url))
  if (STUDENT_ONLY.test(pathname))
    return NextResponse.redirect(new URL(pathname + search, process.env.WEB_ORIGIN))
  return intl(req)
}

export const config = {
  // Everything except API routes, Next internals and files with an extension.
  matcher: '/((?!api|_next|_vercel|.*\\..*).*)',
}
