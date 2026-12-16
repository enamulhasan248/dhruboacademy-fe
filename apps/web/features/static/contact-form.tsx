'use client'

import { useMutation } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { sendContact } from '@/lib/api/endpoints/community'
import { fieldErrors } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { useSession } from '@/lib/auth/session'
import { Button } from '@/components/ui/button'
import { Banner, Card } from '@/components/ui/display'
import { TextArea, TextField, formValues } from '@/components/ui/form'

/** W1-28 short contact form (Brief Q12, NEW): stored for the admin inbox. */
export function ContactForm() {
  const t = useTranslations('static.contact')
  const locale = useLocale()
  const { user } = useSession()
  const errorMessage = useErrorMessage()
  const [sent, setSent] = useState(false)
  const m = useMutation({
    mutationFn: (v: Record<string, string>) =>
      sendContact({ name: v.name, email: v.email, message: v.message, locale }),
    onSuccess: () => setSent(true),
  })
  const fields = fieldErrors(m.error)
  if (sent) return <Banner tone="success">{t('sent')}</Banner>
  return (
    <Card>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          m.mutate(formValues(e))
        }}
      >
        <TextField
          name="name"
          label={t('name')}
          required
          maxLength={150}
          defaultValue={user?.fullName}
          autoComplete="name"
          error={fields.name && t('invalid')}
        />
        <TextField
          name="email"
          type="email"
          label={t('email')}
          required
          maxLength={254}
          defaultValue={user?.email}
          autoComplete="email"
          error={fields.email && t('invalid')}
        />
        <TextArea
          name="message"
          label={t('message')}
          required
          maxLength={5000}
          rows={5}
          error={fields.message && t('invalid')}
        />
        {m.isError && !Object.keys(fields).length && (
          <Banner tone="error">{errorMessage(m.error)}</Banner>
        )}
        <div>
          <Button type="submit" variant="primary" size="sm" pending={m.isPending}>
            {t('send')}
          </Button>
        </div>
      </form>
    </Card>
  )
}
