'use client'

import { useTranslations } from 'next-intl'
import { PageHeader } from '@/components/ui/display'
import { PageBody } from '@/components/kit/sections'
import { ProfileForm } from '@/features/account/profile-form'

/** W2-20: photo, name, headline + bio (shown on the public teacher profile), language, password. */
export default function StudioAccountPage() {
  const t = useTranslations('profile')
  return (
    <PageBody narrow>
      <PageHeader title={t('title')} />
      <ProfileForm teacher />
    </PageBody>
  )
}
