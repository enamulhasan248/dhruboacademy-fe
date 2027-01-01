'use client'

import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { afterLoginPath } from '@/lib/auth/permissions'
import { useSession } from '@/lib/auth/session'
import { useRouter } from '@/i18n/navigation'
import { Button, TextLink } from '@/components/ui/button'
import { Banner } from '@/components/ui/display'
import { Checkbox, TextField, formValues } from '@/components/ui/form'
import { mmss, useCountdown } from '@/features/auth/countdown'

/** Returns to the page the user came from. `staff`: the teacher and admin site, where nobody signs up. */
export function LoginForm({ staff }: { staff: boolean }) {
  const t = useTranslations('auth')
  const errorMessage = useErrorMessage()
  const returnTo = useSearchParams().get('returnTo')
  const router = useRouter()
  const { login, status, user } = useSession()
  const [show, setShow] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [lockedUntil, setLockedUntil] = useState<number | null>(null)
  const left = useCountdown(lockedUntil)

  // Already signed in (or just signed in): go where this user belongs.
  useEffect(() => {
    if (status === 'authenticated' && user) router.replace(afterLoginPath(user, returnTo))
  }, [status, user, returnTo, router])

  const locked = left > 0
  return (
    <>
      <h1 className="text-3xl">{t(staff ? 'staffLoginTitle' : 'loginTitle')}</h1>
      {locked ? (
        <Banner tone="error">{t('lockedFor', { time: mmss(left) })}</Banner>
      ) : (
        error != null && <Banner tone="error">{errorMessage(error)}</Banner>
      )}
      <form
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault()
          const v = formValues(e)
          setPending(true)
          setError(null)
          try {
            await login(v.email, v.password) // the effect above redirects
          } catch (err) {
            if (isApiError(err) && err.code === 'ACCOUNT_SUSPENDED')
              return router.replace('/suspended')
            if (isApiError(err) && err.code === 'ACCOUNT_LOCKED') {
              const until = Date.parse((err.details as { lockedUntil?: string })?.lockedUntil ?? '')
              setLockedUntil(Number.isFinite(until) ? until : Date.now() + 15 * 60_000)
            }
            setError(err)
          } finally {
            setPending(false)
          }
        }}
      >
        <TextField
          name="email"
          type="email"
          label={t('email')}
          required
          autoComplete="email"
          placeholder="name@email.com"
        />
        <TextField
          name="password"
          type={show ? 'text' : 'password'}
          label={t('password')}
          required
          autoComplete="current-password"
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <Checkbox
            label={t('showPassword')}
            checked={show}
            onChange={(e) => setShow(e.target.checked)}
          />
          <TextLink href="/forgot">{t('forgotLink')}</TextLink>
        </div>
        <Button type="submit" variant="primary" full pending={pending} disabled={locked}>
          {t('loginButton')}
        </Button>
      </form>
      {!staff && (
        <p className="text-sm text-muted">
          {t('newHere')}{' '}
          <TextLink href={{ pathname: '/register', query: returnTo ? { returnTo } : {} }}>
            {t('signupLink')}
          </TextLink>
        </p>
      )}
    </>
  )
}
