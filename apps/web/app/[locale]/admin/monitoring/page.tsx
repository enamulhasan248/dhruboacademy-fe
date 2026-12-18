'use client'

import { Can } from '@/components/auth/can'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { useState } from 'react'
import { contactMessages, emails, handleContact, sharing, signIns } from '@/lib/api/endpoints/admin'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { Card, PageHeader, StatusBadge, Tag } from '@/components/ui/display'
import { SelectField } from '@/components/ui/form'
import { DataTable, Pager } from '@/components/ui/table'
import { Tabs } from '@/components/ui/tabs'
import { QueryView } from '@/components/ui/query-view'

/** W3-25 (NEW): possible account sharing, sign-in problems, email delivery, contact form inbox. */
export default function MonitoringPage() {
  const t = useTranslations('admin.monitoring')
  return (
    <>
      <PageHeader title={t('title')} />
      <Tabs
        label={t('title')}
        tabs={[
          { id: 'contact', label: t('contact'), content: () => <Contact /> },
          { id: 'sharing', label: t('sharing'), content: () => <Sharing /> },
          { id: 'signins', label: t('signIns'), content: () => <SignIns /> },
          { id: 'emails', label: t('emails'), content: () => <Emails /> },
        ]}
      />
    </>
  )
}

function Contact() {
  const t = useTranslations('admin.monitoring')
  const s = useTranslations('status')
  const c = useTranslations('common')
  const f = useFormat()
  const qc = useQueryClient()
  const [status, setStatus] = useState('NEW')
  const [page, setPage] = useState(1)
  const q = useQuery({
    queryKey: ['admin', 'contact', status, page],
    queryFn: () => contactMessages({ status: status || undefined, page, pageSize: 20 }),
    placeholderData: keepPreviousData,
  })
  return (
    <div className="flex flex-col gap-3">
      <SelectField
        wrap="w-40"
        label={t('status')}
        value={status}
        onChange={(e) => (setStatus(e.target.value), setPage(1))}
        options={[
          ['', c('all')],
          ['NEW', s('NEW')],
          ['HANDLED', s('HANDLED')],
        ]}
      />
      <QueryView query={q}>
        {(p) => (
          <>
            {p.items.length ? (
              p.items.map((m) => (
                <Card key={m.id}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm">
                      <b>{m.name}</b> ·{' '}
                      {[m.email && ['mailto', m.email], m.phone && ['tel', m.phone]]
                        .filter((x): x is [string, string] => !!x)
                        .map(([scheme, v]) => (
                          <a key={v} href={`${scheme}:${v}`} className="mr-1 text-link underline">
                            {v}
                          </a>
                        ))}{' '}
                      · {f.dateTime(m.createdAt)} · <Tag>{m.locale}</Tag>
                    </span>
                    <span className="flex items-center gap-2">
                      <StatusBadge status={m.status} />
                      {m.status === 'NEW' && (
                        <Can perm="admin.contact.handle">
                          <Button
                            size="sm"
                            onClick={() =>
                              handleContact(m.id).then(() => {
                                toast.success(t('handledToast'))
                                return qc.invalidateQueries({ queryKey: ['admin', 'contact'] })
                              })
                            }
                          >
                            {t('markHandled')}
                          </Button>
                        </Can>
                      )}
                    </span>
                  </div>
                  <p className="text-sm whitespace-pre-line">{m.message}</p>
                </Card>
              ))
            ) : (
              <p className="text-sm text-muted">{t('noMessages')}</p>
            )}
            <Pager page={p.page} pageSize={p.pageSize} total={p.total} onPage={setPage} />
          </>
        )}
      </QueryView>
    </div>
  )
}

function Sharing() {
  const t = useTranslations('admin.monitoring')
  const f = useFormat()
  const q = useQuery({ queryKey: ['admin', 'sharing'], queryFn: sharing })
  return (
    <>
      <p className="text-[12px] text-muted">{t('sharingHint')}</p>
      <QueryView query={q}>
        {(rows) => (
          <DataTable
            rows={rows}
            rowKey={(r) => r.user.id}
            empty={<p className="text-sm text-muted">{t('nothing')}</p>}
            columns={[
              {
                key: 'u',
                header: t('user'),
                cell: (r) => (
                  <Link href={`/admin/users/${r.user.id}`} className="text-link underline">
                    {r.user.fullName ?? r.user.id}
                  </Link>
                ),
              },
              { key: 'e', header: t('email'), cell: (r) => r.user.email ?? '—' },
              { key: 'i', header: t('ips'), numeric: true, cell: (r) => r.distinctIps },
              { key: 'n', header: t('requests'), numeric: true, cell: (r) => r.urlRequests },
              { key: 'l', header: t('lastSeen'), cell: (r) => f.dateTime(r.lastSeen) },
            ]}
          />
        )}
      </QueryView>
    </>
  )
}

function SignIns() {
  const t = useTranslations('admin.monitoring')
  const f = useFormat()
  const q = useQuery({ queryKey: ['admin', 'signIns'], queryFn: signIns })
  return (
    <QueryView query={q}>
      {(rows) => (
        <DataTable
          rows={rows}
          rowKey={(r) => `${r.eventType}-${r.email}`}
          empty={<p className="text-sm text-muted">{t('nothing')}</p>}
          columns={[
            {
              key: 'e',
              header: t('event'),
              cell: (r) => (
                <StatusBadge status={r.eventType === 'LOGIN_FAILED' ? 'FAILED' : 'SUSPENDED'} />
              ),
            },
            { key: 't', header: t('type'), cell: (r) => r.eventType },
            { key: 'm', header: t('email'), cell: (r) => r.email ?? '—' },
            { key: 'c', header: t('count'), numeric: true, cell: (r) => r.count },
            { key: 'l', header: t('lastSeen'), cell: (r) => f.dateTime(r.lastAt) },
          ]}
        />
      )}
    </QueryView>
  )
}

function Emails() {
  const t = useTranslations('admin.monitoring')
  const f = useFormat()
  const q = useQuery({ queryKey: ['admin', 'emails'], queryFn: emails })
  return (
    <QueryView query={q}>
      {(e) => (
        <>
          <div className="flex flex-wrap gap-2">
            {Object.entries(e.byStatus).map(([k, n]) => (
              <Tag key={k}>{`${k}: ${n}`}</Tag>
            ))}
          </div>
          <DataTable
            rows={e.problems}
            rowKey={(p) => p.id}
            empty={<p className="text-sm text-muted">{t('noProblems')}</p>}
            columns={[
              { key: 't', header: t('template'), cell: (p) => p.template },
              { key: 'r', header: t('email'), cell: (p) => p.recipient },
              {
                key: 's',
                header: t('status'),
                cell: (p) => (
                  <StatusBadge status={p.status === 'FAILED' ? 'FAILED' : 'SUSPENDED'} />
                ),
              },
              { key: 'a', header: t('attempts'), numeric: true, cell: (p) => p.attempts },
              {
                key: 'e',
                header: t('error'),
                cell: (p) => <span className="text-xs">{p.lastError ?? '—'}</span>,
              },
              { key: 'w', header: t('lastSeen'), cell: (p) => f.dateTime(p.queuedAt) },
            ]}
          />
        </>
      )}
    </QueryView>
  )
}
