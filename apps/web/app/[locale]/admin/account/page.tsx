'use client'

import { useTranslations } from 'next-intl'
import { PageHeader } from '@/components/ui/display'
import { ProfileForm } from '@/features/account/profile-form'

/** W3-26: name, email, language, password. */
export default function AdminAccountPage() {
  const t = useTranslations('profile')
  return (
    <div className="max-w-3xl">
      <PageHeader title={t('title')} />
      <ProfileForm />
    </div>
  )
}
