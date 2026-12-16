'use client'

import { useTranslations } from 'next-intl'
import { usePathname } from '@/i18n/navigation'
import { ButtonLink } from '@/components/ui/button'

/** Auth header action: “Log in” on the sign-up page, “Sign up” everywhere else. */
export function AuthSwitchLink() {
  const t = useTranslations('nav')
  const onRegister = usePathname() === '/register'
  return onRegister ? (
    <ButtonLink size="sm" href="/login">
      {t('login')}
    </ButtonLink>
  ) : (
    <ButtonLink size="sm" variant="primary" href="/register">
      {t('signup')}
    </ButtonLink>
  )
}
