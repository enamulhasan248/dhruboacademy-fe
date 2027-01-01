'use client'

import { Can } from '@/components/auth/can'
import { useCan } from '@/lib/auth/use-can'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { createContext, use, useState } from 'react'
import { toast } from 'sonner'
import {
  courseNodes,
  createNode,
  deleteNode,
  publishNode,
  unpublishNode,
  updateNode,
  type StudioNode,
} from '@/lib/api/endpoints/studio'
import { isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import type { NodeType } from '@/lib/api/types'
import { Link, useRouter } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { Card, EmptyState, StatusBadge } from '@/components/ui/display'
import { ConfirmDialog, Dialog } from '@/components/ui/dialog'
import { SelectField, TextField } from '@/components/ui/form'
import { Icon } from '@/components/ui/icon'
import { Menu, menuItemClass } from '@/components/ui/menu'
import { QueryView } from '@/components/ui/query-view'
import { nodeIcon } from '@/components/kit/outline-tree'
import {
  byKey,
  childTypes,
  countAll,
  flatten,
  keyAfterLast,
  keyAt,
  moveTargets,
  nodeChip,
  tickOf,
} from '@/features/studio/tree-rules'
import { BulkPublish } from '@/features/studio/bulk-publish'
import { CheckRows } from '@/features/studio/checklist'
import { useWorkspace } from '@/features/studio/use-workspace'

type Dialogs =
  | { kind: 'add'; parent: StudioNode | null; nodeType: NodeType }
  | { kind: 'rename'; node: StudioNode }
  | { kind: 'move'; node: StudioNode }
  | { kind: 'delete'; node: StudioNode }
  | null

/** W2-07: outline builder. Drag (mouse, touch, keyboard) reorders within a parent; "Move to…" changes parent. */
export default function ContentPage() {
  const t = useTranslations('studio.tree')
  const errorMessage = useErrorMessage()
  const { id } = useWorkspace()
  const qc = useQueryClient()
  const router = useRouter()
  const tree = useQuery({ queryKey: ['studio', 'nodes', id], queryFn: () => courseNodes(id) })
  const [dialog, setDialog] = useState<Dialogs>(null)
  const [selected, setSelected] = useState<Set<string> | null>(null)
  const refresh = () => qc.invalidateQueries({ queryKey: ['studio', 'nodes', id] })
  const onError = (e: unknown) => {
    toast.error(errorMessage(e))
    if (isApiError(e) && (e.code === 'STALE_WRITE' || e.code === 'SORT_KEY_CONFLICT')) refresh()
  }
  const act = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: refresh,
    onError,
  })
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  function onDragEnd(siblings: StudioNode[], e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return
    const moving = siblings.find((x) => x.id === e.active.id)!
    const rest = siblings.filter((x) => x.id !== moving.id)
    const target = siblings.findIndex((x) => x.id === e.over!.id)
    act.mutate(() =>
      updateNode(moving.id, { lockVersion: moving.lockVersion, sortKey: keyAt(rest, target) }),
    )
  }
  function onTick(n: StudioNode, on: boolean) {
    const next = new Set(selected)
    for (const x of flatten([n])) {
      if (on) next.add(x.id)
      else next.delete(x.id)
    }
    setSelected(next)
  }
  const ctx: TreeCtx = {
    courseId: id,
    sensors,
    onDragEnd,
    run: act.mutate,
    setDialog,
    selected,
    onTick,
  }

  return (
    <QueryView query={tree}>
      {(nodes) => {
        const flat = flatten(nodes)
        const lessons = flat.filter((n) => n.nodeType === 'LESSON')
        const checklist: [boolean, string][] = [
          [
            !flat.some((n) => n.nodeType === 'CHAPTER' && !n.children.length),
            t('checkEmptyChapter'),
          ],
          [
            !lessons.some((n) => !n.hasLive),
            t('checkUnpublishedLessons', { n: lessons.filter((n) => !n.hasLive).length }),
          ],
          [
            !flat.some((n) => n.hasDraft && n.hasLive),
            t('checkDrafts', { n: flat.filter((n) => n.hasDraft && n.hasLive).length }),
          ],
          [!flat.some((n) => n.status !== 'PUBLISHED'), t('checkContainers')],
        ]
        return (
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
            {nodes.length > 0 && (
              <Can perm="studio.content.publish">
                <div className="lg:col-span-2">
                  <BulkPublish
                    courseId={id}
                    nodes={nodes}
                    selected={selected}
                    setSelected={setSelected}
                    refresh={refresh}
                  />
                </div>
              </Can>
            )}
            <div className="flex flex-col gap-3.5">
              {nodes.length ? (
                <div className="rule bg-white">
                  <TreeContext value={ctx}>
                    <Rows nodes={nodes} parent={null} />
                  </TreeContext>
                </div>
              ) : (
                <EmptyState title={t('emptyTitle')} body={t('emptyBody')} />
              )}
              <Can perm="studio.content.create">
                <Button
                  full
                  icon="plus"
                  className="justify-center"
                  onClick={() => setDialog({ kind: 'add', parent: null, nodeType: 'CHAPTER' })}
                >
                  {t('add.CHAPTER')}
                </Button>
              </Can>
              <p className="text-xs text-muted">{t('dragHint')}</p>
            </div>
            <div className="flex flex-col gap-3.5">
              <Card>
                <h2 className="text-base">{t('counts')}</h2>
                {(
                  [
                    ['CHAPTER', 'chapters'],
                    ['LESSON', 'lessons'],
                    ['QUIZ', 'quizzes'],
                  ] as const
                ).map(([type, key]) => (
                  <div key={type} className="flex justify-between text-sm">
                    {t(key)} <b>{flat.filter((n) => n.nodeType === type).length}</b>
                  </div>
                ))}
              </Card>
              <Card>
                <h2 className="text-base">{t('checklist')}</h2>
                <CheckRows items={checklist.map(([ok, label]) => ({ ok, label }))} />
              </Card>
            </div>
            <NodeDialogs
              dialog={dialog}
              close={() => setDialog(null)}
              tree={nodes}
              onCreate={async (parent, nodeType, title) => {
                const created = await createNode({
                  courseId: id,
                  parentId: parent?.id ?? null,
                  nodeType,
                  title,
                  sortKey: keyAfterLast(parent ? parent.children : nodes),
                })
                toast.success(t('createdToast', { title }))
                await refresh()
                if (nodeType === 'LESSON')
                  router.push(`/studio/courses/${id}/lessons/${created.id}`)
                if (nodeType === 'QUIZ') router.push(`/studio/courses/${id}/quizzes/${created.id}`)
              }}
              onRename={async (n, title) => {
                await updateNode(n.id, { lockVersion: n.lockVersion, title })
                toast.success(t('renamedToast'))
                await refresh()
              }}
              onMove={async (n, parent) => {
                await updateNode(n.id, {
                  lockVersion: n.lockVersion,
                  parentId: parent.id,
                  sortKey: keyAfterLast(parent.children),
                })
                await refresh()
              }}
              onDelete={async (n) => {
                const r = await deleteNode(n.id)
                toast.success(t('deleted', { n: r.count }))
                await refresh()
              }}
            />
          </div>
        )
      }}
    </QueryView>
  )
}

interface TreeCtx {
  courseId: string
  sensors: ReturnType<typeof useSensors>
  onDragEnd: (siblings: StudioNode[], e: DragEndEvent) => void
  run: (fn: () => Promise<unknown>) => void
  setDialog: (d: Dialogs) => void
  /** Ticked items while selecting for a bulk publish; null = not selecting. */
  selected: Set<string> | null
  onTick: (n: StudioNode, on: boolean) => void
}
const TreeContext = createContext<TreeCtx | null>(null)

function Rows({ nodes, parent }: { nodes: StudioNode[]; parent: StudioNode | null }) {
  const t = useTranslations('studio.tree')
  const { sensors, onDragEnd } = use(TreeContext)!
  const sorted = [...nodes].sort(byKey)
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={(e) => onDragEnd(sorted, e)}
    >
      <SortableContext items={sorted.map((n) => n.id)} strategy={verticalListSortingStrategy}>
        <ul className="flex flex-col" aria-label={parent ? parent.title : t('outline')}>
          {sorted.map((n) => (
            <Row key={n.id} n={n} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  )
}

function Row({ n }: { n: StudioNode }) {
  const t = useTranslations('studio.tree')
  const { can, canOpen } = useCan()
  const canEdit = can('studio.content.update')
  const { courseId: id, run, setDialog, selected, onTick } = use(TreeContext)!
  const tick = selected && tickOf(n, selected)
  const { setNodeRef, transform, transition, isDragging, attributes, listeners } = useSortable({
    id: n.id,
  })
  const container =
    n.nodeType === 'CHAPTER' || n.nodeType === 'SECTION' || n.nodeType === 'SUBSECTION'
  const editHref =
    n.nodeType === 'LESSON'
      ? `/studio/courses/${id}/lessons/${n.id}`
      : n.nodeType === 'QUIZ'
        ? `/studio/courses/${id}/quizzes/${n.id}`
        : null
  const hasMenu =
    (!!editHref && canOpen(editHref)) ||
    canEdit ||
    can('studio.content.create') ||
    can('studio.content.publish') ||
    can('studio.content.unpublish') ||
    can('studio.content.delete')
  return (
    <li
      ref={setNodeRef}
      style={{
        transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined,
        transition,
      }}
      className={isDragging ? 'relative z-10 opacity-80 shadow-dialog' : ''}
    >
      <div
        className={`flex flex-wrap items-center gap-2.5 border-b border-hairline px-3.5 py-2.5 ${n.nodeType === 'CHAPTER' ? 'bg-surface' : 'bg-white'}`}
        style={{ paddingLeft: 14 + (n.depth - 1) * 24 }}
      >
        {selected ? (
          <input
            type="checkbox"
            aria-label={t('bulk.tick', { title: n.title })}
            checked={tick === true}
            ref={(el) => {
              if (el) el.indeterminate = tick === 'mixed'
            }}
            onChange={() => onTick(n, tick !== true)}
            className="size-4 shrink-0 accent-cta"
          />
        ) : (
          <Can perm="studio.content.update">
            <button
              type="button"
              {...attributes}
              {...listeners}
              aria-label={t('drag', { title: n.title })}
              className="cursor-grab touch-none text-muted"
            >
              <Icon name="grip" size={16} />
            </button>
          </Can>
        )}
        <Icon name={nodeIcon(n.nodeType, null)} size={16} />
        <span className={`min-w-0 flex-1 text-sm ${container ? 'font-bold' : 'font-medium'}`}>
          {editHref && canOpen(editHref) ? (
            <Link href={editHref} className="hover:underline">
              {n.title}
            </Link>
          ) : (
            n.title
          )}
        </span>
        <StatusBadge status={nodeChip(n)} />
        {n.nodeType === 'LESSON' && (
          <label className="flex items-center gap-1 text-xs">
            <input
              type="checkbox"
              checked={n.isFreePreview}
              disabled={!canEdit}
              onChange={(e) =>
                run(() =>
                  updateNode(n.id, { lockVersion: n.lockVersion, isFreePreview: e.target.checked }),
                )
              }
              className="accent-cta"
            />
            {t('free')}
          </label>
        )}
        {hasMenu && (
          <Menu
            label={t('actions', { title: n.title })}
            trigger={<Icon name="down" size={16} />}
            width="w-[220px]"
          >
            {editHref && canOpen(editHref) && (
              <Link href={editHref} className={menuItemClass}>
                {t('edit')}
              </Link>
            )}
            {n.nodeType !== 'LESSON' && (
              <Can perm="studio.content.update">
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => setDialog({ kind: 'rename', node: n })}
                >
                  {t('rename')}
                </button>
              </Can>
            )}
            {container &&
              can('studio.content.create') &&
              childTypes(n.nodeType).map((c) => (
                <button
                  key={c}
                  type="button"
                  className={menuItemClass}
                  onClick={() => setDialog({ kind: 'add', parent: n, nodeType: c })}
                >
                  {t(`add.${c}`)}
                </button>
              ))}
            {(container || n.nodeType === 'QUIZ') &&
              (n.status === 'PUBLISHED' ? (
                <Can perm="studio.content.unpublish">
                  <button
                    type="button"
                    className={menuItemClass}
                    onClick={() => run(() => unpublishNode(n.id))}
                  >
                    {t('unpublish')}
                  </button>
                </Can>
              ) : (
                <Can perm="studio.content.publish">
                  <button
                    type="button"
                    className={menuItemClass}
                    onClick={() => run(() => publishNode(n.id))}
                  >
                    {t('publish')}
                  </button>
                </Can>
              ))}
            {n.nodeType !== 'CHAPTER' && (
              <Can perm="studio.content.update">
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => setDialog({ kind: 'move', node: n })}
                >
                  {t('move')}
                </button>
              </Can>
            )}
            <Can perm="studio.content.delete">
              <button
                type="button"
                className={`${menuItemClass} text-error`}
                onClick={() => setDialog({ kind: 'delete', node: n })}
              >
                {t('delete')}
              </button>
            </Can>
          </Menu>
        )}
      </div>
      {n.children.length > 0 && <Rows nodes={n.children} parent={n} />}
    </li>
  )
}

function NodeDialogs({
  dialog,
  close,
  tree,
  onCreate,
  onRename,
  onMove,
  onDelete,
}: {
  dialog: Dialogs
  close: () => void
  tree: StudioNode[]
  onCreate: (parent: StudioNode | null, type: NodeType, title: string) => Promise<void>
  onRename: (n: StudioNode, title: string) => Promise<void>
  onMove: (n: StudioNode, parent: StudioNode) => Promise<void>
  onDelete: (n: StudioNode) => Promise<void>
}) {
  const t = useTranslations('studio.tree')
  const errorMessage = useErrorMessage()
  const [text, setText] = useState('')
  const [target, setTarget] = useState('')
  if (dialog?.kind === 'delete') {
    const extra = countAll(dialog.node) - 1
    return (
      <ConfirmDialog
        open
        danger
        onClose={close}
        title={t('deleteTitle', { title: dialog.node.title })}
        body={extra ? t('deleteBodyMany', { n: extra }) : t('deleteBody')}
        confirmLabel={t('delete')}
        onConfirm={() => onDelete(dialog.node)}
        done={false}
      />
    )
  }
  if (dialog?.kind === 'move') {
    const targets = moveTargets(tree, dialog.node)
    return (
      <ConfirmDialog
        open
        onClose={() => (setTarget(''), close())}
        title={t('moveTitle', { title: dialog.node.title })}
        confirmLabel={t('move')}
        onConfirm={async () => {
          const p = targets.find((x) => x.id === target)
          if (p) await onMove(dialog.node, p)
          setTarget('')
        }}
      >
        {targets.length ? (
          <SelectField
            label={t('moveTo')}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            options={[
              ['', '—'],
              ...targets.map((p) => [p.id, `${'— '.repeat(p.depth - 1)}${p.title}`] as const),
            ]}
          />
        ) : (
          <p className="text-sm text-muted">{t('noTargets')}</p>
        )}
      </ConfirmDialog>
    )
  }
  const open = dialog?.kind === 'add' || dialog?.kind === 'rename'
  return (
    <Dialog
      open={open}
      onClose={() => (setText(''), close())}
      title={
        dialog?.kind === 'rename'
          ? t('rename')
          : dialog?.kind === 'add'
            ? t(`add.${dialog.nodeType}`)
            : ''
      }
    >
      {open && (
        <form
          className="flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            const title = text.trim() || (dialog.kind === 'rename' ? dialog.node.title : '')
            if (!title) return
            try {
              if (dialog.kind === 'add') await onCreate(dialog.parent, dialog.nodeType, title)
              else await onRename(dialog.node, title)
              setText('')
              close()
            } catch (err) {
              toast.error(errorMessage(err))
            }
          }}
        >
          <TextField
            autoFocus
            label={t('titleLabel')}
            required
            maxLength={255}
            defaultValue={dialog.kind === 'rename' ? dialog.node.title : ''}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm" variant="primary">
              {t('save')}
            </Button>
            <Button size="sm" onClick={() => (setText(''), close())}>
              {t('cancel')}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  )
}
