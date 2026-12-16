'use client'

import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { forgotPassword } from '@/lib/api/endpoints/auth'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { Button, ButtonLink, TextLink } from '@/components/ui/button'
import { Banner } from '@/components/ui/display'
import { TextField, formValues } from '@/components/ui/form'

/** W1-12: the same confirmation whether or not the email exists (no account probing). */
export default function ForgotPage() {
  const t = useTranslations('auth')
  const errorMessage = useErrorMessage()
  const m = useMutation({ mutationFn: forgotPassword })
  if (m.isSuccess)
    return (
      <>
        <Banner tone="success">{t('forgotSent')}</Banner>
        <ButtonLink full href="/login">
          {t('backToLogin')}
        </ButtonLink>
      </>
    )
  return (
    <>
      <h1 className="text-[30px]">{t('forgotTitle')}</h1>
      <p className="text-sm text-muted">{t('forgotBody')}</p>
      {m.isError && <Banner tone="error">{errorMessage(m.error)}</Banner>}
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          m.mutate(formValues(e).email)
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
        <Button type="submit" variant="primary" full pending={m.isPending}>
          {t('sendLink')}
        </Button>
      </form>
      <TextLink href="/login">{t('backToLogin')}</TextLink>
    </>
  )
}
