'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import { ALL_PERMISSIONS, type PermissionKey, type TemplateRole } from '@shikhi/shared'
import {
  copyRoleTemplate,
  permissionPeople,
  roleTemplates,
  saveRoleTemplate,
  type RoleTemplateView,
} from '@/lib/api/endpoints/permissions'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { Avatar, Card, Tag } from '@/components/ui/display'
import { Dialog } from '@/components/ui/dialog'
import { inputClass, Segmented, TextArea } from '@/components/ui/form'
import { Icon } from '@/components/ui/icon'
import { QueryView } from '@/components/ui/query-view'
import { diffAgainst, PermissionMatrix } from '@/features/admin/permission-matrix'

const AREA = { ADMIN: 'admin', TEACHER: 'studio' } as const

/** W3-34 (NEW, Super Admin only): one template per role, versioned, copied once to people. */
export default function RoleTemplatesPage() {
  const t = useTranslations('admin.perm')
  const [role, setRole] = useState<TemplateRole>('ADMIN')
  const q = useQuery({ queryKey: ['admin', 'perm', 'templates'], queryFn: roleTemplates })
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <nav className="flex gap-1.5 text-xs text-muted">
          <Link href="/admin/permissions" className="hover:text-ink">
            {t('title')}
          </Link>
          <span aria-hidden>/</span>
          <span>{t('templatesTitle')}</span>
        </nav>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-[22px] sm:text-[26px]">{t('templatesTitle')}</h1>
          <Tag color="bg-yellow">{t('superOnly')}</Tag>
        </div>
        <p className="max-w-[660px] text-[13px] text-muted">{t('templatesSub')}</p>
      </div>
      <Segmented
        label={t('roleLabel')}
        value={role}
        onChange={setRole}
        options={[
          ['ADMIN', t('adminTemplate')],
          ['TEACHER', t('teacherTemplate')],
        ]}
      />
      <QueryView query={q}>
        {(list) => {
          const tpl = list.find((x) => x.role === role)!
          return <Editor key={`${role}-${tpl.version}`} tpl={tpl} />
        }}
      </QueryView>
    </div>
  )
}

function Editor({ tpl }: { tpl: RoleTemplateView }) {
  const t = useTranslations('admin.perm')
  const f = useFormat()
  const qc = useQueryClient()
  const errorMessage = useErrorMessage()
  const area = AREA[tpl.role]
  const [keys, setKeys] = useState<PermissionKey[]>(tpl.keys)
  const [filter, setFilter] = useState('')
  const [dialog, setDialog] = useState<'save' | 'copy' | null>(null)
  const [reason, setReason] = useState('')
  const [pick, setPick] = useState<string[]>([])
  const dirty = JSON.stringify([...keys].sort()) !== JSON.stringify([...tpl.keys].sort())
  const roles = tpl.role === 'ADMIN' ? t('admins') : t('teachers')
  const people = useQuery({
    queryKey: ['admin', 'perm', 'people', tpl.role],
    queryFn: () => permissionPeople(tpl.role),
    enabled: dialog === 'copy',
  })
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'perm'] })
  const save = useMutation({
    mutationFn: () => saveRoleTemplate(tpl.role, keys, reason.trim()),
    onSuccess: (r) => {
      setDialog(null)
      toast.success(t('templateSavedToast', { v: r.version }))
      refresh()
    },
  })
  const copy = useMutation({
    mutationFn: () => copyRoleTemplate(tpl.role, pick),
    onSuccess: (r) => {
      setDialog(null)
      setPick([])
      toast.success(t('templateCopiedPeople', { n: r.copied, v: r.version }))
      refresh()
    },
  })

  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button size="sm" icon="users" disabled={dirty} onClick={() => setDialog('copy')}>
          {t('copyToPeople')}
        </Button>
        {dirty && (
          <Button size="sm" onClick={() => setKeys(tpl.keys)}>
            {t('undo')}
          </Button>
        )}
        <Button size="sm" variant="primary" disabled={!dirty} onClick={() => setDialog('save')}>
          {t('saveTemplate')}
        </Button>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {(
          [
            [
              t('templateVersion'),
              `v${tpl.version} · ${f.dateTime(tpl.updatedAt)}${tpl.updatedBy ? ` · ${tpl.updatedBy.fullName}` : ''}`,
            ],
            [t('inTemplate'), `${keys.length} / ${ALL_PERMISSIONS[area].length}`],
            [t('olderCopy'), `${tpl.people.older} / ${tpl.people.total}`],
          ] as const
        ).map(([k, v]) => (
          <Card key={k}>
            <span className="text-[11px] font-semibold tracking-[.06em] text-muted uppercase">
              {k}
            </span>
            <b className="text-base">{v}</b>
          </Card>
        ))}
      </div>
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
      <PermissionMatrix area={area} keys={keys} onChange={setKeys} filter={filter} />

      <Dialog
        open={dialog === 'save'}
        onClose={() => setDialog(null)}
        title={t('saveTemplateTitle', { role: tpl.role === 'ADMIN' ? t('admin') : t('teacher') })}
        actions={
          <>
            <Button
              variant="primary"
              disabled={!reason.trim()}
              pending={save.isPending}
              onClick={() => save.mutate()}
            >
              {t('saveTemplate')}
            </Button>
            <Button onClick={() => setDialog(null)}>{t('cancel')}</Button>
          </>
        }
      >
        <p className="text-sm">{t('saveTemplateBody', { v: tpl.version + 1, roles })}</p>
        <TextArea
          label={t('reason')}
          rows={2}
          maxLength={160}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        {save.isError && (
          <p className="text-sm font-semibold text-error">{errorMessage(save.error)}</p>
        )}
      </Dialog>
      <Dialog
        open={dialog === 'copy'}
        onClose={() => setDialog(null)}
        title={t('copyToTitle', { v: tpl.version })}
        actions={
          <>
            <Button
              variant="primary"
              disabled={!pick.length}
              pending={copy.isPending}
              onClick={() => copy.mutate()}
            >
              {t('copyToN', { n: pick.length })}
            </Button>
            <Button onClick={() => setDialog(null)}>{t('cancel')}</Button>
          </>
        }
      >
        <p className="text-sm">{t('copyToBody')}</p>
        <QueryView query={people}>
          {(list) => (
            <div className="flex max-h-[320px] flex-col gap-2 overflow-y-auto">
              {list.map((u) => {
                const d = diffAgainst(u.permissions, tpl.keys)
                return (
                  <label
                    key={u.id}
                    className="flex cursor-pointer items-center gap-2.5 rounded-[10px] border border-line px-2.5 py-2"
                  >
                    <input
                      type="checkbox"
                      checked={pick.includes(u.id)}
                      onChange={(e) =>
                        setPick((p) =>
                          e.target.checked ? [...p, u.id] : p.filter((x) => x !== u.id),
                        )
                      }
                      className="size-4 accent-cta"
                    />
                    <Avatar name={u.fullName} size={28} />
                    <span className="flex flex-1 flex-col">
                      <span className="text-[13px] font-medium">{u.fullName}</span>
                      <span className="text-[11px] text-muted">
                        {t('copiedV', { v: u.permissionsFrom ?? 0 })} ·{' '}
                        {d.added.length || d.removed.length
                          ? t('custom', { a: d.added.length, r: d.removed.length })
                          : t('sameAsTemplate')}
                      </span>
                    </span>
                  </label>
                )
              })}
            </div>
          )}
        </QueryView>
        {copy.isError && (
          <p className="text-sm font-semibold text-error">{errorMessage(copy.error)}</p>
        )}
      </Dialog>
    </>
  )
}
