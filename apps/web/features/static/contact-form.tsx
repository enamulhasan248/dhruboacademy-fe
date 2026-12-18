'use client'

import { toast } from 'sonner'

import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { sendContact } from '@/lib/api/endpoints/community'
import { fieldErrors } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { useSession } from '@/lib/auth/session'
import { Button } from '@/components/ui/button'
import { Banner } from '@/components/ui/display'
import { TextArea, TextField, formValues } from '@/components/ui/form'
import { Icon } from '@/components/ui/icon'

// Labels in both languages: the admin preview draws this form in either one (see features/site).
const T = {
  title: { en: 'Send a message', bn: 'বার্তা পাঠান' },
  name: { en: 'Name', bn: 'নাম' },
  namePh: { en: 'Enter your full name', bn: 'আপনার পূর্ণ নাম লিখুন' },
  reach: { en: 'Email or Phone', bn: 'ইমেইল বা ফোন' },
  reachPh: { en: 'yourname@example.com or +880…', bn: 'yourname@example.com অথবা +880…' },
  message: { en: 'Message', bn: 'বার্তা' },
  messagePh: {
    en: 'How can we help with your HSC Science prep?',
    bn: 'এইচএসসি বিজ্ঞানের প্রস্তুতিতে কীভাবে সাহায্য করতে পারি?',
  },
  submit: { en: 'Submit', bn: 'পাঠান' },
  invalid: {
    en: 'Please check this field.',
    bn: 'এই ঘরটি আবার দেখুন।',
  },
  reachInvalid: {
    en: 'Enter a valid email or Bangladeshi phone number',
    bn: 'সঠিক ইমেইল বা ফোন নম্বর দিন',
  },
  sent: { en: 'Message sent', bn: 'বার্তা পাঠানো হয়েছে' },
  sentBody: {
    en: 'Thanks! Our team will reply soon. Check your email or phone.',
    bn: 'ধন্যবাদ! আমাদের টিম শিগগিরই উত্তর দেবে।',
  },
  again: { en: 'Send another message', bn: 'আরেকটি বার্তা পাঠান' },
}
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const BD_PHONE = /^\+?(880)?[\s-]?0?1\d{3}[\s-]?\d{6}$/

/** W1-28 contact form (Brief Q12, NEW): stored for the admin inbox. */
export function ContactForm({
  locale,
  note,
  preview,
}: {
  locale: string
  note?: string
  preview?: boolean
}) {
  const L = (x: { en: string; bn: string }) => (locale === 'bn' ? x.bn : x.en)
  const { user } = useSession()
  const errorMessage = useErrorMessage()
  const [sent, setSent] = useState(false)
  const [reachError, setReachError] = useState(false)
  const m = useMutation({
    mutationFn: (v: Record<string, string>) => {
      const reach = v.reach.trim()
      return sendContact({
        name: v.name,
        ...(EMAIL.test(reach) ? { email: reach } : { phone: reach }),
        message: v.message,
        locale: locale === 'bn' ? 'bn' : 'en',
      })
    },
    onSuccess: () => (setSent(true), toast.success(L(T.sent))),
  })
  const fields = fieldErrors(m.error)
  return (
    <div className="flex flex-col gap-4 glass bg-white/72! p-5 sm:p-7 dark:border-[rgb(52_211_153/0.35)]! dark:bg-[linear-gradient(180deg,rgb(16_185_129/.06),rgb(14_22_20/.8))]!">
      <div className="text-[12px] font-semibold tracking-[.08em] text-muted uppercase dark:-mx-1 dark:flex dark:items-center dark:gap-2.5 dark:border-b dark:border-line dark:pb-3.5 dark:text-base dark:tracking-normal dark:text-ink dark:normal-case [:lang(bn)_&]:tracking-normal">
        <span
          aria-hidden
          className="hidden size-2 rounded-full bg-[#34d399] shadow-[0_0_8px_#34d399] dark:inline-block"
        />
        {L(T.title)}
      </div>
      {sent ? (
        <div className="flex animate-fade-in flex-col items-start gap-3.5 py-[18px]" role="status">
          <span className="flex size-[52px] items-center justify-center rounded-full bg-[#d1fae5] text-[#047857] dark:bg-[rgb(16_185_129/0.15)] dark:text-[#34d399]">
            <Icon name="check" size={26} />
          </span>
          <h3 className="text-xl">{L(T.sent)}</h3>
          <p className="text-body">{L(T.sentBody)}</p>
          <Button size="sm" onClick={() => setSent(false)}>
            {L(T.again)}
          </Button>
        </div>
      ) : (
        <form
          className="flex flex-col gap-4"
          inert={preview}
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            const v = formValues(e)
            const reach = v.reach.trim()
            const ok = EMAIL.test(reach) || BD_PHONE.test(reach.replace(/\s/g, ''))
            setReachError(!ok)
            if (ok) m.mutate(v)
          }}
        >
          <TextField
            name="name"
            label={L(T.name)}
            placeholder={L(T.namePh)}
            required
            maxLength={150}
            defaultValue={user?.fullName}
            autoComplete="name"
            error={fields.name && L(T.invalid)}
          />
          <TextField
            name="reach"
            label={L(T.reach)}
            placeholder={L(T.reachPh)}
            required
            maxLength={254}
            defaultValue={user?.email}
            autoComplete="email"
            error={reachError || fields.email || fields.phone ? L(T.reachInvalid) : undefined}
          />
          <TextArea
            name="message"
            label={L(T.message)}
            placeholder={L(T.messagePh)}
            required
            maxLength={5000}
            rows={5}
            error={fields.message && L(T.invalid)}
          />
          {m.isError && !Object.keys(fields).length && (
            <Banner tone="error">{errorMessage(m.error)}</Banner>
          )}
          <Button
            type="submit"
            variant="primary"
            full
            trailing="arrow"
            pending={m.isPending}
            className="py-3.5"
          >
            {L(T.submit)}
          </Button>
        </form>
      )}
      {!sent && note && (
        <p className="flex items-center gap-1.5 text-[11.5px] text-muted dark:justify-center dark:text-center">
          <Icon name="check" size={13} className="hidden text-[#34d399] dark:inline" />
          {note}
        </p>
      )}
    </div>
  )
}
