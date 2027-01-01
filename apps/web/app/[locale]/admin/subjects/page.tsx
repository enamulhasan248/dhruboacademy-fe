'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import { SUBJECT_ARTS, SUBJECT_COLOURS } from '@shikhi/shared'
import {
  adminSubjects,
  createSubject,
  orderSubjects,
  updateSubject,
} from '@/lib/api/endpoints/admin'
import { fieldErrors } from '@/lib/api/errors'
import type { SubjectArtId, SubjectColour, SubjectRow } from '@/lib/api/types'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { useCan } from '@/lib/auth/use-can'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Banner, PageHeader, StatusBadge } from '@/components/ui/display'
import { SelectField, Switch, TextField } from '@/components/ui/form'
import { QueryView } from '@/components/ui/query-view'
import { DataTable, type Column } from '@/components/ui/table'
import { Thumb } from '@/components/kit/course-bits'

const KEY = ['admin', 'subjects']

/** Course subjects: name, colour, drawing and order. Hidden, never deleted. */
export default function SubjectsPage() {
  const t = useTranslations('admin.subjects')
  const c = useTranslations('common')
  const canEdit = useCan().can('admin.subjects.update')
  const errorMessage = useErrorMessage()
  const qc = useQueryClient()
  const [editing, setEditing] = useState<SubjectRow | 'new' | null>(null)
  const [moving, setMoving] = useState(false)
  const q = useQuery({ queryKey: KEY, queryFn: adminSubjects })

  /** Every write answers with the whole list. */
  const saved = async (list: SubjectRow[]) => {
    await qc.cancelQueries({ queryKey: KEY }) // a list asked for before the change must not replace this one
    qc.setQueryData(KEY, list)
    qc.invalidateQueries({ queryKey: ['studio', 'subjects'] })
    toast.success(c('actionDone'))
  }
  const move = async (rows: SubjectRow[], from: number, to: number) => {
    if (moving) return // the next order starts from the answer to this one
    setMoving(true)
    const ids = rows.map((s) => s.id)
    ids.splice(to, 0, ...ids.splice(from, 1))
    try {
      await saved(await orderSubjects(ids))
    } catch (e) {
      toast.error(fieldErrors(e).ids ? t('orderChanged') : errorMessage(e))
      await qc.invalidateQueries({ queryKey: KEY })
    } finally {
      setMoving(false)
    }
  }

  const columns = (rows: SubjectRow[]): Column<SubjectRow>[] => [
    {
      key: 'look',
      header: t('look'),
      cell: (s) => (
        <div className="w-24">
          <Thumb course={{ id: s.id, subject: s, thumbnailUrl: null }} className="rounded-lg!" />
          <span className="sr-only">
            {t(`colours.${s.colour}`)}, {t(`arts.${s.art}`)}
          </span>
        </div>
      ),
    },
    { key: 'name', header: t('name'), cell: (s) => <b className="font-semibold">{s.name}</b> },
    { key: 'courses', header: t('courses'), numeric: true, cell: (s) => s.courseCount },
    {
      key: 'status',
      header: t('status'),
      cell: (s) => <StatusBadge status={s.isActive ? 'VISIBLE' : 'HIDDEN'} />,
    },
    ...(canEdit
      ? [
          {
            key: 'order',
            header: t('order'),
            cell: (s: SubjectRow) => {
              const i = rows.indexOf(s)
              return (
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    icon="up"
                    aria-label={t('moveUp', { name: s.name })}
                    disabled={i === 0}
                    aria-disabled={moving || undefined}
                    onClick={() => move(rows, i, i - 1)}
                  />
                  <Button
                    size="sm"
                    icon="down"
                    aria-label={t('moveDown', { name: s.name })}
                    disabled={i === rows.length - 1}
                    aria-disabled={moving || undefined}
                    onClick={() => move(rows, i, i + 1)}
                  />
                </div>
              )
            },
          },
          {
            key: 'edit',
            header: t('change'),
            cell: (s: SubjectRow) => (
              <Button
                size="sm"
                aria-label={t('editNamed', { name: s.name })}
                onClick={() => setEditing(s)}
              >
                {t('edit')}
              </Button>
            ),
          },
        ]
      : []),
  ]

  return (
    <>
      <PageHeader
        title={t('title')}
        sub={t('sub')}
        actions={
          canEdit && (
            <Button size="sm" variant="primary" icon="plus" onClick={() => setEditing('new')}>
              {t('add')}
            </Button>
          )
        }
      />
      <QueryView query={q}>
        {(rows) => (
          <DataTable
            caption={t('title')}
            rows={rows}
            rowKey={(s) => s.id}
            columns={columns(rows)}
          />
        )}
      </QueryView>
      <Dialog
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? t('addTitle') : t('editTitle')}
      >
        {editing && (
          <SubjectForm
            subject={editing === 'new' ? null : editing}
            onSaved={async (list) => {
              await saved(list)
              setEditing(null)
            }}
            onCancel={() => setEditing(null)}
          />
        )}
      </Dialog>
    </>
  )
}

function SubjectForm({
  subject,
  onSaved,
  onCancel,
}: {
  subject: SubjectRow | null
  onSaved: (list: SubjectRow[]) => unknown
  onCancel: () => void
}) {
  const t = useTranslations('admin.subjects')
  const c = useTranslations('common')
  const errorMessage = useErrorMessage()
  const [name, setName] = useState(subject?.name ?? '')
  const [colour, setColour] = useState<SubjectColour>(subject?.colour ?? 'amber')
  const [art, setArt] = useState<SubjectArtId>(subject?.art ?? 'physics')
  const [isActive, setIsActive] = useState(subject?.isActive ?? true)
  const save = useMutation({
    mutationFn: () => {
      const body = { name: name.trim(), colour, art }
      return subject ? updateSubject(subject.id, { ...body, isActive }) : createSubject(body)
    },
    onSuccess: onSaved,
  })
  const refused = fieldErrors(save.error).name
  const nameError =
    refused === 'TAKEN'
      ? t('taken')
      : refused === 'RESERVED'
        ? t('reserved')
        : refused
          ? t('nameInvalid')
          : null
  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate()
      }}
    >
      <Thumb course={{ id: subject?.id ?? 'new', subject: { colour, art }, thumbnailUrl: null }} />
      <TextField
        label={t('name')}
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
        maxLength={40}
        error={nameError}
      />
      <div className="grid grid-cols-2 gap-3.5">
        <SelectField
          label={t('colour')}
          value={colour}
          onChange={(e) => setColour(e.target.value as SubjectColour)}
          options={SUBJECT_COLOURS.map((x) => [x, t(`colours.${x}`)] as const)}
        />
        <SelectField
          label={t('art')}
          value={art}
          onChange={(e) => setArt(e.target.value as SubjectArtId)}
          options={SUBJECT_ARTS.map((x) => [x, t(`arts.${x}`)] as const)}
        />
      </div>
      {subject && (
        <Switch label={t('shown')} sub={t('shownHint')} checked={isActive} onChange={setIsActive} />
      )}
      {save.isError && !nameError && <Banner tone="error">{errorMessage(save.error)}</Banner>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" variant="primary" pending={save.isPending}>
          {t('save')}
        </Button>
        <Button size="sm" onClick={onCancel}>
          {c('cancel')}
        </Button>
      </div>
    </form>
  )
}
