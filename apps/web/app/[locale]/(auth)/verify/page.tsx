'use client'

import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { resendVerification, verifyEmail } from '@/lib/api/endpoints/auth'
import { isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { homePath, profilePath } from '@/lib/auth/permissions'
import { useSession } from '@/lib/auth/session'
import { Button, ButtonLink, TextLink } from '@/components/ui/button'
import { Banner, PageSkeleton } from '@/components/ui/display'
import { Icon } from '@/components/ui/icon'
import { mmss, useCountdown } from '@/features/auth/countdown'

const RESEND_WAIT_MS = 45_000

export default function VerifyPage() {
  const token = useSearchParams().get('token')
  return token ? <VerifyResult token={token} /> : <CheckEmail />
}

/** W1-10: four outcomes of opening the link. */
function VerifyResult({ token }: { token: string }) {
  const t = useTranslations('auth.verify')
  const { status, user, reload } = useSession()
  const m = useMutation({
    mutationFn: () => verifyEmail(token),
    onSuccess: () => status === 'authenticated' && reload(),
  })
  const ran = useRef(false)
  useEffect(() => {
    if (ran.current) return
    ran.current = true
    m.mutate()
  }, [m])
  if (m.isPending || m.isIdle) return <PageSkeleton />
  const code = isApiError(m.error) ? m.error.code : null
  const home = user ? homePath(user) : '/login'
  const [tone, title, body, href, action] = m.isSuccess
    ? (['success', t('okTitle'), t('okBody'), home, t('okAction')] as const)
    : code === 'TOKEN_EXPIRED'
      ? (['warning', t('expiredTitle'), t('expiredBody'), '/verify', t('expiredAction')] as const)
      : code === 'TOKEN_ALREADY_USED'
        ? (['info', t('usedTitle'), t('usedBody'), home, t('usedAction')] as const)
        : code === 'TOKEN_LOCKED'
          ? (['error', t('lockedTitle'), t('lockedBody'), '/login', t('lockedAction')] as const)
          : (['error', t('badTitle'), t('badBody'), '/verify', t('expiredAction')] as const)
  return (
    <>
      <Banner tone={tone}>{title}</Banner>
      <p>{body}</p>
      <ButtonLink variant="primary" full href={href}>
        {action}
      </ButtonLink>
    </>
  )
}

/** W1-09: check your inbox; Resend waits out a countdown (only one live link at a time). */
function CheckEmail() {
  const t = useTranslations('auth.verify')
  const errorMessage = useErrorMessage()
  const returnTo = useSearchParams().get('returnTo')
  const { user, status } = useSession()
  const [until, setUntil] = useState(() => Date.now() + RESEND_WAIT_MS)
  const left = useCountdown(until)
  const resend = useMutation({
    mutationFn: resendVerification,
    onSuccess: () => setUntil(Date.now() + RESEND_WAIT_MS),
  })
  if (status === 'loading') return <PageSkeleton />
  if (user?.emailVerifiedAt)
    return (
      <>
        <Banner tone="success">{t('usedTitle')}</Banner>
        <ButtonLink variant="primary" full href={returnTo ?? homePath(user)}>
          {t('continue')}
        </ButtonLink>
      </>
    )
  return (
    <>
      <div className="flex size-16 items-center justify-center rule bg-blue">
        <Icon name="mail" size={30} />
      </div>
      <h1 className="text-3xl">{t('checkTitle')}</h1>
      {user && (
        <p>
          {t('sentTo')} <b>{user.email}</b>
        </p>
      )}
      <p className="text-sm text-muted">{t('validFor')}</p>
      {resend.isSuccess && <Banner tone="success">{t('resent')}</Banner>}
      {resend.isError && <Banner tone="error">{errorMessage(resend.error)}</Banner>}
      {user ? (
        <Button full disabled={left > 0} pending={resend.isPending} onClick={() => resend.mutate()}>
          {left > 0 ? t('resendIn', { time: mmss(left) }) : t('resend')}
        </Button>
      ) : (
        <ButtonLink full href={{ pathname: '/login', query: { returnTo: '/verify' } }}>
          {t('loginToResend')}
        </ButtonLink>
      )}
      {user && user.role !== 'STUDENT' && (
        <TextLink href={profilePath(user)}>{t('changeEmail')}</TextLink>
      )}
      <div className="flex flex-wrap gap-2">
        {[
          ['Gmail', 'https://mail.google.com/'],
          ['Outlook', 'https://outlook.live.com/'],
          ['Yahoo', 'https://mail.yahoo.com/'],
        ].map(([name, url]) => (
          <a
            key={name}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg border border-ink/10 bg-white/70 px-3.5 py-2 text-sm font-semibold text-cta hover:bg-white"
          >
            {t('open', { name })}
          </a>
        ))}
      </div>
      <ButtonLink variant="ghost" href={returnTo ?? '/courses'}>
        {t('later')}
      </ButtonLink>
    </>
  )
}
