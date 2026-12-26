import type { IconName } from '@/components/ui/icon'

/** HSC Science subjects (prototype `SUBJ`), in chip order. `art` = public/art/course-<n>-{light,dark}.jpg. */
export const SUBJECTS = [
  { id: 'physics', icon: 'atom', art: 1, words: ['physics', 'পদার্থ'] },
  { id: 'chemistry', icon: 'flask', art: 3, words: ['chemistry', 'রসায়ন'] },
  { id: 'math', icon: 'sigma', art: 2, words: ['math', 'গণিত'] },
  { id: 'biology', icon: 'leaf', art: 4, words: ['biology', 'জীব'] },
  { id: 'ict', icon: 'cpu', art: 5, words: ['ict', 'programming', 'python', 'আইসিটি', 'তথ্য'] },
] as const satisfies readonly {
  id: string
  icon: IconName
  art: number
  words: readonly string[]
}[]

export type SubjectId = (typeof SUBJECTS)[number]['id']

/**
 * shortcut: courses and teachers carry no subject field yet, so it is read from the title/headline
 * words (English or Bangla). Replace with a real `subject` column when the API adds one.
 */
export function subjectOf(text: string | null | undefined): SubjectId | null {
  // Bangla letters such as য় have two encodings; NFC makes them one.
  const s = (text ?? '').normalize('NFC').toLowerCase()
  // Latin words must start a word ("ICT", not "predict"); \b does not work on Bangla letters.
  const has = (w: string) =>
    /^[a-z]/.test(w) ? new RegExp(`\\b${w}`).test(s) : s.includes(w.normalize('NFC'))
  return SUBJECTS.find((x) => x.words.some(has))?.id ?? null
}

/** Fallback card art for a course without its own thumbnail: by subject, else the generic science art. */
export function artFor(title: string) {
  const n = SUBJECTS.find((x) => x.id === subjectOf(title))?.art ?? 6
  return { light: `/art/course-${n}-light.jpg`, dark: `/art/course-${n}-dark.jpg` }
}
