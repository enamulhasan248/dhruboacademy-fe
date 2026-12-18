'use client'

import { Can } from '@/components/auth/can'
import { useCan } from '@/lib/auth/use-can'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  courseMedia,
  courseNodes,
  nodeRevisions,
  publishNode,
  saveDraft,
  updateNode,
  type DraftInput,
  type Revision,
  type StudioNode,
} from '@/lib/api/endpoints/studio'
import { isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { useFormat } from '@/lib/format/use-format'
import type { ContentKind, MediaKind } from '@/lib/api/types'
import { Link } from '@/i18n/navigation'
import { Button, ButtonLink } from '@/components/ui/button'
import { Banner, Card, Label, StatusBadge } from '@/components/ui/display'
import { ConfirmDialog, Dialog } from '@/components/ui/dialog'
import { Segmented, SelectField, Switch, TextField } from '@/components/ui/form'
import { QueryView } from '@/components/ui/query-view'
import { RichEditor } from '@/components/kit/rich-editor'
import { MediaUpload } from '@/features/studio/media-upload'
import { SaveState } from '@/features/studio/studio-bits'
import { flatten } from '@/features/studio/tree-rules'
import { useWorkspace } from '@/features/studio/use-workspace'

const AUTOSAVE_MS = 1500
const KINDS: ContentKind[] = ['TEXT', 'VIDEO', 'PDF', 'IMAGE', 'FILE']

/** W2-08: one draft per lesson, autosaved; Publish replaces the live version at once. */
export default function LessonEditorPage() {
  const { nodeId } = useParams<{ nodeId: string }>()
  const { id } = useWorkspace()
  const revs = useQuery({
    queryKey: ['studio', 'revisions', nodeId],
    queryFn: () => nodeRevisions(nodeId),
  })
  const tree = useQuery({ queryKey: ['studio', 'nodes', id], queryFn: () => courseNodes(id) })
  const node = tree.data && flatten(tree.data).find((n) => n.id === nodeId)
  return (
    <QueryView query={revs}>
      {(r) =>
        node ? (
          <Editor
            key={r.draft?.id ?? 'new'}
            node={node}
            draft={r.draft}
            live={r.live}
            tree={tree.data!}
          />
        ) : null
      }
    </QueryView>
  )
}

function crumbsOf(tree: StudioNode[], id: string): string[] {
  const all = flatten(tree)
  const out: string[] = []
  let p = all.find((n) => n.id === id)?.parentId
  while (p) {
    const n = all.find((x) => x.id === p)!
    out.unshift(n.title)
    p = n.parentId
  }
  return out
}

function Editor({
  node,
  draft,
  live,
  tree,
}: {
  node: StudioNode
  draft: Revision | null
  live: Revision | null
  tree: StudioNode[]
}) {
  const t = useTranslations('studio.lesson')
  const f = useFormat()
  const errorMessage = useErrorMessage()
  const qc = useQueryClient()
  const { id, course } = useWorkspace()
  const base = draft ?? live
  const [form, setForm] = useState<DraftInput>(() => ({
    title: base?.title ?? node.title,
    contentKind: base?.contentKind ?? 'TEXT',
    body: base?.body ?? null,
    mediaAssetId: base?.mediaAssetId ?? null,
    estimatedMinutes: base?.estimatedMinutes ?? null,
    attachments:
      base?.attachments.map((a) => ({
        mediaAssetId: a.mediaAssetId,
        label: a.label ?? undefined,
      })) ?? [],
  }))
  const lockVersion = useRef(draft?.lockVersion)
  const [state, setState] = useState<'saved' | 'saving' | 'dirty' | 'error'>('saved')
  // Without the edit permission the lesson is shown read-only.
  const { can } = useCan()
  const canEdit = can('studio.content.update')
  const c = useTranslations('common')
  const [stale, setStale] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [picker, setPicker] = useState<'main' | 'attachment' | null>(null)
  const media = useQuery({ queryKey: ['studio', 'media', id], queryFn: () => courseMedia(id) })
  const nameOf = (mid: string | null | undefined) => media.data?.find((m) => m.id === mid)

  const update = (patch: Partial<DraftInput>) => {
    setForm((x) => ({ ...x, ...patch }))
    setState('dirty')
  }
  // Autosave stays quiet (the Saved label shows it); the Save draft button confirms with a toast.
  const save = useCallback(
    async (manual?: boolean) => {
      if (form.contentKind !== 'TEXT' && !form.mediaAssetId) return // the API needs the main file first
      setState('saving')
      try {
        const r = await saveDraft(node.id, { ...form, lockVersion: lockVersion.current })
        lockVersion.current = r.lockVersion
        setState('saved')
        if (manual) toast.success(t('draftSavedToast'))
        qc.invalidateQueries({ queryKey: ['studio', 'nodes', id] })
      } catch (e) {
        if (isApiError(e) && e.code === 'STALE_WRITE') setStale(true)
        else toast.error(errorMessage(e))
        setState('error')
      }
    },
    [form, node.id, qc, id, errorMessage, t],
  )
  useEffect(() => {
    if (state !== 'dirty') return
    const timer = setTimeout(() => save(), AUTOSAVE_MS)
    return () => clearTimeout(timer)
  }, [state, save])
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) =>
      (state === 'dirty' || state === 'saving') && e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [state])

  const publish = useMutation({
    mutationFn: async () => {
      if (state !== 'saved') await save()
      return publishNode(node.id)
    },
    onSuccess: () => {
      toast.success(t('published'))
      qc.invalidateQueries({ queryKey: ['studio'] })
    },
  })
  const freePreview = useMutation({
    mutationFn: (v: boolean) =>
      updateNode(node.id, { lockVersion: node.lockVersion, isFreePreview: v }),
    onSuccess: (_, on) => (
      toast.success(t(on ? 'freePreviewOn' : 'freePreviewOff')),
      qc.invalidateQueries({ queryKey: ['studio', 'nodes', id] })
    ),
    onError: (e) => toast.error(errorMessage(e)),
  })
  const mainKind = form.contentKind === 'TEXT' ? null : (form.contentKind as MediaKind)
  const main = nameOf(form.mediaAssetId)

  return (
    <div className="flex flex-col gap-3.5">
      <nav className="flex flex-wrap gap-1.5 text-xs text-muted">
        <Link href={`/studio/courses/${id}/content`} className="hover:underline">
          {t('outline')}
        </Link>
        {crumbsOf(tree, node.id).map((c) => (
          <span key={c}>/ {c}</span>
        ))}
        <span className="font-bold text-ink">/ {form.title}</span>
      </nav>
      <div className="flex flex-wrap items-center gap-3 rule bg-yellow px-3.5 py-2.5">
        <b className="min-w-52 flex-1 text-sm">
          {live
            ? t('editingDraft', { date: f.date(live.publishedAt ?? live.updatedAt) })
            : t('neverPublished')}
        </b>
        <SaveState state={state} />
        <Can perm="studio.content.update">
          <Button size="sm" onClick={() => save(true)} disabled={state === 'saving'}>
            {t('save')}
          </Button>
        </Can>
        {course && (
          <ButtonLink size="sm" icon="eye" href={`/learn/${course.slug}/${node.id}`}>
            {t('preview')}
          </ButtonLink>
        )}
        <Can perm="studio.content.publish">
          <Button
            size="sm"
            variant="primary"
            pending={publish.isPending}
            onClick={() => setConfirm(true)}
          >
            {t('publish')}
          </Button>
        </Can>
      </div>
      {state === 'error' && !stale && (
        <Banner
          tone="error"
          actions={
            <Can perm="studio.content.update">
              <Button size="sm" variant="dark" onClick={() => save(true)}>
                {t('retry')}
              </Button>
            </Can>
          }
        >
          {t('autosaveFailed')}
        </Banner>
      )}
      {publish.isError && (
        <Banner tone="error">
          <b>{t('cannotPublish')}</b> {errorMessage(publish.error)}
        </Banner>
      )}
      {!canEdit && <Banner tone="info">{c('readOnly')}</Banner>}
      <fieldset disabled={!canEdit} className="flex min-w-0 flex-col gap-3.5">
        <TextField
          label={t('title')}
          value={form.title}
          maxLength={255}
          required
          onChange={(e) => update({ title: e.target.value })}
        />
        <Card>
          <Label>{t('mainMedia')}</Label>
          <Segmented
            label={t('mainMedia')}
            value={form.contentKind}
            onChange={(k) =>
              update({
                contentKind: k,
                mediaAssetId: k === form.contentKind ? form.mediaAssetId : null,
              })
            }
            options={KINDS.map((k) => [k, t(`kind.${k}`)] as const)}
          />
          {mainKind && (
            <>
              {main ? (
                <div className="flex flex-wrap items-center gap-2.5 text-sm">
                  <StatusBadge status={main.status} />
                  <b>{main.originalFilename}</b>
                </div>
              ) : (
                <p className="text-[12px] text-muted">{t('needsFile')}</p>
              )}
              <Can perm="studio.media.upload">
                <MediaUpload
                  compact
                  courseId={id}
                  kind={mainKind}
                  onDone={(a) => {
                    qc.invalidateQueries({ queryKey: ['studio', 'media', id] })
                    update({ mediaAssetId: a.id })
                  }}
                />
              </Can>
              <Button size="sm" variant="ghost" onClick={() => setPicker('main')}>
                {t('fromLibrary')}
              </Button>
            </>
          )}
        </Card>
        <RichEditor
          label={form.contentKind === 'TEXT' ? t('body') : t('caption')}
          value={form.body}
          onChange={(body) => update({ body })}
          minHeight={220}
          readOnly={!canEdit}
        />
        <Card>
          <Label>{t('otherFiles')}</Label>
          {form.attachments?.map((a) => (
            <div
              key={a.mediaAssetId}
              className="flex flex-wrap items-center justify-between gap-2 text-sm"
            >
              <span>{nameOf(a.mediaAssetId)?.originalFilename ?? a.mediaAssetId}</span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  update({
                    attachments: form.attachments!.filter((x) => x.mediaAssetId !== a.mediaAssetId),
                  })
                }
              >
                {t('remove')}
              </Button>
            </div>
          ))}
          <Can perm="studio.media.upload">
            <MediaUpload
              compact
              courseId={id}
              kind="FILE"
              onDone={(a) => {
                qc.invalidateQueries({ queryKey: ['studio', 'media', id] })
                update({ attachments: [...(form.attachments ?? []), { mediaAssetId: a.id }] })
              }}
            />
          </Can>
          <div>
            <Button size="sm" variant="ghost" onClick={() => setPicker('attachment')}>
              {t('fromLibrary')}
            </Button>
          </div>
        </Card>
        <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2">
          <TextField
            label={t('minutes')}
            type="number"
            min={0}
            max={10000}
            value={form.estimatedMinutes ?? ''}
            onChange={(e) =>
              update({ estimatedMinutes: e.target.value === '' ? null : Number(e.target.value) })
            }
          />
          <Switch
            label={t('freePreview')}
            sub={t('freePreviewHint')}
            checked={node.isFreePreview}
            disabled={freePreview.isPending}
            onChange={(v) => freePreview.mutate(v)}
          />
        </div>
      </fieldset>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t('publishTitle')}
        body={t('publishBody')}
        confirmLabel={t('publish')}
        onConfirm={() => publish.mutateAsync()}
        done={false}
      />
      <Dialog
        open={stale}
        onClose={() => setStale(false)}
        title={t('staleTitle')}
        actions={
          <Button variant="primary" onClick={() => location.reload()}>
            {t('reload')}
          </Button>
        }
      >
        <p className="text-sm">{t('staleBody')}</p>
      </Dialog>
      <Dialog open={!!picker} onClose={() => setPicker(null)} title={t('fromLibrary')}>
        <SelectField
          label={t('file')}
          defaultValue=""
          onChange={(e) => {
            const mid = e.target.value
            if (!mid) return
            if (picker === 'main') update({ mediaAssetId: mid })
            else if (!form.attachments?.some((a) => a.mediaAssetId === mid))
              update({ attachments: [...(form.attachments ?? []), { mediaAssetId: mid }] })
            setPicker(null)
          }}
          options={[
            ['', '—'],
            ...(media.data ?? [])
              .filter(
                (m) => m.status !== 'FAILED' && (picker === 'attachment' || m.kind === mainKind),
              )
              .map((m) => [m.id, `${m.originalFilename} · ${m.kind}`] as const),
          ]}
        />
      </Dialog>
    </div>
  )
}
