'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import {
  paymentMethodSettings,
  saveBkash,
  type BkashSettings,
  type PaymentMethodSettings,
} from '@/lib/api/endpoints/admin'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/dialog'
import { Banner, Card, PageHeader, Tag } from '@/components/ui/display'
import { Segmented, Switch, TextArea, TextField } from '@/components/ui/form'
import { QueryView } from '@/components/ui/query-view'
import { ImageSlot } from '@/features/site/site-editor'

/** Payment methods (D-059, Super Admin only): the bKash account students pay to, and SSLCommerz for later. */
export default function PaymentMethodsPage() {
  const t = useTranslations('admin.paymentMethods')
  const p = useTranslations('admin.perm')
  const q = useQuery({ queryKey: ['admin', 'paymentMethods'], queryFn: paymentMethodSettings })
  return (
    <>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2.5">
            {t('title')} <Tag color="bg-yellow">{p('superOnly')}</Tag>
          </span>
        }
        sub={t('sub')}
      />
      <QueryView query={q}>
        {(m) => (
          <>
            {!m.bkash.enabled && !m.sslcommerz.enabled && (
              <Banner tone="warning">{t('noneOn')}</Banner>
            )}
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[2fr_1fr]">
              <BkashCard saved={m.bkash} />
              <SslcommerzCard {...m.sslcommerz} />
            </div>
          </>
        )}
      </QueryView>
    </>
  )
}

function BkashCard({ saved }: { saved: BkashSettings }) {
  const t = useTranslations('admin.paymentMethods')
  const qc = useQueryClient()
  const [v, setV] = useState(saved)
  const [asking, setAsking] = useState(false)
  const set = (change: Partial<BkashSettings>) => setV((old) => ({ ...old, ...change }))
  return (
    <Card as="section">
      <h2 className="text-lg">{t('bkash')}</h2>
      <p className="text-sm text-body">{t('bkashSub')}</p>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          setAsking(true)
        }}
      >
        <Switch label={t('enabled')} checked={v.enabled} onChange={(enabled) => set({ enabled })} />
        <TextField
          label={t('number')}
          hint={t('numberHint')}
          type="tel"
          inputMode="numeric"
          pattern="01[3-9][0-9]{8}"
          title={t('numberHint')}
          required={v.enabled}
          value={v.number}
          onChange={(e) =>
            set({ number: e.target.value.replace(/[\s-]/g, '').replace(/^\+?88(?=01)/, '') })
          }
        />
        <div className="flex flex-col items-start gap-1.5">
          <span className="text-sm font-semibold">{t('accountType')}</span>
          <Segmented
            label={t('accountType')}
            value={v.accountType}
            onChange={(accountType) => set({ accountType })}
            options={[
              ['PERSONAL', t('personal')],
              ['MERCHANT', t('merchant')],
            ]}
          />
        </div>
        <div className="max-w-xs">
          <ImageSlot
            label={t('qr')}
            empty={t('qrEmpty')}
            src={v.qrUrl ?? ''}
            original={saved.qrUrl ?? ''}
            onChange={(url) => set({ qrUrl: url || null })}
            onRemove={() => set({ qrUrl: null })}
          />
        </div>
        <TextArea
          label={t('instructions')}
          hint={t('instructionsHint')}
          rows={3}
          maxLength={500}
          value={v.instructions ?? ''}
          onChange={(e) => set({ instructions: e.target.value })}
        />
        <div>
          <Button type="submit" variant="primary">
            {t('save')}
          </Button>
        </div>
      </form>
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title={t('saveTitle')}
        body={v.enabled ? t('saveOn', { number: v.number }) : t('saveOff')}
        onConfirm={async () => {
          const r = await saveBkash(v)
          setV(r.bkash)
          qc.setQueryData(['admin', 'paymentMethods'], r)
        }}
      />
    </Card>
  )
}

/** Off until its gateway is connected; the switch then starts working here. */
function SslcommerzCard({ enabled, connected }: PaymentMethodSettings['sslcommerz']) {
  const t = useTranslations('admin.paymentMethods')
  return (
    <Card as="section">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg">{t('sslcommerz')}</h2>
        {!connected && <Tag color="bg-yellow">{t('notConnected')}</Tag>}
      </div>
      <p className="text-sm text-body">{t('sslcommerzSub')}</p>
      <Switch
        label={t('sslcommerzEnabled')}
        sub={connected ? undefined : t('notConnectedHint')}
        checked={enabled}
        onChange={() => {}}
        disabled
      />
    </Card>
  )
}
