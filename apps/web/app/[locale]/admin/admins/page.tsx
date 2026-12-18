'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import { ALL_PERMISSIONS } from '@shikhi/shared'
import { adminAccounts, createAdmin } from '@/lib/api/endpoints/permissions'
import { fieldErrors, isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { useFormat } from '@/lib/format/use-format'
import { Button, ButtonLink } from '@/components/ui/button'
import { Avatar, Banner, Card, PageHeader, StatusBadge, Tag } from '@/components/ui/display'
import { Switch, TextField, formValues } from '@/components/ui/form'
import { DataTable } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'

/** W3-35 (NEW, Super Admin only): Super Admins and Admins; create an Admin with the Admin template. */
export default function AdminAccountsPage() {
  const t = useTranslations('admin.perm')
  const f = useFormat()
  const qc = useQueryClient()
  const errorMessage = useErrorMessage()
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [welcome, setWelcome] = useState(true)
  const list = useQuery({ queryKey: ['admin', 'admins'], queryFn: adminAccounts })
  const create = useMutation({
    mutationFn: (v: Record<string, string>) =>
      createAdmin({ email: v.email, fullName: v.fullName, sendWelcome: welcome }),
    onSuccess: (r) => {
      setOpen(false)
      setCopied(false)
      toast.success(t('adminCreatedToast', { name: r.user.fullName }))
      qc.invalidateQueries({ queryKey: ['admin', 'admins'] })
    },
  })
  const taken = isApiError(create.error) && create.error.code === 'EMAIL_TAKEN'
  const fe = fieldErrors(create.error)
  return (
    <>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2.5">
            {t('adminsTitle')} <Tag color="bg-yellow">{t('superOnly')}</Tag>
          </span>
        }
        sub={t('adminsSub')}
        actions={
          <Button
            size="sm"
            variant="primary"
            icon="plus"
            onClick={() => (setOpen(true), create.reset())}
          >
            {t('createAdmin')}
          </Button>
        }
      />
      {open && (
        <Card className="animate-fade-in">
          <h2 className="text-base">{t('createAdminTitle')}</h2>
          <form
            className="flex flex-col gap-3.5"
            onSubmit={(e) => {
              e.preventDefault()
              create.mutate(formValues(e))
            }}
          >
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <TextField name="fullName" label={t('fullName')} required maxLength={150} />
              <TextField
                name="email"
                type="email"
                label={t('email')}
                required
                maxLength={254}
                error={taken ? errorMessage(create.error) : fe.email && t('emailInvalid')}
              />
            </div>
            <Switch
              label={t('sendWelcome')}
              sub={t('sendWelcomeHint')}
              checked={welcome}
              onChange={setWelcome}
            />
            <p className="text-xs text-muted">
              {t('createAdminNote', { n: ALL_PERMISSIONS.admin.length })}
            </p>
            {create.isError && !taken && !fe.email && (
              <Banner tone="error">{errorMessage(create.error)}</Banner>
            )}
            <div className="flex gap-2">
              <Button type="submit" variant="primary" pending={create.isPending}>
                {t('createAdmin')}
              </Button>
              <Button onClick={() => setOpen(false)}>{t('cancel')}</Button>
            </div>
          </form>
        </Card>
      )}
      {create.data && (
        <Banner
          tone="success"
          actions={
            <>
              <Button
                size="sm"
                onClick={() =>
                  navigator.clipboard
                    .writeText(create.data.tempPassword)
                    .then(() => setCopied(true))
                }
              >
                {copied ? t('copied') : t('copyPassword')}
              </Button>
              <ButtonLink size="sm" href={`/admin/permissions/${create.data.user.id}`}>
                {t('editPermissions')}
              </ButtonLink>
            </>
          }
        >
          {t('adminCreated', { name: create.data.user.fullName })}{' '}
          <code className="rounded-md bg-chip px-1.5 py-0.5 font-bold">
            {create.data.tempPassword}
          </code>
        </Banner>
      )}
      <QueryView query={list}>
        {(rows) => (
          <DataTable
            rows={rows}
            rowKey={(u) => u.id}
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
              {
                key: 'r',
                header: t('role'),
                cell: (u) => (
                  <Tag color={u.isSuperAdmin ? 'bg-blue' : 'bg-yellow'}>
                    {u.isSuperAdmin ? t('superAdmin') : t('admin')}
                  </Tag>
                ),
              },
              { key: 's', header: t('status'), cell: (u) => <StatusBadge status={u.status} /> },
              {
                key: 'p',
                header: t('permissions'),
                cell: (u) =>
                  u.isSuperAdmin ? (
                    <span className="text-xs text-muted">{t('allFixed')}</span>
                  ) : (
                    `${u.permissions} / ${ALL_PERMISSIONS.admin.length}`
                  ),
              },
              {
                key: 'l',
                header: t('lastSignIn'),
                cell: (u) => (u.lastLoginAt ? f.dateTime(u.lastLoginAt) : '—'),
              },
              {
                key: 'e',
                header: '',
                cell: (u) =>
                  u.isSuperAdmin ? (
                    '—'
                  ) : (
                    <span className="flex gap-1.5">
                      <ButtonLink size="sm" href={`/admin/permissions/${u.id}`}>
                        {t('permissions')}
                      </ButtonLink>
                      <ButtonLink size="sm" variant="ghost" href={`/admin/users/${u.id}`}>
                        {t('account')}
                      </ButtonLink>
                    </span>
                  ),
              },
            ]}
          />
        )}
      </QueryView>
      <p className="text-[11px] text-muted">{t('superNote')}</p>
    </>
  )
}
