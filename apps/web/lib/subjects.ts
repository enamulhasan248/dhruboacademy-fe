import type { SubjectArtId, SubjectColour, SubjectRef } from '@/lib/api/types'

/** The drawing each built-in picture stands for: public/art/course-<place from 1>-{light,dark}.jpg. */
const PICTURES: SubjectArtId[] = ['physics', 'math', 'chemistry', 'biology', 'ict', 'other']

/** What a course is drawn from. */
export type Drawn = { id: string; subject: Pick<SubjectRef, 'colour' | 'art'> | null }

/** The subjects to choose from: each once, in the admin's order. */
export const subjectsIn = (list: (SubjectRef | null)[]): SubjectRef[] =>
  [...new Map(list.flatMap((s) => (s ? [[s.id, s] as const] : []))).values()].sort(
    (a, b) => a.sortOrder - b.sortOrder,
  )

/** Built-in picture for a course without its own thumbnail. */
export function artFor(subject: SubjectRef | null) {
  const n = PICTURES.indexOf(subject?.art ?? 'other') + 1
  return { light: `/art/course-${n}-light.jpg`, dark: `/art/course-${n}-dark.jpg` }
}

export const drawingOf = (path: string): SubjectArtId =>
  PICTURES[Number(/^\/art\/course-(\d)-/.exec(path)?.[1]) - 1] ?? 'other'

const COLOUR_OF: Record<Exclude<SubjectArtId, 'other'>, SubjectColour> = {
  physics: 'amber',
  chemistry: 'coral',
  math: 'azure',
  biology: 'leaf',
  ict: 'cream',
}
/** A built-in picture an admin picked: its drawing, on that drawing's own colour. */
export function drawnAs(path: string, id: string): Drawn {
  const art = drawingOf(path)
  return { id, subject: art === 'other' ? null : { art, colour: COLOUR_OF[art] } }
}
