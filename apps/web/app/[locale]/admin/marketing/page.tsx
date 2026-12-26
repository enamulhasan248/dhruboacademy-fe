'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  marketingSettings,
  saveMarketing,
  testMarketing,
  type MarketingSettings,
} from '@/lib/api/endpoints/admin'
import { fieldErrors } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { Button } from '@/components/ui/button'
import { Banner, Card, PageHeader, Tag } from '@/components/ui/display'
import { Switch, TextField } from '@/components/ui/form'
import { QueryView } from '@/components/ui/query-view'

const KEY = ['admin', 'marketing']

/** Meta & Google (D-060, Super Admin only): the codes that connect the site to Meta ads and Google Search. */
export default function MarketingPage() {
  const t = useTranslations('admin.marketing')
  const p = useTranslations('admin.perm')
  const q = useQuery({ queryKey: KEY, queryFn: marketingSettings })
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
      <QueryView query={q}>{(m) => <MarketingForm saved={m} />}</QueryView>
    </>
  )
}

function MarketingForm({ saved }: { saved: MarketingSettings }) {
  const t = useTranslations('admin.marketing')
  const qc = useQueryClient()
  const errorMessage = useErrorMessage()
  const [v, setV] = useState(saved)
  const [accessToken, setAccessToken] = useState('')
  const set = (change: Partial<MarketingSettings>) => setV((old) => ({ ...old, ...change }))
  const save = useMutation({
    mutationFn: () => {
      const { enabled, pixelId, testEventCode, domainCode, googleCode } = v
      return saveMarketing({ enabled, pixelId, testEventCode, domainCode, googleCode, accessToken })
    },
    onSuccess: (r) => {
      setV(r)
      setAccessToken('')
      qc.setQueryData(KEY, r)
      toast.success(t('saved'))
    },
  })
  const test = useMutation({ mutationFn: testMarketing })
  const fields = fieldErrors(save.error)
  const wrong = (k: string) => fields[k] && t(fields[k] === 'REQUIRED' ? 'required' : 'invalid')
  const unsaved = accessToken !== '' || JSON.stringify(v) !== JSON.stringify(saved)
  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        test.reset()
        save.mutate()
      }}
    >
      {saved.enabled && saved.testEventCode && <Banner tone="warning">{t('testing')}</Banner>}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[2fr_1fr]">
        <Card as="section">
          <h2 className="text-lg">{t('meta')}</h2>
          <p className="text-sm text-body">{t('metaSub')}</p>
          <Switch
            label={t('enabled')}
            checked={v.enabled}
            onChange={(enabled) => set({ enabled })}
          />
          <TextField
            label={t('pixelId')}
            hint={t('pixelIdHint')}
            inputMode="numeric"
            maxLength={20}
            value={v.pixelId}
            onChange={(e) => set({ pixelId: e.target.value })}
            error={wrong('pixelId')}
          />
          <TextField
            label={t('token')}
            hint={saved.hasToken ? t('tokenSaved') : t('tokenHint')}
            placeholder={saved.hasToken ? '••••••••••••' : undefined}
            type="password"
            autoComplete="new-password"
            maxLength={1000}
            value={accessToken}
            onChange={(e) => setAccessToken(e.target.value)}
            error={wrong('accessToken')}
          />
          <TextField
            label={t('testCode')}
            hint={t('testCodeHint')}
            autoComplete="off"
            maxLength={40}
            value={v.testEventCode}
            onChange={(e) => set({ testEventCode: e.target.value })}
            error={wrong('testEventCode')}
          />
          <div className="flex flex-col items-start gap-2">
            <Button
              size="sm"
              pending={test.isPending}
              disabled={unsaved || !saved.hasToken || !saved.pixelId || !saved.testEventCode}
              onClick={() => test.mutate()}
            >
              {t('test')}
            </Button>
            <p className="text-sm text-muted">{t('testHint')}</p>
          </div>
          {test.data &&
            (test.data.sent ? (
              <Banner tone="info">{t('testSent')}</Banner>
            ) : (
              <Banner tone="error">{t('testFailed', { reason: test.data.error ?? '' })}</Banner>
            ))}
          {test.isError && <Banner tone="error">{errorMessage(test.error)}</Banner>}
        </Card>
        <Card as="section">
          <h2 className="text-lg">{t('codes')}</h2>
          <p className="text-sm text-body">{t('codesSub')}</p>
          <TextField
            label={t('domainCode')}
            hint={t('domainCodeHint')}
            autoComplete="off"
            value={v.domainCode}
            onChange={(e) => set({ domainCode: e.target.value })}
            error={wrong('domainCode')}
          />
          <TextField
            label={t('googleCode')}
            hint={t('googleCodeHint')}
            autoComplete="off"
            value={v.googleCode}
            onChange={(e) => set({ googleCode: e.target.value })}
            error={wrong('googleCode')}
          />
        </Card>
      </div>
      {save.isError && !Object.keys(fields).length && (
        <Banner tone="error">{errorMessage(save.error)}</Banner>
      )}
      <div>
        <Button type="submit" variant="primary" pending={save.isPending}>
          {t('save')}
        </Button>
      </div>
    </form>
  )
}
