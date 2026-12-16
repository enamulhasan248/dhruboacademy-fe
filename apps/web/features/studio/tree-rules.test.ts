import type { StudioNode } from '@/lib/api/endpoints/studio'
import { canHold, childTypes, keyAt, keyAfterLast, moveTargets } from './tree-rules'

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
