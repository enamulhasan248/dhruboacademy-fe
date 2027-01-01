'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { newIdempotencyKey } from '@/lib/api/client'
import {
  getOrder,
  payBkash,
  paymentMethods,
  type BkashAccount,
  type Order,
} from '@/lib/api/endpoints/commerce'
import { fieldErrors, isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { coursePixel, pixelEvent } from '@/lib/meta-pixel'
import { useFormat } from '@/lib/format/use-format'
import { useRouter } from '@/i18n/navigation'
import { Button, ButtonLink } from '@/components/ui/button'
import { Banner, Card, Label } from '@/components/ui/display'
import { TextField, formValues } from '@/components/ui/form'
import { QueryView } from '@/components/ui/query-view'
import { Section } from '@/components/kit/sections'
import { useMountTime } from '@/features/auth/countdown'
import { inReview } from '@/features/checkout/outcome'

/** Manual bKash (D-059): the order is placed, so the price is fixed; send the money, then give the transaction id. */
export default function BkashPage() {
  const t = useTranslations('bkash')
  const id = useSearchParams().get('order') ?? ''
  const order = useQuery({ queryKey: ['commerce', 'order', id], queryFn: () => getOrder(id) })
  const methods = useQuery({ queryKey: ['commerce', 'methods'], queryFn: paymentMethods })
  return (
    <Section>
      <h1 className="page-title">{t('title')}</h1>
      <QueryView query={order}>
        {(o) => <QueryView query={methods}>{(m) => <Pay order={o} account={m.bkash} />}</QueryView>}
      </QueryView>
    </Section>
  )
}

function Pay({ order: o, account }: { order: Order; account: BkashAccount | null }) {
  const t = useTranslations('bkash')
  const f = useFormat()
  const router = useRouter()
  const qc = useQueryClient()
  const errorMessage = useErrorMessage()
  const now = useMountTime()
  const last = o.payments.at(-1)
  const settled = o.status !== 'PENDING' || inReview(o.status, last?.status)
  const key = useRef<string | null>(null) // one Idempotency-Key per submission
  const send = useMutation({
    mutationFn: (v: Record<string, string>) => {
      key.current ??= newIdempotencyKey()
      return payBkash(
        o.id,
        { payerNumber: v.payerNumber, transactionId: v.transactionId },
        key.current,
      )
    },
    onSuccess: (r) => {
      pixelEvent(
        'AddPaymentInfo',
        coursePixel({ id: o.courseId, title: o.courseTitle, price: o.totalAmount }),
      )
      qc.setQueryData(['commerce', 'order', o.id], r)
      qc.invalidateQueries({ queryKey: ['commerce', 'myOrders'] })
    },
    onError: () => (key.current = null),
  })
  // Sent, paid or over: the result page tells the rest.
  useEffect(() => {
    if (settled) router.replace({ pathname: '/checkout/result', query: { order: o.id } })
  }, [settled, router, o.id])
  if (settled) return null

  const code = isApiError(send.error) ? send.error.code : null
  if (Date.parse(o.expiresAt) <= now || code === 'ORDER_EXPIRED')
    return (
      <Banner
        tone="warning"
        actions={
          <ButtonLink size="sm" variant="dark" href={`/checkout/${o.courseSlug}`}>
            {t('startAgain')}
          </ButtonLink>
        }
      >
        {t('expired')}
      </Banner>
    )
  if (!account)
    return (
      <Banner
        tone="warning"
        actions={
          <ButtonLink size="sm" variant="dark" href="/contact">
            {t('contact')}
          </ButtonLink>
        }
      >
        {t('off')}
      </Banner>
    )

  const fe = fieldErrors(send.error)
  const usedId = code === 'TRANSACTION_ID_USED'
  return (
    <>
      <p className="text-base text-muted">
        {t('order', { no: o.orderNo })} · {o.courseTitle}
      </p>
      {last?.status === 'FAILED' && last.method === 'BKASH' && (
        <Banner tone="error">{t('rejected', { reason: last.failureReason ?? '' })}</Banner>
      )}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
        <Card as="section" className="sm:p-8!">
          <h2 className="text-xl">{t('sendTitle')}</h2>
          <div>
            <Label>{t('amount')}</Label>
            <p className="text-3xl font-bold">{f.money(o.totalAmount)}</p>
          </div>
          <div>
            <Label>{t('number')}</Label>
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-3xl font-bold select-all">{account.number}</p>
              <CopyButton text={account.number} />
            </div>
          </div>
          <p className="text-base">
            {t(account.accountType === 'MERCHANT' ? 'stepsMerchant' : 'stepsPersonal')}
          </p>
          {account.qrUrl && (
            <>
              <p className="text-base">{t('stepsQr')}</p>
              {/* eslint-disable-next-line @next/next/no-img-element -- API image redirect, not a static asset */}
              <img
                src={account.qrUrl}
                alt={t('qrAlt', { number: account.number })}
                className="w-full max-w-60 rounded-xl bg-cream"
              />
            </>
          )}
          {account.instructions && (
            <p className="text-base break-words whitespace-pre-line">{account.instructions}</p>
          )}
          <p className="text-sm text-muted">{t('deadline', { time: f.dateTime(o.expiresAt) })}</p>
        </Card>
        <Card as="section" className="sm:p-8!">
          <h2 className="text-xl">{t('detailsTitle')}</h2>
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault()
              send.mutate(formValues(e))
            }}
          >
            <TextField
              name="payerNumber"
              type="tel"
              label={t('payerNumber')}
              hint={t('payerNumberHint')}
              error={fe.payerNumber && t('payerNumberInvalid')}
              autoComplete="tel-national"
              maxLength={20}
              required
            />
            <TextField
              name="transactionId"
              label={t('transactionId')}
              hint={t('transactionIdHint')}
              error={
                usedId ? errorMessage(send.error) : fe.transactionId && t('transactionIdInvalid')
              }
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={30}
              required
            />
            {send.isError && !usedId && !fe.payerNumber && !fe.transactionId && (
              <Banner tone="error">{errorMessage(send.error)}</Banner>
            )}
            <Button type="submit" variant="primary" full pending={send.isPending}>
              {t('submit')}
            </Button>
          </form>
          <p className="text-base">{t('after')}</p>
        </Card>
      </div>
    </>
  )
}

function CopyButton({ text }: { text: string }) {
  const t = useTranslations('bkash')
  const [copied, setCopied] = useState(false)
  return (
    <Button
      size="sm"
      onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true))}
    >
      <span aria-live="polite">{copied ? t('copied') : t('copy')}</span>
    </Button>
  )
}
