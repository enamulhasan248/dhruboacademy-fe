'use client'

import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState, type Dispatch, type SetStateAction } from 'react'
import { toast } from 'sonner'
import { savePublicDetails, type AdminCourse } from '@/lib/api/endpoints/admin'
import { fieldErrors, isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { Button } from '@/components/ui/button'
import { Banner, Card } from '@/components/ui/display'
import { TextArea, TextField } from '@/components/ui/form'
import { SubjectSelect } from '@/features/studio/subject-select'

/** Same limits as the API (courses.dto PublicDetailsDto). */
const MAX = { offline: 100_000, includes: 6, line: 80, faq: 10, q: 120, a: 400 } as const

const formOf = (c: AdminCourse) => ({
  id: c.id,
  lockVersion: c.lockVersion,
  subjectId: c.subjectId,
  offline: String(c.offlineStudents),
  includes: c.includes,
  faq: c.faq,
})
type Form = ReturnType<typeof formOf>
/** State of the page, so what is typed outlives the tab: `useState<PublicDetailsDraft>(null)`. */
export type PublicDetailsDraft = Form | null

/** What the course page says besides the teacher's own text: subject, offline students, extra lines, questions. */
export function PublicDetails({
  course,
  draft: [draft, setDraft],
  onSaved,
}: {
  course: AdminCourse
  draft: [PublicDetailsDraft, Dispatch<SetStateAction<PublicDetailsDraft>>]
  onSaved: (c: AdminCourse) => unknown
}) {
  const t = useTranslations('admin.publicDetails')
  const e = useTranslations('errors')
  const errorMessage = useErrorMessage()
  // Kept with the version it was typed on, so a change made meanwhile is refused and never overwritten.
  const typed = draft?.id === course.id ? draft : null
  const [tried, setTried] = useState(false)
  const v = typed ?? formOf(course)
  const set = (change: Partial<Form>) => setDraft({ ...v, ...change })
  const setQuestion = (i: number, change: Partial<Form['faq'][number]>) =>
    set({ faq: v.faq.map((x, k) => (k === i ? { ...x, ...change } : x)) })

  const save = useMutation({
    mutationFn: (sent: PublicDetailsDraft) => {
      const d = sent ?? formOf(course)
      return savePublicDetails(course.id, {
        lockVersion: d.lockVersion,
        subjectId: d.subjectId,
        offlineStudents: Number(d.offline),
        includes: d.includes.map((x) => x.trim()).filter(Boolean),
        faq: d.faq.map(({ q, a }) => ({ q: q.trim(), a: a.trim() })).filter(({ q }) => q),
      })
    },
    onSuccess: (c, sent) => {
      toast.success(t('saved'))
      onSaved(c)
      // Typed while the save was running: stays, on top of what was just saved.
      setDraft((now) =>
        now === sent ? null : now?.id === c.id ? { ...now, lockVersion: c.lockVersion } : now,
      )
      setTried(false)
    },
  })

  const tooLong = (text: string, max: number) => {
    const n = text.trim().length
    return n > max ? t('tooLong', { max, n }) : null
  }
  const offline = v.offline === '' ? NaN : Number(v.offline)
  const errors = {
    offline:
      Number.isInteger(offline) && offline >= 0 && offline <= MAX.offline
        ? null
        : t('offlineInvalid'),
    includes: v.includes.map((x) => tooLong(x, MAX.line)),
    faq: v.faq.map(({ q, a }) => ({
      q: a.trim() && !q.trim() ? t('questionMissing') : tooLong(q, MAX.q),
      a: q.trim() && !a.trim() ? t('answerMissing') : tooLong(a, MAX.a),
    })),
  }
  const bad =
    !!errors.offline || errors.includes.some(Boolean) || errors.faq.some((x) => x.q || x.a)
  const shown = tried ? errors : null
  const stale = isApiError(save.error) && save.error.code === 'STALE_WRITE'
  const problem =
    tried && bad
      ? e('VALIDATION_FAILED')
      : stale
        ? t('stale')
        : save.isError
          ? errorMessage(save.error)
          : null

  return (
    <Card as="section">
      <h2 className="text-base">{t('title')}</h2>
      <form
        noValidate
        className="flex max-w-3xl flex-col gap-6"
        onSubmit={(ev) => {
          ev.preventDefault()
          setTried(true)
          if (!bad) save.mutate(typed)
        }}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SubjectSelect
            current={course.subjectId}
            value={v.subjectId}
            onChange={(subjectId) => set({ subjectId })}
            refused={!!fieldErrors(save.error).subjectId}
          />
          <TextField
            type="number"
            min={0}
            max={MAX.offline}
            label={t('offline')}
            hint={t('offlineHint')}
            value={v.offline}
            onChange={(ev) => set({ offline: ev.target.value })}
            error={shown?.offline}
          />
        </div>
        <fieldset className="flex min-w-0 flex-col gap-2.5">
          <legend className="text-sm font-semibold">{t('includes')}</legend>
          <p className="text-xs text-muted">
            {t('includesHint', { n: v.includes.length, max: MAX.includes })}
          </p>
          {v.includes.map((x, i) => (
            <div key={i} className="flex items-start gap-2">
              <TextField
                wrap="flex-1"
                aria-label={t('line', { n: i + 1 })}
                value={x}
                onChange={(ev) =>
                  set({ includes: v.includes.map((y, k) => (k === i ? ev.target.value : y)) })
                }
                error={shown?.includes[i]}
              />
              <Button
                size="sm"
                icon="trash"
                aria-label={t('removeLine', { n: i + 1 })}
                onClick={() => set({ includes: v.includes.filter((_, k) => k !== i) })}
              />
            </div>
          ))}
          <Button
            size="sm"
            icon="plus"
            className="self-start"
            disabled={v.includes.length >= MAX.includes}
            onClick={() => set({ includes: [...v.includes, ''] })}
          >
            {t('addLine')}
          </Button>
        </fieldset>
        <fieldset className="flex min-w-0 flex-col gap-2.5">
          <legend className="text-sm font-semibold">{t('faq')}</legend>
          <p className="text-xs text-muted">{t('faqHint', { n: v.faq.length, max: MAX.faq })}</p>
          {v.faq.map((x, i) => (
            <div
              key={i}
              className="flex items-start gap-2 rounded-xl border border-line bg-chip p-3.5"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <TextField
                  label={t('question', { n: i + 1 })}
                  value={x.q}
                  onChange={(ev) => setQuestion(i, { q: ev.target.value })}
                  error={shown?.faq[i].q}
                />
                <TextArea
                  rows={2}
                  label={t('answer', { n: i + 1 })}
                  value={x.a}
                  onChange={(ev) => setQuestion(i, { a: ev.target.value })}
                  error={shown?.faq[i].a}
                />
              </div>
              <Button
                size="sm"
                icon="trash"
                aria-label={t('removeQuestion', { n: i + 1 })}
                onClick={() => set({ faq: v.faq.filter((_, k) => k !== i) })}
              />
            </div>
          ))}
          <Button
            size="sm"
            icon="plus"
            className="self-start"
            disabled={v.faq.length >= MAX.faq}
            onClick={() => set({ faq: [...v.faq, { q: '', a: '' }] })}
          >
            {t('addQuestion')}
          </Button>
        </fieldset>
        {problem && <Banner tone="error">{problem}</Banner>}
        <div>
          <Button type="submit" variant="primary" pending={save.isPending}>
            {t('save')}
          </Button>
        </div>
      </form>
    </Card>
  )
}
