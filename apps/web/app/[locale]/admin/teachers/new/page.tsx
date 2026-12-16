'use client'

import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { createTeacher } from '@/lib/api/endpoints/admin'
import { isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import type { Locale } from '@/lib/api/types'
import { Button, ButtonLink } from '@/components/ui/button'
import { Banner, Card, PageHeader } from '@/components/ui/display'
import { Segmented, Switch, TextArea, TextField, formValues } from '@/components/ui/form'

/** W3-04: create a teacher; the temporary password is shown once (72 h, changed at first login). */
export default function CreateTeacherPage() {
  const t = useTranslations('admin.newTeacher')
  const errorMessage = useErrorMessage()
  const [language, setLanguage] = useState<Locale>('bn')
  const [welcome, setWelcome] = useState(true)
  const [copied, setCopied] = useState(false)
  const m = useMutation({
    mutationFn: (v: Record<string, string>) =>
      createTeacher({
        email: v.email,
        fullName: v.fullName,
        preferredLocale: language,
        headline: v.headline || undefined,
        bio: v.bio || undefined,
        sendWelcome: welcome,
      }),
  })
  if (m.data)
    return (
      <div className="flex max-w-xl flex-col gap-4">
        <Banner tone="success">{t('created', { name: m.data.user.fullName })}</Banner>
        <Card>
          <p className="text-sm">{t('tempLabel')}</p>
          <code className="rule bg-yellow px-3 py-2 font-mono text-lg break-all">
            {m.data.tempPassword}
          </code>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() =>
                navigator.clipboard.writeText(m.data.tempPassword).then(() => setCopied(true))
              }
            >
              {copied ? t('copied') : t('copy')}
            </Button>
          </div>
          <p className="text-xs text-muted">{t('tempNote')}</p>
          <p className="text-sm">
            {welcome ? t('welcomeSent', { email: m.data.user.email }) : t('welcomeNotSent')}
          </p>
        </Card>
        <div className="flex gap-2">
          <ButtonLink href={`/admin/users/${m.data.user.id}`}>{t('openUser')}</ButtonLink>
          <Button variant="ghost" onClick={() => (m.reset(), setCopied(false))}>
            {t('another')}
          </Button>
        </div>
      </div>
    )
  const taken = isApiError(m.error) && m.error.code === 'EMAIL_TAKEN'
  return (
    <>
      <PageHeader title={t('title')} />
      <form
        className="flex max-w-xl flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          m.mutate(formValues(e))
        }}
      >
        <TextField name="fullName" label={t('fullName')} required maxLength={150} />
        <TextField
          name="email"
          type="email"
          label={t('email')}
          required
          maxLength={254}
          error={taken ? errorMessage(m.error) : null}
        />
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-bold">{t('language')}</span>
          <Segmented
            label={t('language')}
            value={language}
            onChange={setLanguage}
            options={[
              ['en', 'English'],
              ['bn', 'বাংলা'],
            ]}
          />
        </div>
        <TextField name="headline" label={t('headline')} maxLength={160} />
        <TextArea name="bio" label={t('bio')} maxLength={5000} rows={4} />
        <Switch
          label={t('welcome')}
          sub={t('welcomeHint')}
          checked={welcome}
          onChange={setWelcome}
        />
        {m.isError && !taken && <Banner tone="error">{errorMessage(m.error)}</Banner>}
        <div>
          <Button type="submit" variant="primary" pending={m.isPending}>
            {t('create')}
          </Button>
        </div>
      </form>
    </>
  )
}
