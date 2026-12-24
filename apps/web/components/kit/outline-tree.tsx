import { useTranslations } from 'next-intl'
import type { ContentKind, NodeType, OutlineNode } from '@/lib/api/types'
import { formatDuration } from '@/lib/format'
import { Link } from '@/i18n/navigation'
import { Icon, type IconName } from '@/components/ui/icon'
import { Tag } from '@/components/ui/display'

// Prototype `outline`: read-only tree. Public: lock / free-preview play. Learn: completion ticks + current row.
type Item = Omit<OutlineNode, 'children'> & {
  status?: 'IN_PROGRESS' | 'COMPLETED' | null
  children: Item[]
}

export function nodeIcon(nodeType: NodeType, kind: ContentKind | null): IconName {
  if (nodeType === 'CHAPTER') return 'book'
  if (nodeType === 'SECTION' || nodeType === 'SUBSECTION') return 'chev'
  if (nodeType === 'QUIZ') return 'quiz'
  return kind === 'VIDEO' ? 'video' : kind === 'IMAGE' ? 'img' : 'file'
}

export const isContainer = (t: NodeType) => t === 'CHAPTER' || t === 'SECTION' || t === 'SUBSECTION'

/** Lessons and quizzes in reading order. */
export function flatItems<T extends { nodeType: NodeType; children: T[] }>(nodes: T[]): T[] {
  return nodes.flatMap((n) => (isContainer(n.nodeType) ? flatItems(n.children) : [n]))
}

export function OutlineTree({
  nodes,
  mode,
  slug,
  currentId,
  onLocked,
}: {
  nodes: Item[]
  mode: 'public' | 'learn' | 'preview'
  slug: string
  currentId?: string
  /** Locked rows become buttons (free-preview player opens the paywall dialog). */
  onLocked?: () => void
}) {
  return (
    <div className="flex flex-col gap-0.5 glass p-1.5">
      {nodes.map((n) => (
        <Row key={n.id} n={n} mode={mode} slug={slug} currentId={currentId} onLocked={onLocked} />
      ))}
    </div>
  )
}

export function counts(n: Pick<Item, 'children'>) {
  const items = flatItems(n.children)
  return {
    lessons: items.filter((x) => x.nodeType === 'LESSON').length,
    quizzes: items.filter((x) => x.nodeType === 'QUIZ').length,
  }
}

/** One outline row with its children. */
export function Row({
  n,
  mode,
  slug,
  currentId,
  onLocked,
}: {
  n: Item
  mode: 'public' | 'learn' | 'preview'
  slug: string
  currentId?: string
  onLocked?: () => void
}) {
  const t = useTranslations('outline')
  const pad = { paddingLeft: 12 + (n.depth - 1) * 20 }
  if (isContainer(n.nodeType)) {
    const c = counts(n)
    const head = (
      <span className="flex min-w-0 flex-1 items-center gap-2.5">
        <Icon name={nodeIcon(n.nodeType, null)} size={16} />
        <span className="min-w-0 flex-1 text-sm font-semibold">
          {n.title}
          {n.nodeType === 'CHAPTER' && (
            <span className="ml-2 text-xs font-normal text-muted">{t('counts', c)}</span>
          )}
        </span>
      </span>
    )
    return n.nodeType === 'CHAPTER' ? (
      <details open className="group">
        <summary className="flex cursor-pointer list-none items-center gap-2.5 rounded-[10px] bg-surface/55 px-3 py-2.5 text-cta [&::-webkit-details-marker]:hidden">
          {head}
          <Icon
            name="down"
            size={16}
            className="transition-transform duration-300 ease-out-soft group-open:rotate-180"
          />
        </summary>
        {n.children.map((k) => (
          <Row key={k.id} n={k} mode={mode} slug={slug} currentId={currentId} onLocked={onLocked} />
        ))}
      </details>
    ) : (
      <div>
        <div className="flex items-center gap-2.5 px-3 py-2.5 text-cta" style={pad}>
          {head}
        </div>
        {n.children.map((k) => (
          <Row key={k.id} n={k} mode={mode} slug={slug} currentId={currentId} onLocked={onLocked} />
        ))}
      </div>
    )
  }

  const current = n.id === currentId
  const open = mode === 'learn' || n.isFreePreview
  const href =
    mode === 'learn'
      ? `/learn/${slug}/${n.id}`
      : n.isFreePreview
        ? `/courses/${slug}/preview/${n.id}`
        : null
  const body = (
    <>
      <Icon name={nodeIcon(n.nodeType, n.contentKind)} size={16} className="text-muted" />
      <span className="min-w-0 flex-1 text-sm font-medium">{n.title}</span>
      {n.durationSeconds != null && mode !== 'preview' && (
        <span className="text-xs text-muted">{formatDuration(n.durationSeconds)}</span>
      )}
      {mode !== 'learn' &&
        (open ? (
          <span className="flex items-center gap-1.5">
            <Tag color="bg-mint">{t('preview')}</Tag>
            <Icon name="play" size={14} />
          </span>
        ) : (
          <Icon name="lock" size={14} className="text-muted" label={t('locked')} />
        ))}
      {mode === 'learn' &&
        (n.status === 'COMPLETED' ? (
          <span className="flex size-[18px] items-center justify-center rounded-full bg-cta text-white">
            <Icon name="check" size={11} label={t('done')} />
          </span>
        ) : (
          <span
            className="size-[18px] rounded-full border-[1.5px] border-field bg-white"
            aria-label={t('notDone')}
            role="img"
          />
        ))}
    </>
  )
  const cls = `flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-ink transition-colors duration-150 ${current ? 'bg-glow/60' : ''}`
  return href ? (
    <Link
      href={href}
      className={`${cls} hover:bg-hover`}
      style={pad}
      aria-current={current ? 'page' : undefined}
    >
      {body}
    </Link>
  ) : onLocked ? (
    <button
      type="button"
      onClick={onLocked}
      className={`${cls} w-full text-left hover:bg-hover`}
      style={pad}
    >
      {body}
    </button>
  ) : (
    <div className={cls} style={pad}>
      {body}
    </div>
  )
}
