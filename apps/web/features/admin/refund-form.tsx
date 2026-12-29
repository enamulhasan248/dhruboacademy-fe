'use client'

import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { useRef, useState } from 'react'
import { newIdempotencyKey } from '@/lib/api/client'
import { createRefund, type AdminOrder } from '@/lib/api/endpoints/admin'
import { isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { useFormat } from '@/lib/format/use-format'
import { Button } from '@/components/ui/button'
import { Banner, Card } from '@/components/ui/display'
import { Segmented, Switch, TextArea, TextField } from '@/components/ui/form'

/**
 * W3-12 create refund: remaining amount, method, reference (manual), revoke switch, window override with reason.
 * The DB enforces the paid limit, the refund window and the reference; this form only makes them visible.
 */
export function RefundForm({ order, onDone }: { order: AdminOrder; onDone: () => void }) {
  const t = useTranslations('admin.refund')
  const f = useFormat()
  const errorMessage = useErrorMessage()
  const remaining = Number(order.totalAmount) - Number(order.refundedAmount)
  const [amount, setAmount] = useState(String(remaining))
  const [method, setMethod] = useState<'GATEWAY' | 'MANUAL'>('MANUAL')
  const byHand = order.payments.some((p) => p.status === 'VALIDATED' && p.method === 'BKASH')
  const [reference, setReference] = useState('')
  const [reason, setReason] = useState('')
  const [revoke, setRevoke] = useState(true)
  const [override, setOverride] = useState(false)
  const [overrideReason, setOverrideReason] = useState('')
  const key = useRef<string | null>(null) // one Idempotency-Key per refund attempt
  const m = useMutation({
    mutationFn: () => {
      key.current ??= newIdempotencyKey()
      return createRefund(
        {
          orderId: order.id,
          amount: Number(amount),
          reason: reason.trim(),
          method,
          revokeAccess: revoke,
          ...(override && { overrideWindow: true, overrideReason: overrideReason.trim() }),
          ...(method === 'MANUAL' && reference.trim() && { externalReference: reference.trim() }),
        },
        key.current,
      )
    },
    onSuccess: () => {
      key.current = null
      toast.success(t('createdToast'))
      onDone()
    },
    onError: () => (key.current = null),
  })
  const windowClosed = isApiError(m.error) && m.error.code === 'REFUND_WINDOW_CLOSED'
  return (
    <Card as="section">
      <h2 className="text-base">{t('title')}</h2>
      <p className="text-sm">{t('remaining', { amount: f.money(remaining) })}</p>
      <form
        className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault()
          m.mutate()
        }}
      >
        <TextField
          type="number"
          min={0.01}
          max={remaining}
          step="0.01"
          label={t('amount')}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
        />
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-bold">{t('method')}</span>
          {byHand ? (
            <p className="text-sm">{t('manualOnly')}</p>
          ) : (
            <Segmented
              label={t('method')}
              value={method}
              onChange={setMethod}
              options={[
                ['MANUAL', t('manual')],
                ['GATEWAY', t('gateway')],
              ]}
            />
          )}
        </div>
        {method === 'MANUAL' && (
          <TextField
            wrap="sm:col-span-2"
            label={t('reference')}
            hint={t('referenceHint')}
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            maxLength={150}
          />
        )}
        <TextArea
          wrap="sm:col-span-2"
          label={t('reason')}
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          required
          maxLength={500}
        />
        <div className="sm:col-span-2">
          <Switch label={t('revoke')} sub={t('revokeHint')} checked={revoke} onChange={setRevoke} />
        </div>
        {(override || windowClosed) && (
          <div className="flex flex-col gap-3 sm:col-span-2">
            <Switch
              label={t('override')}
              sub={t('overrideHint')}
              checked={override}
              onChange={setOverride}
            />
            {override && (
              <TextField
                label={t('overrideReason')}
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                required
                maxLength={500}
              />
            )}
          </div>
        )}
        {m.isError && (
          <div className="sm:col-span-2">
            <Banner tone="error">{errorMessage(m.error)}</Banner>
          </div>
        )}
        <div>
          <Button
            type="submit"
            variant="danger"
            pending={m.isPending}
            disabled={remaining <= 0 || !reason.trim()}
          >
            {t('create')}
          </Button>
        </div>
      </form>
    </Card>
  )
}
