'use client'

import { useTranslations } from 'next-intl'
import { Card, PageHeader } from '@/components/ui/display'
import { DataTable } from '@/components/ui/table'
import { PageBody } from '@/components/kit/sections'
import { LIMITS } from '@/features/studio/media-upload'

/** W2-21: accepted types and limits (the same table the upload widget enforces), video and PDF tips. */
export default function UploadGuidePage() {
  const t = useTranslations('studio.guide')
  const k = useTranslations('studio.media.kind')
  return (
    <PageBody narrow>
      <PageHeader title={t('title')} />
      <DataTable
        rows={Object.entries(LIMITS)}
        rowKey={([kind]) => kind}
        columns={[
          { key: 'k', header: t('type'), cell: ([kind]) => <b>{k(kind as 'VIDEO')}</b> },
          { key: 'f', header: t('formats'), cell: ([, l]) => l.label.split(' · ')[0] },
          { key: 's', header: t('max'), cell: ([, l]) => l.label.split(' · ')[1] },
        ]}
      />
      <Card>
        <h2 className="text-base">{t('videoTitle')}</h2>
        <p className="text-sm">{t('videoBody')}</p>
      </Card>
      <Card>
        <h2 className="text-base">{t('pdfTitle')}</h2>
        <p className="text-sm">{t('pdfBody')}</p>
      </Card>
      <p className="text-[13px] text-muted">{t('stuck')}</p>
    </PageBody>
  )
}
