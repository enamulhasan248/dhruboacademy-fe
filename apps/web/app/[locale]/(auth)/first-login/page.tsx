'use client'

import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { useEffect, useState } from 'react'
import { changePassword } from '@/lib/api/endpoints/auth'
import { fieldErrors, isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { homePath } from '@/lib/auth/permissions'
import { useSession } from '@/lib/auth/session'
import { useRouter } from '@/i18n/navigation'
import { Button, ButtonLink } from '@/components/ui/button'
import { Banner, PageSkeleton } from '@/components/ui/display'
import { TextField, formValues } from '@/components/ui/form'
import { PasswordField, usePasswordError } from '@/features/auth/password-field'
import { useMountTime } from '@/features/auth/countdown'

/** W2-01: the temporary password from the admin must be replaced before anything else (T-01). */
export default function FirstLoginPage() {
  const t = useTranslations('auth')
  const now = useMountTime()
  const errorMessage = useErrorMessage()
  const passwordError = usePasswordError()
  const router = useRouter()
  const { user, status, signIn } = useSession()
  const [mismatch, setMismatch] = useState(false)
  const m = useMutation({
    mutationFn: (v: { current: string; next: string }) => changePassword(v.current, v.next),
    onSuccess: (tokens) => {
      toast.success(t('passwordChangedToast'))
      signIn(tokens)
      router.replace(homePath(tokens.user))
    },
  })
  useEffect(() => {
    if (status === 'anonymous')
      router.replace({ pathname: '/login', query: { returnTo: '/first-login' } })
    else if (
      status === 'authenticated' &&
      user &&
      !user.mustChangePassword &&
      !m.isPending &&
      !m.isSuccess
    )
      router.replace(homePath(user))
  }, [status, user, router, m.isPending, m.isSuccess])
  if (!user?.mustChangePassword) return <PageSkeleton />
  const expired = user.tempPasswordExpiresAt && Date.parse(user.tempPasswordExpiresAt) < now
  if (expired || (isApiError(m.error) && m.error.code === 'TEMP_PASSWORD_EXPIRED'))
    return (
      <>
        <Banner tone="warning">{t('tempExpired')}</Banner>
        <ButtonLink full href="/login">
          {t('backToLogin')}
        </ButtonLink>
      </>
    )
  const pw = fieldErrors(m.error).newPassword ?? fieldErrors(m.error).password
  return (
    <>
      <h1 className="text-[28px]">{t('welcome', { name: user.fullName.split(' ')[0] })}</h1>
      <p>{t('tempNote')}</p>
      {m.isError && !pw && <Banner tone="error">{errorMessage(m.error)}</Banner>}
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          const v = formValues(e)
          setMismatch(v.password !== v.confirm)
          if (v.password === v.confirm) m.mutate({ current: v.current, next: v.password })
        }}
      >
        <TextField
          name="current"
          type="password"
          label={t('tempPassword')}
          required
          autoComplete="current-password"
        />
        <PasswordField label={t('newPassword')} error={passwordError(pw)} />
        <TextField
          name="confirm"
          type="password"
          label={t('confirmPassword')}
          required
          autoComplete="new-password"
          error={mismatch ? t('mismatch') : null}
        />
        <Button type="submit" variant="primary" full pending={m.isPending}>
          {t('saveContinue')}
        </Button>
      </form>
    </>
  )
}
