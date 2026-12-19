'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useFormat } from '@/lib/format/use-format'
import { ButtonLink } from '@/components/ui/button'
import { Card, PageHeader, StatusBadge } from '@/components/ui/display'
import { Icon, type IconName } from '@/components/ui/icon'
import { DataTable } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { sitePagesQuery } from '@/features/site/queries'

const RULES = [
  ['layers', 'canChange'],
  ['shield', 'fixed'],
  ['history', 'safe'],
] as const satisfies readonly (readonly [IconName, string])[]

/** W3-28 (NEW): public information pages whose text and images admins can change. */
export default function SitePagesPage() {
  const t = useTranslations('admin.site')
  const f = useFormat()
  const q = useQuery(sitePagesQuery)
  return (
    <>
      <PageHeader title={t('title')} sub={t('sub')} />
      <QueryView query={q}>
        {(rows) => (
          <DataTable
            rows={rows}
            rowKey={(r) => r.page}
            href={(r) => `/admin/site-pages/${r.page}`}
            columns={[
              {
                key: 'p',
                header: t('page'),
                cell: (r) => (
                  <span className="flex flex-col">
                    <b className="font-semibold">{t(`pages.${r.page as 'about'}`)}</b>
                    <span className="text-xs text-muted">
                      {t(`slotsSummary.${r.page as 'about'}`)}
                    </span>
                  </span>
                ),
              },
              {
                key: 'a',
                header: t('address'),
                cell: (r) => (
                  <code className="text-xs text-body">
                    {r.page === 'home' || r.page === 'homepage'
                      ? t('homeAddress')
                      : `/en/${r.page}`}
                  </code>
                ),
              },
              {
                key: 's',
                header: t('status'),
                cell: (r) => (
                  <StatusBadge
                    status={r.hasDraft ? 'HAS_DRAFT' : r.version ? 'PUBLISHED' : 'DRAFT'}
                  />
                ),
              },
              {
                key: 'v',
                header: t('liveVersion'),
                cell: (r) =>
                  r.version ? `v${r.version} · ${f.dateTime(r.publishedAt!)}` : t('builtIn'),
              },
              { key: 'b', header: t('publishedBy'), cell: (r) => r.publishedBy?.fullName ?? '—' },
              {
                key: 'e',
                header: '',
                cell: (r) => (
                  <ButtonLink
                    href={`/admin/site-pages/${r.page}`}
                    size="sm"
                    variant="primary"
                    icon="edit"
                  >
                    {t('edit')}
                  </ButtonLink>
                ),
              },
            ]}
          />
        )}
      </QueryView>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {RULES.map(([icon, key]) => (
          <Card key={key}>
            <span className="flex size-9 items-center justify-center rounded-[10px] border border-glass-edge bg-surface text-accent">
              <Icon name={icon} size={18} />
            </span>
            <h3 className="text-base">{t(`rules.${key}`)}</h3>
            <p className="text-[12px] text-muted">{t(`rules.${key}Body`)}</p>
          </Card>
        ))}
      </div>
    </>
  )
}
