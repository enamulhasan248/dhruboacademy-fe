import type { StudioNode } from '@/lib/api/endpoints/studio'
import {
  canHold,
  childTypes,
  keyAt,
  keyAfterLast,
  moveTargets,
  publishPlan,
  tickOf,
} from './tree-rules'

const node = (
  id: string,
  nodeType: StudioNode['nodeType'],
  sortKey: string,
  children: StudioNode[] = [],
  parentId: string | null = null,
): StudioNode => ({ id, nodeType, sortKey, children, parentId }) as StudioNode

it('mirrors the DB tree rules', () => {
  expect(canHold(null, 'CHAPTER')).toBe(true)
  expect(canHold('SECTION', 'CHAPTER')).toBe(false)
  expect(canHold('CHAPTER', 'SUBSECTION')).toBe(false)
  expect(childTypes('SUBSECTION')).toEqual(['LESSON', 'QUIZ'])
  expect(childTypes('CHAPTER')).toEqual(['SECTION', 'LESSON', 'QUIZ'])
})

it('makes API-valid sort keys between neighbours', () => {
  expect(keyAfterLast([])).toBe('a0')
  expect(keyAfterLast([{ sortKey: 'a1' }, { sortKey: 'a0' }])).toBe('a2')
  const k = keyAt([{ sortKey: 'a0' }, { sortKey: 'a1' }], 1)
  expect(k > 'a0' && k < 'a1').toBe(true)
  expect(keyAt([{ sortKey: 'a0' }], 0) < 'a0').toBe(true)
  for (const x of [k, keyAt([{ sortKey: 'a0' }], 0)]) expect(x).toMatch(/^[0-9A-Za-z]{1,64}$/)
})

it('never offers a move into the node itself or its own subtree', () => {
  const lesson = node('l', 'LESSON', 'a0', [], 's1')
  const s1 = node('s1', 'SECTION', 'a0', [lesson], 'c1')
  const c1 = node('c1', 'CHAPTER', 'a0', [s1])
  const c2 = node('c2', 'CHAPTER', 'a1')
  expect(moveTargets([c1, c2], s1).map((n) => n.id)).toEqual(['c2'])
  expect(moveTargets([c1, c2], lesson).map((n) => n.id)).toEqual(['c1', 'c2'])
})

it('plans a bulk publish from the ticked items', () => {
  const live = (n: StudioNode, hasDraft = false) => ({
    ...n,
    status: 'PUBLISHED' as const,
    hasDraft,
  })
  const l1 = node('l1', 'LESSON', 'a0', [], 's1')
  const l2 = live(node('l2', 'LESSON', 'a1', [], 's1'))
  const s1 = node('s1', 'SECTION', 'a0', [l1, l2], 'c1')
  const l3 = live(node('l3', 'LESSON', 'a1', [], 'c1'), true)
  const c1 = node('c1', 'CHAPTER', 'a0', [s1, l3])
  const c2 = node('c2', 'CHAPTER', 'a1')
  const tree = [c1, c2]
  const plan = (...ids: string[]) => {
    const p = publishPlan(tree, new Set(ids))
    return [p.ids, p.items.map((n) => n.id)]
  }

  // A parent follows its children, whatever was clicked; an empty chapter stands for itself.
  expect(tickOf(c1, new Set(['l1', 'l2', 'l3']))).toBe(true)
  expect(tickOf(c1, new Set(['c1', 's1', 'l1', 'l2']))).toBe('mixed')
  expect(tickOf(c1, new Set(['c1', 's1']))).toBe(false)
  expect(tickOf(c2, new Set(['c2']))).toBe(true)

  // Unticked items are never sent; parents and pending edits are counted, live items are not.
  expect(plan('c1', 's1', 'l1', 'l2', 'l3')).toEqual([
    ['c1', 's1', 'l1', 'l2', 'l3'],
    ['c1', 's1', 'l1', 'l3'],
  ])
  expect(plan('c1', 's1', 'l2')).toEqual([['l2'], ['c1', 's1']])
  expect(plan()).toEqual([[], []])
})
