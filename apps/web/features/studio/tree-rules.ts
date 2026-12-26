import { generateKeyBetween } from 'fractional-indexing'
import type { NodeType } from '@/lib/api/types'
import type { StudioNode } from '@/lib/api/endpoints/studio'

// Outline rules (DB INVALID_TREE): chapters at the root, sections in chapters, sub-sections in sections,
// lessons and quizzes inside any of the three.
const PARENTS: Record<NodeType, (NodeType | null)[]> = {
  CHAPTER: [null],
  SECTION: ['CHAPTER'],
  SUBSECTION: ['SECTION'],
  LESSON: ['CHAPTER', 'SECTION', 'SUBSECTION'],
  QUIZ: ['CHAPTER', 'SECTION', 'SUBSECTION'],
}
export const canHold = (parent: NodeType | null, child: NodeType) => PARENTS[child].includes(parent)
export const childTypes = (parent: NodeType): NodeType[] =>
  (['SECTION', 'SUBSECTION', 'LESSON', 'QUIZ'] as NodeType[]).filter((c) => canHold(parent, c))

/** Sort key after the last child (fractional-indexing, the API's base-62 alphabet). */
export const keyAfterLast = (siblings: { sortKey: string }[]) =>
  generateKeyBetween(siblings.length ? [...siblings].sort(byKey).at(-1)!.sortKey : null, null)

/** Key for moving an item to `index` among `siblings` (the item itself excluded). */
export function keyAt(siblings: { sortKey: string }[], index: number) {
  const s = [...siblings].sort(byKey)
  return generateKeyBetween(s[index - 1]?.sortKey ?? null, s[index]?.sortKey ?? null)
}

export const byKey = (a: { sortKey: string }, b: { sortKey: string }) =>
  a.sortKey < b.sortKey ? -1 : a.sortKey > b.sortKey ? 1 : 0

export const countAll = (n: StudioNode): number =>
  1 + n.children.reduce((s, c) => s + countAll(c), 0)

export function flatten(nodes: StudioNode[], out: StudioNode[] = []) {
  for (const n of [...nodes].sort(byKey)) {
    out.push(n)
    flatten(n.children, out)
  }
  return out
}

/** Places this node may move to: every valid parent except itself and its own subtree. */
export function moveTargets(tree: StudioNode[], node: StudioNode) {
  const banned = new Set(flatten([node]).map((n) => n.id))
  return flatten(tree).filter(
    (p) => !banned.has(p.id) && p.id !== node.parentId && canHold(p.nodeType, node.nodeType),
  )
}

/** Tick box state. A parent follows its children; a lesson, quiz or empty chapter stands for itself. */
export function tickOf(n: StudioNode, selected: Set<string>): boolean | 'mixed' {
  if (!n.children.length) return selected.has(n.id)
  const ticks = new Set(n.children.map((c) => tickOf(c, selected)))
  return ticks.size === 1 ? [...ticks][0]! : 'mixed'
}

/**
 * Bulk publish: `ids` to send (fully ticked) and `items` that would change, including the parents
 * the API publishes along with them.
 */
export function publishPlan(tree: StudioNode[], selected: Set<string>) {
  const flat = flatten(tree)
  return {
    ids: flat.filter((n) => tickOf(n, selected) === true).map((n) => n.id),
    items: flat.filter(
      (n) => tickOf(n, selected) !== false && (n.status !== 'PUBLISHED' || n.hasDraft),
    ),
  }
}

/** Studio status chip: Draft / Live / Live with unpublished changes / Unpublished. */
export const nodeChip = (n: StudioNode) =>
  n.status === 'PUBLISHED' ? (n.hasDraft ? 'HAS_DRAFT' : 'LIVE') : n.status
