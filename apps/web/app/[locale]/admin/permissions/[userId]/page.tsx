'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import { ALL_PERMISSIONS, type PermissionKey } from '@shikhi/shared'
import {
  permissionPerson,
  roleTemplates,
  savePersonPermissions,
  type PermissionPerson,
  type RoleTemplateView,
} from '@/lib/api/endpoints/permissions'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { Link } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { Avatar, Banner, Card, StatusBadge, Tag } from '@/components/ui/display'
import { Dialog } from '@/components/ui/dialog'
import { inputClass, TextArea } from '@/components/ui/form'
import { Icon } from '@/components/ui/icon'
import { QueryView } from '@/components/ui/query-view'
import { diffAgainst, PermissionMatrix } from '@/features/admin/permission-matrix'

const AREA = { ADMIN: 'admin', TEACHER: 'studio' } as const

/** W3-33 (NEW, Super Admin only): every menu and action for one Admin or Teacher. */
export default function PersonPermissionsPage() {
  const { userId } = useParams<{ userId: string }>()
  const person = useQuery({
    queryKey: ['admin', 'perm', 'person', userId],
    queryFn: () => permissionPerson(userId),
  })
  const templates = useQuery({ queryKey: ['admin', 'perm', 'templates'], queryFn: roleTemplates })
  return (
    <QueryView query={person}>
      {(p) => (
        <QueryView query={templates}>
          {(ts) => (
            <Editor
              key={p.permissionsChangedAt ?? ''}
              person={p}
              template={ts.find((x) => x.role === p.role)!}
            />
          )}
        </QueryView>
      )}
    </QueryView>
  )
}

function Editor({
  person: p,
  template: tpl,
}: {
  person: PermissionPerson
  template: RoleTemplateView
}) {
  const t = useTranslations('admin.perm')
  const errorMessage = useErrorMessage()
  const qc = useQueryClient()
  const area = AREA[p.role]
  const [keys, setKeys] = useState<PermissionKey[]>(p.permissions)
  const [filter, setFilter] = useState('')
  const [dialog, setDialog] = useState<'save' | 'template' | null>(null)
  const [reason, setReason] = useState('')
  const [saved, setSaved] = useState(false)
  const dirty = JSON.stringify([...keys].sort()) !== JSON.stringify([...p.permissions].sort())
  const vsTemplate = diffAgainst(keys, tpl.keys)
  const change = diffAgainst(keys, p.permissions)
  const total = ALL_PERMISSIONS[area].length
  const roleName = p.role === 'ADMIN' ? t('admin') : t('teacher')
  const label = (k: PermissionKey) => {
    const [, m, a] = k.split('.')
    return `${t(`menus.${area}.${m}` as 'menus.admin.users')}: ${t(`actions.${a}` as 'actions.view')}`
  }
  const save = useMutation({
    mutationFn: () => savePersonPermissions(p.id, keys, reason.trim()),
    onSuccess: (r) => {
      setDialog(null)
      setReason('')
      setSaved(true)
      toast.success(t('savedToast', { name: p.fullName.split(' ')[0] }))
      qc.setQueryData(['admin', 'perm', 'person', p.id], r)
      qc.invalidateQueries({ queryKey: ['admin', 'perm', 'people'] })
    },
  })

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2.5">
          <nav className="flex gap-1.5 text-xs text-muted">
            <Link href="/admin/permissions" className="hover:text-ink">
              {t('title')}
            </Link>
            <span aria-hidden>/</span>
            <span>{p.fullName}</span>
          </nav>
          <div className="flex items-center gap-3.5">
            <Avatar name={p.fullName} size={52} />
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[22px]">{p.fullName}</h1>
                <Tag color={p.role === 'ADMIN' ? 'bg-yellow' : 'bg-mint'}>{roleName}</Tag>
                <StatusBadge status={p.status} />
              </div>
              <span className="text-[11px] text-muted">{p.email}</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" icon="layers" onClick={() => setDialog('template')}>
            {t('copyTemplate', { role: roleName })}
          </Button>
          {dirty && (
            <Button size="sm" onClick={() => setKeys(p.permissions)}>
              {t('undo')}
            </Button>
          )}
          <Button size="sm" variant="primary" disabled={!dirty} onClick={() => setDialog('save')}>
            {t('save')}
          </Button>
        </div>
      </div>
      {saved && !dirty && <Banner tone="success">{t('savedBanner', { name: p.fullName })}</Banner>}
      {p.status !== 'ACTIVE' && <Banner tone="warning">{t('suspendedNote')}</Banner>}
      {p.role === 'TEACHER' && (
        <Banner tone="info">
          <b>{t('bothTitle')}</b> {t('bothBody')}
        </Banner>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(
          [
            [t('allowed'), `${keys.length} / ${total}`],
            [t('added'), `+${vsTemplate.added.length}`],
            [t('removed'), `−${vsTemplate.removed.length}`],
            [
              t('template'),
              `${roleName} v${tpl.version}${(p.permissionsFrom ?? 0) < tpl.version ? ` (${t('copiedV', { v: p.permissionsFrom ?? 0 })})` : ''}`,
            ],
          ] as const
        ).map(([k, v]) => (
          <Card key={k}>
            <span className="text-[11px] font-semibold tracking-[.06em] text-muted uppercase">
              {k}
            </span>
            <b className="text-lg">{v}</b>
          </Card>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-[360px]">
          <input
            aria-label={t('filter')}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={t('filter')}
            className={`${inputClass()} pl-9`}
          />
          <Icon name="search" size={15} className="absolute top-[11px] left-3 text-muted" />
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={() => setKeys([...ALL_PERMISSIONS[area]])}>
            {t('allowEverything')}
          </Button>
          <Button size="sm" variant="ghost" className="text-error!" onClick={() => setKeys([])}>
            {t('removeEverything')}
          </Button>
        </div>
      </div>
      <p className="text-[11px] text-muted">{t('rules')}</p>
      <PermissionMatrix
        area={area}
        keys={keys}
        onChange={setKeys}
        base={tpl.keys}
        filter={filter}
      />

      <Dialog
        open={dialog === 'save'}
        onClose={() => setDialog(null)}
        title={t('saveTitle', { name: p.fullName })}
        actions={
          <>
            <Button
              variant="primary"
              disabled={!reason.trim()}
              pending={save.isPending}
              onClick={() => save.mutate()}
            >
              {t('save')}
            </Button>
            <Button onClick={() => setDialog(null)}>{t('cancel')}</Button>
          </>
        }
      >
        {(
          [
            ['giving', change.added, 'bg-mint'],
            ['taking', change.removed, 'bg-red'],
          ] as const
        ).map(
          ([k, list, color]) =>
            list.length > 0 && (
              <div key={k} className="flex flex-col gap-1.5">
                <span className="text-[11px] font-semibold text-muted uppercase">
                  {t(k, { n: list.length })}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {list.slice(0, 12).map((x) => (
                    <Tag key={x} color={color}>
                      {label(x)}
                    </Tag>
                  ))}
                  {list.length > 12 && (
                    <span className="text-xs text-muted">+{list.length - 12}</span>
                  )}
                </div>
              </div>
            ),
        )}
        <TextArea
          label={t('reason')}
          rows={2}
          maxLength={160}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={t('reasonPlaceholder')}
        />
        {save.isError && (
          <p className="text-sm font-semibold text-error">{errorMessage(save.error)}</p>
        )}
      </Dialog>
      <Dialog
        open={dialog === 'template'}
        onClose={() => setDialog(null)}
        title={t('copyTemplateTitle', { role: roleName })}
        actions={
          <>
            <Button
              variant="primary"
              onClick={() => {
                setKeys([...tpl.keys])
                setDialog(null)
                toast.success(t('templateCopiedToast'))
              }}
            >
              {t('copyTemplateNow')}
            </Button>
            <Button onClick={() => setDialog(null)}>{t('cancel')}</Button>
          </>
        }
      >
        <p className="text-sm">
          {t('copyTemplateBody', {
            name: p.fullName,
            n: keys.length,
            m: tpl.keys.length,
            v: tpl.version,
          })}
        </p>
      </Dialog>
    </div>
  )
}
