'use client'

import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { resetPassword } from '@/lib/api/endpoints/auth'
import { fieldErrors, isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { Button, ButtonLink } from '@/components/ui/button'
import { Banner } from '@/components/ui/display'
import { TextField, formValues } from '@/components/ui/form'
import { PasswordField, usePasswordError } from '@/features/auth/password-field'

/** W1-13: success signs out every other device (DB revokes sessions). */
export default function ResetPage() {
  const t = useTranslations('auth')
  const errorMessage = useErrorMessage()
  const passwordError = usePasswordError()
  const token = useSearchParams().get('token') ?? ''
  const [mismatch, setMismatch] = useState(false)
  const m = useMutation({
    mutationFn: (pw: string) => resetPassword(token, pw),
    onSuccess: () => toast.success(t('passwordChangedToast')),
  })
  const dead = !token || (isApiError(m.error) && m.error.code.startsWith('TOKEN_'))
  const pw = fieldErrors(m.error).password
  if (m.isSuccess)
    return (
      <>
        <Banner tone="success">{t('resetDone')}</Banner>
        <ButtonLink variant="primary" full href="/login">
          {t('loginButton')}
        </ButtonLink>
      </>
    )
  if (dead)
    return (
      <>
        <Banner tone="warning">{t('resetExpired')}</Banner>
        <ButtonLink variant="primary" full href="/forgot">
          {t('requestNew')}
        </ButtonLink>
      </>
    )
  return (
    <>
      <h1 className="text-[28px]">{t('resetTitle')}</h1>
      {m.isError && !pw && <Banner tone="error">{errorMessage(m.error)}</Banner>}
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          const v = formValues(e)
          setMismatch(v.password !== v.confirm)
          if (v.password === v.confirm) m.mutate(v.password)
        }}
      >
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
          {t('save')}
        </Button>
      </form>
    </>
  )
}
