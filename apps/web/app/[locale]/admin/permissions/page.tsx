'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { ALL_PERMISSIONS, type TemplateRole } from '@shikhi/shared'
import { permissionPeople, roleTemplates } from '@/lib/api/endpoints/permissions'
import { useFormat } from '@/lib/format/use-format'
import { ButtonLink } from '@/components/ui/button'
import { Avatar, Card, PageHeader, ProgressBar, StatusBadge, Tag } from '@/components/ui/display'
import { inputClass, Segmented } from '@/components/ui/form'
import { Icon } from '@/components/ui/icon'
import { DataTable } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { diffAgainst } from '@/features/admin/permission-matrix'

const AREA = { ADMIN: 'admin', TEACHER: 'studio' } as const

/** W3-32 (NEW, Super Admin only): who can use which menus, compared with the role template. */
export default function PermissionsPage() {
  const t = useTranslations('admin.perm')
  const f = useFormat()
  const [role, setRole] = useState<TemplateRole>('ADMIN')
  const [q, setQ] = useState('')
  const people = useQuery({
    queryKey: ['admin', 'perm', 'people', role],
    queryFn: () => permissionPeople(role),
  })
  const templates = useQuery({ queryKey: ['admin', 'perm', 'templates'], queryFn: roleTemplates })
  const tpl = templates.data?.find((x) => x.role === role)
  const total = ALL_PERMISSIONS[AREA[role]].length
  return (
    <>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2.5">
            {t('title')} <Tag color="bg-yellow">{t('superOnly')}</Tag>
          </span>
        }
        sub={t('sub')}
        actions={
          <>
            <ButtonLink size="sm" icon="layers" href="/admin/permissions/templates">
              {t('templatesLink')}
            </ButtonLink>
            <ButtonLink size="sm" icon="users" href="/admin/admins">
              {t('adminsLink')}
            </ButtonLink>
          </>
        }
      />
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
        {(
          [
            ['shield', t('cardSuper'), t('cardSuperBody')],
            ['users', t('cardAdmins'), t('cardAdminsBody', { n: ALL_PERMISSIONS.admin.length })],
            [
              'book',
              t('cardTeachers'),
              t('cardTeachersBody', { n: ALL_PERMISSIONS.studio.length }),
            ],
          ] as const
        ).map(([icon, title, body]) => (
          <Card key={title}>
            <div className="flex items-center gap-2.5">
              <span className="flex size-[34px] items-center justify-center rounded-[10px] border border-glass-edge bg-surface text-accent">
                <Icon name={icon} size={17} />
              </span>
              <h3 className="text-sm">{title}</h3>
            </div>
            <p className="text-[11.5px] text-muted">{body}</p>
          </Card>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label={t('roleLabel')}
          value={role}
          onChange={setRole}
          options={[
            ['ADMIN', t('admins')],
            ['TEACHER', t('teachers')],
          ]}
        />
        <div className="relative w-full sm:w-[280px]">
          <input
            aria-label={t('searchPeople')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('searchPeople')}
            className={`${inputClass()} pl-9`}
          />
          <Icon name="search" size={15} className="absolute top-[11px] left-3 text-muted" />
        </div>
      </div>
      <QueryView query={people}>
        {(rows) => (
          <DataTable
            rows={rows.filter(
              (u) => !q || `${u.fullName} ${u.email}`.toLowerCase().includes(q.toLowerCase()),
            )}
            rowKey={(u) => u.id}
            href={(u) => `/admin/permissions/${u.id}`}
            empty={t('nobody')}
            columns={[
              {
                key: 'n',
                header: t('name'),
                cell: (u) => (
                  <span className="flex items-center gap-2.5">
                    <Avatar name={u.fullName} size={32} />
                    <span className="flex flex-col">
                      <b className="font-semibold">{u.fullName}</b>
                      <span className="text-[11px] text-muted">{u.email}</span>
                    </span>
                  </span>
                ),
              },
              { key: 's', header: t('status'), cell: (u) => <StatusBadge status={u.status} /> },
              {
                key: 'p',
                header: t('permissions'),
                cell: (u) => (
                  <span className="flex w-[130px] items-center gap-2">
                    <span className="flex-1">
                      <ProgressBar percent={(u.permissions.length / total) * 100} />
                    </span>
                    <span className="text-[11px] font-semibold whitespace-nowrap">
                      {u.permissions.length} / {total}
                    </span>
                  </span>
                ),
              },
              {
                key: 'c',
                header: t('vsTemplate'),
                cell: (u) => {
                  if (!tpl) return '—'
                  const d = diffAgainst(u.permissions, tpl.keys)
                  return (
                    <span className="flex flex-col gap-1">
                      {d.added.length || d.removed.length ? (
                        <Tag color="bg-yellow">
                          {t('custom', { a: d.added.length, r: d.removed.length })}
                        </Tag>
                      ) : (
                        <Tag color="bg-mint">{t('sameAsTemplate')}</Tag>
                      )}
                      {(u.permissionsFrom ?? 0) < tpl.version && (
                        <span className="text-[11px] text-muted">
                          {t('copiedFrom', { from: u.permissionsFrom ?? 0, now: tpl.version })}
                        </span>
                      )}
                    </span>
                  )
                },
              },
              {
                key: 'd',
                header: t('lastChanged'),
                cell: (u) => (u.permissionsChangedAt ? f.date(u.permissionsChangedAt) : '—'),
              },
              {
                key: 'e',
                header: '',
                cell: (u) => (
                  <ButtonLink
                    size="sm"
                    variant="primary"
                    icon="edit"
                    href={`/admin/permissions/${u.id}`}
                  >
                    {t('edit')}
                  </ButtonLink>
                ),
              },
            ]}
          />
        )}
      </QueryView>
    </>
  )
}
