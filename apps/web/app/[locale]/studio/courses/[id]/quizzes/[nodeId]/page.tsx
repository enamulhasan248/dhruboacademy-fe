'use client'

import { Can } from '@/components/auth/can'
import { useCan } from '@/lib/auth/use-can'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { generateNKeysBetween } from 'fractional-indexing'
import { useTranslations } from 'next-intl'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  addQuestion,
  courseNodes,
  publishNode,
  removeQuestion,
  studioQuiz,
  updateNode,
  updateQuestion,
  updateQuizSettings,
  type QuestionInput,
  type StudioQuestion,
  type StudioQuiz,
} from '@/lib/api/endpoints/studio'
import { useErrorMessage } from '@/lib/api/use-error-message'
import type { QuestionType, RichText } from '@/lib/api/types'
import { Link } from '@/i18n/navigation'
import { Button, ButtonLink } from '@/components/ui/button'
import { Banner, Card, Label, StatusBadge } from '@/components/ui/display'
import { ConfirmDialog } from '@/components/ui/dialog'
import { Checkbox, SelectField, TextArea, TextField, formValues } from '@/components/ui/form'
import { QueryView } from '@/components/ui/query-view'
import { plainText } from '@/components/kit/rich-text'
import { byKey, flatten, keyAfterLast, keyAt } from '@/features/studio/tree-rules'
import { useWorkspace } from '@/features/studio/use-workspace'

const doc = (text: string): RichText => ({
  type: 'doc',
  content: text
    .split('\n')
    .filter(Boolean)
    .map((p) => ({ type: 'paragraph', content: [{ type: 'text', text: p }] })),
})

/** W2-11: quizzes never block progress; teacher attempts are previews and are not counted. */
export default function QuizEditorPage() {
  const { nodeId } = useParams<{ nodeId: string }>()
  const { id } = useWorkspace()
  const tree = useQuery({ queryKey: ['studio', 'nodes', id], queryFn: () => courseNodes(id) })
  const node = tree.data && flatten(tree.data).find((n) => n.id === nodeId)
  const quiz = useQuery({
    queryKey: ['studio', 'quiz', node?.quizId],
    queryFn: () => studioQuiz(node!.quizId!),
    enabled: !!node?.quizId,
  })
  return (
    <QueryView query={quiz}>
      {(q) => <QuizEditor quiz={q} nodeLock={node!.lockVersion} />}
    </QueryView>
  )
}

function QuizEditor({ quiz, nodeLock }: { quiz: StudioQuiz; nodeLock: number }) {
  const t = useTranslations('studio.quiz')
  // Read-only parts for people without the matching permission (W3-33).
  const { can } = useCan()
  const errorMessage = useErrorMessage()
  const qc = useQueryClient()
  const { id, course } = useWorkspace()
  const set = (q: StudioQuiz) => qc.setQueryData(['studio', 'quiz', quiz.id], q)
  const onError = (e: unknown) => toast.error(errorMessage(e))
  const settings = useMutation({
    mutationFn: (v: Record<string, string>) =>
      updateQuizSettings(quiz.id, {
        lockVersion: quiz.lockVersion,
        maxAttempts: v.maxAttempts ? Number(v.maxAttempts) : null,
        passPercent: Number(v.passPercent || 0),
        timeLimitSeconds: v.timeLimit ? Number(v.timeLimit) * 60 : null,
        showCorrectAnswers: v.showCorrectAnswers === 'on',
        shuffleQuestions: v.shuffleQuestions === 'on',
        shuffleOptions: v.shuffleOptions === 'on',
      }),
    onSuccess: (q) => (set(q), toast.success(t('settingsSaved'))),
    onError,
  })
  const rename = useMutation({
    mutationFn: (title: string) => updateNode(quiz.nodeId, { lockVersion: nodeLock, title }),
    onSuccess: () => (toast.success(t('renamed')), qc.invalidateQueries({ queryKey: ['studio'] })),
    onError,
  })
  const add = useMutation({
    mutationFn: () =>
      addQuestion(quiz.id, {
        questionType: 'SINGLE_CHOICE',
        prompt: doc(t('newQuestion')),
        sortKey: keyAfterLast(quiz.questions),
        options: [
          { label: t('optionN', { n: 1 }), isCorrect: true, sortKey: 'a0' },
          { label: t('optionN', { n: 2 }), isCorrect: false, sortKey: 'a1' },
        ],
      }),
    onSuccess: (q) => (set(q), toast.success(t('questionAdded'))),
    onError,
  })
  const publish = useMutation({
    mutationFn: () => publishNode(quiz.nodeId),
    onSuccess: () => (
      toast.success(t('published')),
      qc.invalidateQueries({ queryKey: ['studio'] })
    ),
  })
  const sorted = [...quiz.questions].sort(byKey)
  const numberOf = (qid: string | null) => sorted.findIndex((x) => x.id === qid) + 1
  return (
    <div className="flex flex-col gap-3.5">
      <nav className="flex gap-1.5 text-xs text-muted">
        <Link href={`/studio/courses/${id}/content`} className="hover:underline">
          {t('outline')}
        </Link>
        <span>/ {quiz.title}</span>
      </nav>
      <Banner tone="info">{t('neverBlocks')}</Banner>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          const title = formValues(e).title.trim()
          if (title && title !== quiz.title) rename.mutate(title)
        }}
      >
        <TextField
          wrap="flex-1 min-w-60"
          name="title"
          label={t('title')}
          defaultValue={quiz.title}
          maxLength={255}
          required
          disabled={!can('studio.content.update')}
        />
        <Can perm="studio.content.update">
          <Button type="submit" size="sm" pending={rename.isPending}>
            {t('rename')}
          </Button>
        </Can>
        <StatusBadge status={quiz.status} />
      </form>
      <Card as="section">
        <h2 className="text-base">{t('settings')}</h2>
        <form
          className="grid grid-cols-1 items-end gap-3 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault()
            settings.mutate(formValues(e))
          }}
        >
          <fieldset disabled={!can('studio.quizzes.update')} className="contents">
            <TextField
              name="maxAttempts"
              type="number"
              min={1}
              max={100}
              label={t('attempts')}
              hint={t('attemptsHint')}
              defaultValue={quiz.maxAttempts ?? ''}
            />
            <TextField
              name="passPercent"
              type="number"
              min={0}
              max={100}
              step="0.01"
              label={t('passMark')}
              hint={t('passHint')}
              defaultValue={Number(quiz.passPercent) || ''}
            />
            <TextField
              name="timeLimit"
              type="number"
              min={1}
              max={1440}
              label={t('timeLimit')}
              hint={t('timeHint')}
              defaultValue={quiz.timeLimitSeconds ? quiz.timeLimitSeconds / 60 : ''}
            />
            <Checkbox
              name="showCorrectAnswers"
              label={t('showCorrect')}
              defaultChecked={quiz.showCorrectAnswers}
            />
            <Checkbox
              name="shuffleQuestions"
              label={t('shuffleQuestions')}
              defaultChecked={quiz.shuffleQuestions}
            />
            <Checkbox
              name="shuffleOptions"
              label={t('shuffleOptions')}
              defaultChecked={quiz.shuffleOptions}
            />
            <div>
              <Can perm="studio.quizzes.update">
                <Button type="submit" size="sm" variant="primary" pending={settings.isPending}>
                  {t('saveSettings')}
                </Button>
              </Can>
            </div>
          </fieldset>
        </form>
      </Card>
      {sorted.map((q, i) => (
        <QuestionCard
          key={`${q.id}-${q.sortKey}`}
          q={q}
          n={i + 1}
          onSaved={set}
          onMove={(dir) => {
            const rest = sorted.filter((x) => x.id !== q.id)
            const target = Math.max(0, Math.min(rest.length, i + dir))
            updateQuestion(q.id, toInput(q, keyAt(rest, target))).then(
              (r) => (set(r), toast.success(t('reordered'))),
              onError,
            )
          }}
          first={i === 0}
          last={i === sorted.length - 1}
        />
      ))}
      <Can perm="studio.quizzes.create">
        <Button
          full
          icon="plus"
          className="justify-center"
          pending={add.isPending}
          onClick={() => add.mutate()}
        >
          {t('addQuestion')}
        </Button>
      </Can>
      {quiz.problems.length > 0 && (
        <Banner tone="warning">
          <ul>
            {quiz.problems.map((p) => (
              <li key={`${p.questionId}-${p.problem}`}>
                {p.questionId
                  ? t('problemQ', {
                      n: numberOf(p.questionId),
                      problem: t(`problem.${p.problem}` as 'problem.NO_QUESTIONS'),
                    })
                  : t(`problem.${p.problem}` as 'problem.NO_QUESTIONS')}
              </li>
            ))}
          </ul>
        </Banner>
      )}
      {publish.isError && <Banner tone="error">{errorMessage(publish.error)}</Banner>}
      <div className="flex flex-wrap gap-2.5">
        {course && (
          <ButtonLink icon="eye" href={`/learn/${course.slug}/${quiz.nodeId}`}>
            {t('preview')}
          </ButtonLink>
        )}
        <Can perm="studio.content.publish">
          <Button
            variant="primary"
            disabled={quiz.problems.length > 0}
            pending={publish.isPending}
            onClick={() => publish.mutate()}
          >
            {t('publish')}
          </Button>
        </Can>
      </div>
    </div>
  )
}

const toInput = (q: StudioQuestion, sortKey = q.sortKey): QuestionInput => ({
  questionType: q.questionType,
  prompt: q.prompt,
  explanation: q.explanation,
  points: Number(q.points),
  sortKey,
  options: q.options.map((o) => ({
    id: o.id,
    label: o.label,
    isCorrect: o.isCorrect,
    sortKey: o.sortKey,
  })),
})

function QuestionCard({
  q,
  n,
  onSaved,
  onMove,
  first,
  last,
}: {
  q: StudioQuestion
  n: number
  onSaved: (quiz: StudioQuiz) => void
  onMove: (dir: -1 | 1) => void
  first: boolean
  last: boolean
}) {
  const t = useTranslations('studio.quiz')
  const errorMessage = useErrorMessage()
  const [type, setType] = useState<QuestionType>(q.questionType)
  const [prompt, setPrompt] = useState(plainText(q.prompt))
  const [explanation, setExplanation] = useState(plainText(q.explanation))
  const [points, setPoints] = useState(Number(q.points))
  const [options, setOptions] = useState(() => [...q.options].sort(byKey).map((o) => ({ ...o })))
  const [dirty, setDirty] = useState(false)
  const [del, setDel] = useState(false)
  const { can } = useCan()
  const canEdit = can('studio.quizzes.update')
  const change =
    <T,>(setter: (v: T) => void) =>
    (v: T) => (setter(v), setDirty(true))
  const save = useMutation({
    mutationFn: () => {
      const keys = generateNKeysBetween(null, null, options.length) // fresh order keys for the options as shown
      return updateQuestion(q.id, {
        questionType: type,
        prompt: doc(prompt),
        explanation: explanation.trim() ? doc(explanation) : null,
        points,
        sortKey: q.sortKey,
        options: options.map((o, i) => ({
          id: o.id || undefined,
          label: o.label,
          isCorrect: o.isCorrect,
          sortKey: keys[i],
        })),
      })
    },
    onSuccess: (quiz) => (onSaved(quiz), setDirty(false), toast.success(t('questionSaved'))),
    onError: (e) => toast.error(errorMessage(e)),
  })
  const single = type !== 'MULTIPLE_CHOICE'
  const setCorrect = (i: number, on: boolean) =>
    change(setOptions)(
      options.map((o, k) => ({ ...o, isCorrect: single ? k === i : k === i ? on : o.isCorrect })),
    )
  return (
    <Card as="section">
      <div className="flex flex-wrap items-center gap-2">
        <Label>{t('questionN', { n })}</Label>
        <div className="flex-1" />
        <Can perm="studio.quizzes.update">
          <Button
            size="sm"
            variant="ghost"
            disabled={first}
            onClick={() => onMove(-1)}
            aria-label={t('moveUp')}
          >
            ↑
          </Button>
        </Can>
        <Can perm="studio.quizzes.update">
          <Button
            size="sm"
            variant="ghost"
            disabled={last}
            onClick={() => onMove(1)}
            aria-label={t('moveDown')}
          >
            ↓
          </Button>
        </Can>
        <Can perm="studio.quizzes.delete">
          <Button size="sm" variant="ghost" icon="trash" onClick={() => setDel(true)}>
            {t('delete')}
          </Button>
        </Can>
      </div>
      <fieldset disabled={!canEdit} className="flex min-w-0 flex-col gap-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_200px_100px]">
          <TextArea
            label={t('prompt')}
            rows={2}
            value={prompt}
            onChange={(e) => change(setPrompt)(e.target.value)}
          />
          <SelectField
            label={t('type')}
            value={type}
            onChange={(e) => {
              const v = e.target.value as QuestionType
              change(setType)(v)
              if (v === 'TRUE_FALSE')
                setOptions([
                  { id: '', label: t('true'), isCorrect: true, sortKey: 'a0' },
                  { id: '', label: t('false'), isCorrect: false, sortKey: 'a1' },
                ])
              else if (v === 'SINGLE_CHOICE')
                setOptions(
                  options.map((o, i) => ({
                    ...o,
                    isCorrect: i === options.findIndex((x) => x.isCorrect),
                  })),
                )
            }}
            options={(['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE'] as const).map(
              (x) => [x, t(`types.${x}`)] as const,
            )}
          />
          <TextField
            label={t('points')}
            type="number"
            min={0.01}
            max={100}
            step="0.01"
            value={points}
            onChange={(e) => change(setPoints)(Number(e.target.value))}
          />
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-[12px] font-bold">
            {single ? t('optionsOne') : t('optionsMany')}
          </legend>
          {options.map((o, i) => (
            <div key={o.id || `new-${i}`} className="flex items-center gap-2">
              <input
                type={single ? 'radio' : 'checkbox'}
                name={`correct-${q.id}`}
                checked={o.isCorrect}
                onChange={(e) => setCorrect(i, e.target.checked)}
                aria-label={t('markCorrect', { n: i + 1 })}
                className="size-[18px] accent-cta"
              />
              <input
                value={o.label}
                onChange={(e) =>
                  change(setOptions)(
                    options.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)),
                  )
                }
                aria-label={t('optionN', { n: i + 1 })}
                maxLength={1000}
                className="min-w-0 flex-1 rounded-lg border border-field bg-white/85 px-2.5 py-1.5 text-sm"
              />
              {type !== 'TRUE_FALSE' && options.length > 2 && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => change(setOptions)(options.filter((_, k) => k !== i))}
                  aria-label={t('removeOption', { n: i + 1 })}
                >
                  ×
                </Button>
              )}
            </div>
          ))}
          {type !== 'TRUE_FALSE' && options.length < 10 && (
            <div>
              <Button
                size="sm"
                variant="ghost"
                icon="plus"
                onClick={() =>
                  change(setOptions)([
                    ...options,
                    { id: '', label: '', isCorrect: false, sortKey: '' },
                  ])
                }
              >
                {t('addOption')}
              </Button>
            </div>
          )}
        </fieldset>
        <TextArea
          label={t('explanation')}
          rows={2}
          value={explanation}
          placeholder={t('explanationHint')}
          onChange={(e) => change(setExplanation)(e.target.value)}
        />
      </fieldset>
      <div>
        <Can perm="studio.quizzes.update">
          <Button
            size="sm"
            variant={dirty ? 'primary' : 'outline'}
            disabled={!dirty || !prompt.trim() || options.some((o) => !o.label.trim())}
            pending={save.isPending}
            onClick={() => save.mutate()}
          >
            {t('saveQuestion')}
          </Button>
        </Can>
      </div>
      <ConfirmDialog
        open={del}
        danger
        onClose={() => setDel(false)}
        title={t('deleteTitle', { n })}
        body={t('deleteBody')}
        confirmLabel={t('delete')}
        onConfirm={async () => onSaved(await removeQuestion(q.id))}
      />
    </Card>
  )
}
