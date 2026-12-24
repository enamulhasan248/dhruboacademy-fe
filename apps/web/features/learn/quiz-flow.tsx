'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  getAttempt,
  myAttempts,
  quizOverview,
  saveAnswers,
  startAttempt,
  submitAttempt,
  type Attempt,
} from '@/lib/api/endpoints/learning'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { useFormat } from '@/lib/format/use-format'
import { Button, ButtonLink } from '@/components/ui/button'
import { Banner, Card, Label, Tag } from '@/components/ui/display'
import { DataTable } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { RichText, plainText } from '@/components/kit/rich-text'

/** W1-24 → W1-25 → W1-26. Quizzes never block progress: "Skip for now" is always there. */
export function QuizFlow({ quizId, nextHref }: { quizId: string; nextHref: string | null }) {
  const [attemptId, setAttemptId] = useState<string | null>(null)
  const [done, setDone] = useState<Attempt | null>(null)
  const qc = useQueryClient()
  const back = () => {
    setAttemptId(null)
    setDone(null)
    qc.invalidateQueries({ queryKey: ['quiz', quizId] })
  }
  if (done) return <QuizResult attempt={done} quizId={quizId} nextHref={nextHref} onRetry={back} />
  if (attemptId) return <AttemptView id={attemptId} onExit={back} onSubmitted={setDone} />
  return <QuizIntro quizId={quizId} nextHref={nextHref} onStart={setAttemptId} />
}

function QuizIntro({
  quizId,
  nextHref,
  onStart,
}: {
  quizId: string
  nextHref: string | null
  onStart: (id: string) => void
}) {
  const t = useTranslations('quiz')
  const f = useFormat()
  const errorMessage = useErrorMessage()
  const overview = useQuery({
    queryKey: ['quiz', quizId, 'overview'],
    queryFn: () => quizOverview(quizId),
  })
  const attempts = useQuery({
    queryKey: ['quiz', quizId, 'attempts'],
    queryFn: () => myAttempts(quizId),
  })
  const start = useMutation({
    mutationFn: () => startAttempt(quizId),
    onSuccess: (a) => onStart(a.id),
  })
  return (
    <QueryView query={overview}>
      {(q) => {
        const usedUp = q.attemptsLeft === 0 && !q.inProgressAttemptId
        const pass = Number(q.passPercent)
        return (
          <div className="flex flex-col gap-5">
            <h1 className="text-[clamp(28px,3.4vw,46px)] leading-[1.08] text-balance">{q.title}</h1>
            <div className="flex flex-wrap gap-x-12 gap-y-5">
              {[
                [t('questions'), q.questionCount],
                [
                  t('attemptsUsed'),
                  q.maxAttempts
                    ? t('ofMax', { used: q.attemptsUsed, max: q.maxAttempts })
                    : q.attemptsUsed,
                ],
                [
                  t('best'),
                  q.bestScorePercent == null ? '—' : `${Math.round(q.bestScorePercent)}%`,
                ],
                [t('passMark'), pass ? `${pass}%` : t('noPassMark')],
              ].map(([label, value]) => (
                <div key={String(label)} className="flex flex-col gap-1">
                  <b className="text-[34px] leading-none tracking-tight">{value}</b>
                  <span className="text-[15px] text-body">{label}</span>
                </div>
              ))}
            </div>
            {!!attempts.data?.filter((a) => a.status === 'SUBMITTED').length && (
              <>
                <h2 className="text-base">{t('past')}</h2>
                <DataTable
                  rows={attempts.data.filter((a) => a.status === 'SUBMITTED')}
                  rowKey={(a) => a.id}
                  columns={[
                    { key: 'n', header: '#', cell: (a) => a.attemptNo },
                    {
                      key: 'date',
                      header: t('date'),
                      cell: (a) => f.dateTime(a.submittedAt ?? a.startedAt),
                    },
                    {
                      key: 'score',
                      header: t('score'),
                      numeric: true,
                      cell: (a) => `${Math.round(Number(a.scorePercent ?? 0))}%`,
                    },
                  ]}
                />
              </>
            )}
            {q.inProgressAttemptId && <Banner tone="info">{t('unfinished')}</Banner>}
            {usedUp && (
              <p className="text-[12px] text-muted">{t('usedUp', { max: q.maxAttempts ?? 0 })}</p>
            )}
            {start.isError && <Banner tone="error">{errorMessage(start.error)}</Banner>}
            <div className="flex flex-wrap gap-3">
              <Button
                variant="primary"
                disabled={usedUp || !q.questionCount}
                pending={start.isPending}
                onClick={() =>
                  q.inProgressAttemptId ? onStart(q.inProgressAttemptId) : start.mutate()
                }
              >
                {q.inProgressAttemptId ? t('resume') : q.attemptsUsed ? t('retry') : t('start')}
              </Button>
              {nextHref && (
                <ButtonLink variant="ghost" href={nextHref}>
                  {t('skip')}
                </ButtonLink>
              )}
            </div>
          </div>
        )
      }}
    </QueryView>
  )
}

/** W1-25: one question per screen, dots, autosave on every change, Save and exit, Submit. */
function AttemptView({
  id,
  onExit,
  onSubmitted,
}: {
  id: string
  onExit: () => void
  onSubmitted: (a: Attempt) => void
}) {
  const q = useQuery({
    queryKey: ['attempt', id],
    queryFn: () => getAttempt(id),
    staleTime: Infinity,
  })
  return (
    <QueryView query={q}>
      {(a) => <AttemptForm attempt={a} onExit={onExit} onSubmitted={onSubmitted} />}
    </QueryView>
  )
}

function AttemptForm({
  attempt,
  onExit,
  onSubmitted,
}: {
  attempt: Attempt
  onExit: () => void
  onSubmitted: (a: Attempt) => void
}) {
  const t = useTranslations('quiz')
  const errorMessage = useErrorMessage()
  const [i, setI] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(attempt.questions.map((q) => [q.id, q.selectedOptionIds])),
  )
  const dirty = useRef(new Set<string>())
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'offline'>('saved')

  // Autosave: send the changed questions; on failure keep them and retry when back online.
  const flush = useCallback(async () => {
    const ids = [...dirty.current]
    if (!ids.length) return true
    setSaveState('saving')
    try {
      await saveAnswers(
        attempt.id,
        ids.map((questionId) => ({ questionId, selectedOptionIds: answers[questionId] ?? [] })),
      )
      ids.forEach((x) => dirty.current.delete(x))
      setSaveState('saved')
      return true
    } catch {
      setSaveState('offline')
      return false
    }
  }, [answers, attempt.id])
  useEffect(() => {
    const id = setTimeout(flush, 600)
    return () => clearTimeout(id)
  }, [flush])
  useEffect(() => {
    window.addEventListener('online', flush)
    const warn = (e: BeforeUnloadEvent) => dirty.current.size && e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('online', flush)
      window.removeEventListener('beforeunload', warn)
    }
  }, [flush])

  const submit = useMutation({
    mutationFn: async () => {
      if (!(await flush())) throw new Error('offline')
      return submitAttempt(attempt.id)
    },
    onSuccess: onSubmitted,
  })

  const q = attempt.questions[i]
  const multi = q.questionType === 'MULTIPLE_CHOICE'
  const picked = answers[q.id] ?? []
  const choose = (optionId: string, on: boolean) => {
    dirty.current.add(q.id)
    setAnswers((a) => ({
      ...a,
      [q.id]: multi
        ? on
          ? [...picked, optionId]
          : picked.filter((x) => x !== optionId)
        : [optionId],
    }))
  }
  const last = i === attempt.questions.length - 1
  return (
    <div className="flex flex-col gap-5">
      {saveState === 'offline' && <Banner tone="warning">{t('offline')}</Banner>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ol className="flex flex-wrap gap-1.5" aria-label={t('progressDots')}>
          {attempt.questions.map((x, k) => (
            <li key={x.id}>
              <button
                type="button"
                aria-label={t('goTo', { n: k + 1 })}
                aria-current={k === i ? 'step' : undefined}
                onClick={() => setI(k)}
                className={`size-9 rounded-full text-sm font-semibold ${k === i ? 'bg-cta text-white' : (answers[x.id]?.length ?? 0) > 0 ? 'bg-surface text-ink' : 'bg-chip text-muted hover:bg-hover'}`}
              >
                {k + 1}
              </button>
            </li>
          ))}
        </ol>
        <span className="text-xs text-muted" aria-live="polite">
          {saveState === 'saving' ? t('saving') : saveState === 'saved' ? t('autosaved') : ''}
        </span>
      </div>
      <fieldset
        key={q.id}
        aria-labelledby={`q-${q.id}`}
        className="flex animate-fade-in flex-col gap-3"
      >
        <div id={`q-${q.id}`}>
          <span className="sr-only">
            {t('questionOf', { n: i + 1, total: attempt.questions.length })}
          </span>
          <div className="text-[clamp(22px,2.6vw,34px)] leading-[1.2] font-bold text-balance">
            <RichText doc={q.prompt} />
          </div>
          <p className="mt-2 mb-2 text-[15px] text-muted">
            {multi ? t('chooseAll') : t('chooseOne')}
          </p>
        </div>
        {q.options.map((o) => (
          <label
            key={o.id}
            className="flex cursor-pointer items-center gap-4 rounded-[16px] bg-glass px-5 py-4 text-[17px] font-medium transition-colors duration-150 hover:bg-surface has-checked:bg-cta has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
          >
            <input
              type={multi ? 'checkbox' : 'radio'}
              name={q.id}
              checked={picked.includes(o.id)}
              onChange={(e) => choose(o.id, e.target.checked)}
              className="size-[18px] shrink-0 accent-white outline-none!"
            />
            {o.label}
          </label>
        ))}
      </fieldset>
      {submit.isError && (
        <Banner tone="error">
          {submit.error.message === 'offline' ? t('offline') : errorMessage(submit.error)}
        </Banner>
      )}
      <div className="flex flex-wrap justify-between gap-2">
        <Button disabled={!i} icon="back" onClick={() => setI(i - 1)}>
          {t('previous')}
        </Button>
        <Button variant="ghost" onClick={async () => (await flush()) && onExit()}>
          {t('saveExit')}
        </Button>
        {last ? (
          <Button variant="dark" pending={submit.isPending} onClick={() => submit.mutate()}>
            {t('submit')}
          </Button>
        ) : (
          <Button variant="primary" trailing="arrow" onClick={() => setI(i + 1)}>
            {t('next')}
          </Button>
        )}
      </div>
    </div>
  )
}

/** W1-26: score, pass/fail when a pass mark is set, per-question review, Retry, Continue. */
function QuizResult({
  attempt,
  quizId,
  nextHref,
  onRetry,
}: {
  attempt: Attempt
  quizId: string
  nextHref: string | null
  onRetry: () => void
}) {
  const t = useTranslations('quiz')
  const overview = useQuery({
    queryKey: ['quiz', quizId, 'overview'],
    queryFn: () => quizOverview(quizId),
  })
  const pct = Math.round(Number(attempt.result?.scorePercent ?? 0))
  const pass = Number(overview.data?.passPercent ?? 0)
  const passed = attempt.result?.passed
  return (
    <div className="flex flex-col gap-5">
      <div
        data-theme="paper"
        className={`flex animate-fade-in flex-col gap-3 rounded-[20px] p-6 sm:p-10 ${pass && !passed ? 'bg-amber' : 'bg-leaf'}`}
      >
        <h1 className="text-[20px]">{t('resultTitle')}</h1>
        <div className="text-[clamp(84px,13vw,168px)] leading-[0.85] font-bold tracking-[-0.05em]">
          {pct}%
        </div>
        {pass > 0 && (
          <p className="mt-2 text-[20px] font-semibold">
            {passed ? t('passed') : t('notPassed', { pass })}
          </p>
        )}
      </div>
      <h2 className="mt-3 text-[26px]">{t('review')}</h2>
      {attempt.questions.map((q, k) => {
        const chosen = q.options
          .filter((o) => q.selectedOptionIds.includes(o.id))
          .map((o) => o.label)
        const correct = q.options.filter((o) => o.isCorrect).map((o) => o.label)
        return (
          <Card key={q.id}>
            <Label>{t('questionN', { n: k + 1 })}</Label>
            <h3 className="text-[19px]">{plainText(q.prompt)}</h3>
            <div className="flex flex-wrap gap-2">
              <Tag color={q.isCorrect ? 'bg-mint' : 'bg-red'}>
                {t('yourAnswer', { a: chosen.join(', ') || '—' })}
              </Tag>
              {!q.isCorrect && correct.length > 0 && (
                <Tag color="bg-mint">{t('correct', { a: correct.join(', ') })}</Tag>
              )}
            </div>
            {q.explanation && <RichText doc={q.explanation} className="text-sm text-muted" />}
          </Card>
        )
      })}
      <div className="flex flex-wrap gap-2.5">
        {overview.data?.attemptsLeft !== 0 && <Button onClick={onRetry}>{t('retry')}</Button>}
        {nextHref && (
          <ButtonLink variant="primary" trailing="arrow" href={nextHref}>
            {t('continue')}
          </ButtonLink>
        )}
      </div>
    </div>
  )
}
