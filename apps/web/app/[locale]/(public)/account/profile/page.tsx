'use client'

import { useTranslations } from 'next-intl'
import { PageHeader } from '@/components/ui/display'
import { ProfileForm } from '@/features/account/profile-form'

/** W1-15: photo, name, email (students: read-only), language, change password. No phone field (Q14). */
export default function ProfilePage() {
  const t = useTranslations('profile')
  return (
    <>
      <PageHeader title={t('title')} />
      <ProfileForm />
    </>
  )
}
