'use client'

import { useTranslations } from 'next-intl'
import { useSession } from '@/lib/auth/session'
import { useRouter } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'

/** W1-14: plain message, support email, Log out. No course access. */
export default function SuspendedPage() {
  const t = useTranslations('auth')
  const { logout, status } = useSession()
  const router = useRouter()
  return (
    <>
      <div className="flex size-16 items-center justify-center rule bg-orange">
        <Icon name="ban" size={30} />
      </div>
      <h1 className="text-[28px]">{t('suspendedTitle')}</h1>
      <p>
        {t('suspendedBody')}{' '}
        <a href="mailto:support@dhruboacademy.com" className="font-bold text-link underline">
          support@dhruboacademy.com
        </a>
      </p>
      <Button
        full
        onClick={async () => {
          if (status === 'authenticated') await logout().catch(() => undefined)
          router.replace('/login')
        }}
      >
        {t('logout')}
      </Button>
    </>
  )
}
