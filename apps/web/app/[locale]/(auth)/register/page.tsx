'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { anonId } from '@/lib/analytics'
import { register } from '@/lib/api/endpoints/auth'
import { fieldErrors, isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { useSession } from '@/lib/auth/session'
import type { Locale } from '@/lib/api/types'
import { useRouter } from '@/i18n/navigation'
import { Button, TextLink } from '@/components/ui/button'
import { Banner } from '@/components/ui/display'
import { Checkbox, Segmented, TextField, formValues } from '@/components/ui/form'
import { PasswordField, usePasswordError } from '@/features/auth/password-field'

/** W1-08: no phone, no social login; the anon_id links the ad visit to the signup (X-06). */
export default function RegisterPage() {
  const t = useTranslations('auth')
  const errorMessage = useErrorMessage()
  const passwordError = usePasswordError()
  const locale = useLocale()
  const router = useRouter()
  const returnTo = useSearchParams().get('returnTo')
  const { signIn } = useSession()
  const [language, setLanguage] = useState<Locale>(locale)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const fields = fieldErrors(error)
  const taken = isApiError(error) && error.code === 'EMAIL_TAKEN'
  const pwError = passwordError(fields.password)

  return (
    <>
      <h1 className="text-center text-[26px]">{t('registerTitle')}</h1>
      {error != null && !taken && !fields.password && (
        <Banner tone="error">{errorMessage(error)}</Banner>
      )}
      <form
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault()
          const v = formValues(e)
          setPending(true)
          setError(null)
          try {
            const tokens = await register({
              email: v.email,
              password: v.password,
              fullName: v.fullName,
              preferredLocale: language,
              anonId: anonId(),
            })
            signIn(tokens)
            router.replace({ pathname: '/verify', query: returnTo ? { returnTo } : {} })
          } catch (err) {
            setError(err)
          } finally {
            setPending(false)
          }
        }}
      >
        <TextField
          name="fullName"
          label={t('fullName')}
          required
          maxLength={150}
          autoComplete="name"
          placeholder="Ayesha Rahman"
          error={fields.fullName && t('fieldInvalid')}
        />
        <div className="flex flex-col gap-1.5">
          <TextField
            name="email"
            type="email"
            label={t('email')}
            required
            maxLength={254}
            autoComplete="email"
            placeholder="name@email.com"
            error={taken ? errorMessage(error) : fields.email && t('fieldInvalid')}
          />
          {taken && (
            <p className="flex gap-2 text-[13px]">
              <TextLink href="/login">{t('loginLink')}</TextLink>
              {t('or')}
              <TextLink href="/forgot">{t('forgotLink')}</TextLink>
            </p>
          )}
        </div>
        <PasswordField label={t('password')} error={pwError} />
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold">{t('interfaceLanguage')}</span>
          <Segmented
            label={t('interfaceLanguage')}
            value={language}
            onChange={setLanguage}
            options={[
              ['en', 'English'],
              ['bn', 'বাংলা'],
            ]}
          />
        </div>
        <Checkbox
          required
          name="consent"
          label={t.rich('consent', {
            terms: (c) => <TextLink href="/terms">{c}</TextLink>,
            privacy: (c) => <TextLink href="/privacy">{c}</TextLink>,
          })}
        />
        <Button type="submit" variant="primary" full pending={pending} className="py-[13px]">
          {pending ? t('creating') : t('signupButton')}
        </Button>
      </form>
      <p className="text-center text-sm text-muted">
        {t('haveAccount')} <TextLink href="/login">{t('loginLink')}</TextLink>
      </p>
    </>
  )
}
