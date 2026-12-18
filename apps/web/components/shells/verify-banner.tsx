'use client'

import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { resendVerification } from '@/lib/api/endpoints/auth'
import { useSession } from '@/lib/auth/session'
import { Button } from '@/components/ui/button'
import { Banner } from '@/components/ui/display'

/** Kit: email-verify banner. Unverified users can learn but not buy (Brief Q5). */
export function VerifyBanner() {
  const t = useTranslations('account')
  const { user } = useSession()
  const m = useMutation({
    mutationFn: resendVerification,
    onSuccess: () => toast.success(t('verifySentToast')),
  })
  if (!user || user.emailVerifiedAt) return null
  return (
    <Banner
      tone="warning"
      actions={
        <Button
          size="sm"
          variant="dark"
          pending={m.isPending}
          disabled={m.isSuccess}
          onClick={() => m.mutate()}
        >
          {m.isSuccess ? t('verifySent') : t('verifyResend')}
        </Button>
      }
    >
      {t('verifyBanner', { email: user.email })}
    </Banner>
  )
}
