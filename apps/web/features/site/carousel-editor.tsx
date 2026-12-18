'use client'

import { useCan } from '@/lib/auth/use-can'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { adminCourses } from '@/lib/api/endpoints/admin'
import { publicImage } from '@/lib/api/endpoints/studio'
import { isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { Button, ButtonLink } from '@/components/ui/button'
import { Banner, Card, Tag } from '@/components/ui/display'
import { Dialog } from '@/components/ui/dialog'
import { TextField, inputClass } from '@/components/ui/form'
import { Icon } from '@/components/ui/icon'
import { QueryView } from '@/components/ui/query-view'
import {
  adminCarousel,
  CAROUSEL,
  CAROUSEL_PAGES,
  carouselProblems,
  EMPTY_CAROUSEL,
  HTTPS,
  publishCarousel,
  shownSlides,
  type CarouselAdmin,
  type CarouselContent,
  type CourseRefs,
  type Slide,
  type SlideLink,
} from './carousel'
import { HeroCarousel } from './hero-carousel'
import { ImageSlot } from './site-editor'

const KEY = ['admin', 'site-pages', 'home']
const clone = <T,>(x: T): T => structuredClone(x)
const newId = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`

/** W3-31 Home carousel: which images slide on the home page, their order, links, timing; publish + history. */
export function CarouselEditor() {
  const carousel = useQuery({
    queryKey: KEY,
    // Never published: start empty (the home page shows its built-in hero meanwhile).
    queryFn: () =>
      adminCarousel().catch((e): CarouselAdmin => {
        if (isApiError(e) && e.status === 404)
          return { version: 0, publishedAt: null, publishedBy: null, content: null, history: [] }
        throw e
      }),
  })
  // shortcut: one page of 100 is the whole catalog at launch (same as lib/api/public catalog()).
  const courses = useQuery({
    queryKey: ['admin', 'courses', 'carousel'],
    queryFn: () => adminCourses({ pageSize: 100 }),
  })
  return (
    <QueryView query={carousel}>
      {(data) => (
        <QueryView query={courses}>
          {(list) => (
            <Editor
              key={data.version}
              data={data}
              courses={Object.fromEntries(
                list.items.map((c) => [
                  c.id,
                  {
                    slug: c.slug,
                    title: c.title,
                    status: c.status,
                    thumbnailUrl: publicImage(c.thumbnailMediaId),
                  },
                ]),
              )}
            />
          )}
        </QueryView>
      )}
    </QueryView>
  )
}

function Editor({ data, courses }: { data: CarouselAdmin; courses: CourseRefs }) {
  const t = useTranslations('admin.carousel')
  // Without the publish permission the carousel is shown read-only.
  const canEdit = useCan().can('admin.carousel.publish')
  const f = useFormat()
  const qc = useQueryClient()
  const errorMessage = useErrorMessage()
  const pub = data.content ?? EMPTY_CAROUSEL
  const [d, setD] = useState<CarouselContent>(() => clone(pub))
  const [msg, setMsg] = useState<{
    tone: 'error' | 'warning' | 'success' | 'info'
    text: string
  } | null>(null)
  const [dialog, setDialog] = useState<'publish' | 'discard' | null>(null)
  const [note, setNote] = useState('')
  const [history, setHistory] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [device, setDevice] = useState<'desktop' | 'phone'>('desktop')
  const [dragging, setDragging] = useState<number | null>(null)
  const dirty = JSON.stringify(d) !== JSON.stringify(pub)
  const preview = useMemo(() => shownSlides(d, courses), [d, courses])
  const shown = d.slides.filter((s) => s.on).length

  const upd = (fn: (x: CarouselContent) => void) =>
    setD((o) => {
      const x = clone(o)
      fn(x)
      return x
    })
  const move = (a: number, b: number) =>
    upd((x) => {
      if (b < 0 || b >= x.slides.length) return
      const [it] = x.slides.splice(a, 1)
      x.slides.splice(b, 0, it)
    })

  const publish = useMutation({
    mutationFn: () =>
      publishCarousel({ content: d, note: note.trim() || undefined, baseVersion: data.version }),
    onSuccess: async (r) => {
      setDialog(null)
      toast.success(t('publishedToast', { v: r.version }))
      await qc.invalidateQueries({ queryKey: ['admin', 'site-pages'] })
    },
    onError: (e) => {
      setDialog(null)
      setMsg({
        tone: isApiError(e) && e.status === 409 ? 'warning' : 'error',
        text: isApiError(e) && e.status === 409 ? t('conflict') : errorMessage(e),
      })
    },
  })
  const askPublish = () => {
    const p = carouselProblems(d, courses)
    if (!p.length) return setDialog('publish')
    setMsg({
      tone: 'error',
      text: `${t('fixFirst')} ${p.map((x) => (x.slide === undefined ? t(`problems.${x.code}`) : t('problemOn', { n: x.slide + 1, problem: t(`problems.${x.code}`) }))).join(' · ')}`,
    })
  }

  const free = Object.entries(courses).filter(([id]) => !d.slides.some((s) => s.courseId === id))

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <nav className="flex gap-1.5 text-xs text-muted">
            <Link href="/admin/site-pages" className="hover:text-ink">
              {t('crumb')}
            </Link>
            <span aria-hidden>/</span>
            <span>{t('title')}</span>
          </nav>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[20px] sm:text-[24px]">{t('title')}</h1>
            <span key={String(dirty)} className="inline-flex animate-pop">
              {dirty ? (
                <Tag color="bg-yellow">{t('unpublished')}</Tag>
              ) : data.version ? (
                <Tag color="bg-mint">{t('publishedV', { v: data.version })}</Tag>
              ) : (
                <Tag color="bg-surface">{t('never')}</Tag>
              )}
            </span>
          </div>
          <p className="text-xs text-muted">
            {t('sub', { shown, total: d.slides.length })}
            {data.publishedAt &&
              ` · ${t('lastPublished', { at: f.dateTime(data.publishedAt), by: data.publishedBy?.fullName ?? '—' })}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            icon="history"
            disabled={!data.history.length}
            onClick={() => setHistory((h) => !h)}
          >
            {t('history')}
          </Button>
          <ButtonLink size="sm" icon="eye" href="/" target="_blank">
            {t('viewHome')}
          </ButtonLink>
          {dirty && canEdit && (
            <Button size="sm" onClick={() => setDialog('discard')}>
              {t('discard')}
            </Button>
          )}
          {canEdit && (
            <Button size="sm" variant="primary" icon="globe" disabled={!dirty} onClick={askPublish}>
              {t('publish')}
            </Button>
          )}
        </div>
      </div>

      {!canEdit && <Banner tone="info">{t('readOnly')}</Banner>}
      {msg && <Banner tone={msg.tone}>{msg.text}</Banner>}

      {history && (
        <Card className="animate-fade-in">
          <div className="flex items-center justify-between">
            <h2 className="text-base">{t('versionHistory')}</h2>
            <Button size="sm" variant="ghost" onClick={() => setHistory(false)}>
              {t('close')}
            </Button>
          </div>
          <ol className="flex flex-col">
            {data.history.map((h, i) => (
              <li
                key={h.version}
                className={`flex items-center gap-3 py-2.5 ${i ? 'border-t border-line' : ''}`}
              >
                <Tag color={i ? 'bg-surface' : 'bg-mint'}>v{h.version}</Tag>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-sm font-medium">{h.note || t('noNote')}</span>
                  <span className="text-xs text-muted">
                    {f.dateTime(h.publishedAt)} · {h.publishedBy.fullName}
                  </span>
                </div>
                {i ? (
                  canEdit && (
                    <Button
                      size="sm"
                      onClick={() => {
                        setD(clone(h.content))
                        setHistory(false)
                        setMsg({ tone: 'warning', text: t('versionLoaded', { v: h.version }) })
                        toast.success(t('versionLoadedToast', { v: h.version }))
                      }}
                    >
                      {t('loadVersion')}
                    </Button>
                  )
                ) : (
                  <span className="text-xs text-muted">{t('liveNow')}</span>
                )}
              </li>
            ))}
          </ol>
        </Card>
      )}

      <div className="grid grid-cols-1 items-start gap-[22px] xl:grid-cols-2">
        <fieldset disabled={!canEdit} className="flex min-w-0 flex-col gap-3.5">
          <Card>
            <h2 className="text-[15px]">{t('timing')}</h2>
            <div className="flex items-center gap-3">
              <label htmlFor="carousel-interval" className="text-[13px] whitespace-nowrap">
                {t('every')}
              </label>
              <input
                id="carousel-interval"
                type="range"
                min={CAROUSEL.minInterval}
                max={CAROUSEL.maxInterval}
                value={d.interval}
                onChange={(e) => {
                  const v = Number(e.target.value)
                  upd((x) => {
                    x.interval = v
                  })
                }}
                className="flex-1 accent-cta"
              />
              <b className="w-14 text-right text-[13px]">{t('seconds', { n: d.interval })}</b>
            </div>
            <p className="text-xs text-muted">{t('timingHint')}</p>
          </Card>
          <div className="flex items-center justify-between">
            <h2 className="text-sm">{t('slides', { n: d.slides.length })}</h2>
            <span className="text-xs text-muted">{t('reorderHint')}</span>
          </div>
          {d.slides.map((s, k) => (
            <SlideRow
              key={s.id}
              s={s}
              k={k}
              last={k === d.slides.length - 1}
              courses={courses}
              dragging={dragging === k}
              onDragStart={() => setDragging(k)}
              onDrop={() => {
                if (dragging !== null) move(dragging, k)
                setDragging(null)
              }}
              move={move}
              set={(fn) => upd((x) => fn(x.slides[k]))}
              remove={() => upd((x) => void x.slides.splice(k, 1))}
            />
          ))}
          <Card className="border-dashed!">
            <h3 className="text-[13px]">{t('add')}</h3>
            <div className="flex flex-wrap gap-2">
              {free.map(([id, c]) => (
                <Button
                  key={id}
                  size="sm"
                  disabled={c.status !== 'PUBLISHED'}
                  title={c.status !== 'PUBLISHED' ? t('notPublished') : undefined}
                  onClick={() =>
                    upd((x) => {
                      x.slides.push({
                        id: newId(),
                        type: 'course',
                        courseId: id,
                        on: true,
                        img: { light: '', dark: '' },
                        alt: '',
                        link: { kind: 'course', courseId: id },
                      })
                    })
                  }
                >
                  + {c.title}
                </Button>
              ))}
              <Button
                size="sm"
                icon="img"
                onClick={() =>
                  upd((x) => {
                    x.slides.push({
                      id: newId(),
                      type: 'promo',
                      on: true,
                      img: { light: '', dark: '' },
                      alt: '',
                      link: { kind: 'page', page: '/courses' },
                    })
                  })
                }
              >
                {t('addPromo')}
              </Button>
            </div>
            <p className="text-xs text-muted">{t('addHint')}</p>
          </Card>
        </fieldset>

        <div className="flex min-w-0 flex-col gap-2.5 xl:sticky xl:top-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-[12px] font-semibold">
              {t('preview')}
              <span className="size-[7px] animate-pulse rounded-full bg-[#10b981]" aria-hidden />
            </span>
            <div className="flex gap-1.5">
              {(['light', 'dark'] as const).map((x) => (
                <Chip key={x} on={theme === x} onClick={() => setTheme(x)}>
                  {t(x)}
                </Chip>
              ))}
              {(['desktop', 'phone'] as const).map((x) => (
                <Chip key={x} on={device === x} onClick={() => setDevice(x)}>
                  {t(x)}
                </Chip>
              ))}
            </div>
          </div>
          <div
            className={`${theme} flex justify-center overflow-hidden rounded-2xl border border-glass-edge bg-bg p-4 shadow-glass`}
          >
            <div className={device === 'phone' ? 'w-[300px]' : 'w-full'}>
              {preview.length ? (
                <HeroCarousel
                  key={JSON.stringify(preview) + d.interval}
                  slides={preview}
                  interval={d.interval}
                  preview
                />
              ) : (
                <p className="py-16 text-center text-sm text-muted">{t('noneShown')}</p>
              )}
            </div>
          </div>
          <p className="text-xs text-muted">{t('previewNote')}</p>
        </div>
      </div>

      <Dialog
        open={dialog === 'publish'}
        onClose={() => setDialog(null)}
        title={t('publishTitle')}
        actions={
          <>
            <Button
              variant="primary"
              icon="globe"
              pending={publish.isPending}
              onClick={() => publish.mutate()}
            >
              {t('publishNow')}
            </Button>
            <Button onClick={() => setDialog(null)}>{t('cancel')}</Button>
          </>
        }
      >
        <p className="text-sm text-body">
          {t('publishBody', { n: preview.length, s: d.interval })}
        </p>
        <TextField
          label={t('noteLabel')}
          maxLength={120}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Dialog>
      <Dialog
        open={dialog === 'discard'}
        onClose={() => setDialog(null)}
        title={t('discardTitle')}
        actions={
          <>
            <Button
              variant="danger"
              onClick={() => {
                setD(clone(pub))
                setDialog(null)
                setMsg(null)
                toast.success(t('discardedToast'))
              }}
            >
              {t('discardNow')}
            </Button>
            <Button onClick={() => setDialog(null)}>{t('keepEditing')}</Button>
          </>
        }
      >
        <p className="text-sm text-body">{t('discardBody')}</p>
      </Dialog>
    </div>
  )
}

function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-xs font-semibold ${on ? 'border-transparent bg-cta text-white' : 'border-line bg-chip text-body'}`}
    >
      {children}
    </button>
  )
}

function SlideRow({
  s,
  k,
  last,
  courses,
  dragging,
  onDragStart,
  onDrop,
  move,
  set,
  remove,
}: {
  s: Slide
  k: number
  last: boolean
  courses: CourseRefs
  dragging: boolean
  onDragStart: () => void
  onDrop: () => void
  move: (a: number, b: number) => void
  set: (fn: (s: Slide) => void) => void
  remove: () => void
}) {
  const t = useTranslations('admin.carousel')
  const course = s.courseId ? courses[s.courseId] : undefined
  const hidden = s.type === 'course' && course?.status !== 'PUBLISHED'
  const live = s.on && !hidden
  const iconBtn =
    'flex size-[30px] items-center justify-center rounded-lg border border-line bg-chip text-ink disabled:opacity-35'
  const l = s.link
  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      className={`flex animate-fade-in flex-col gap-3.5 glass p-4 transition-opacity ${live ? '' : 'opacity-60'} ${dragging ? 'border-sky!' : ''}`}
    >
      <div className="flex items-center gap-3">
        <span title={t('drag')} className="cursor-grab text-muted">
          <Icon name="grip" size={18} />
        </span>
        <b className="w-4 text-xs text-muted">{k + 1}</b>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <b className="truncate text-sm font-semibold">{course?.title ?? t('promoSlide')}</b>
            <Tag color={s.type === 'course' ? 'bg-blue' : 'bg-yellow'}>
              {t(s.type === 'course' ? 'course' : 'promo')}
            </Tag>
            {hidden && <Tag color="bg-orange">{t('hiddenUnpublished')}</Tag>}
          </div>
        </div>
        <button
          type="button"
          aria-label={t('moveUp')}
          disabled={k === 0}
          onClick={() => move(k, k - 1)}
          className={iconBtn}
        >
          <Icon name="up" size={15} />
        </button>
        <button
          type="button"
          aria-label={t('moveDown')}
          disabled={last}
          onClick={() => move(k, k + 1)}
          className={iconBtn}
        >
          <Icon name="down" size={15} />
        </button>
        <button
          type="button"
          role="switch"
          aria-checked={live}
          aria-label={t('show', { n: k + 1 })}
          disabled={hidden}
          onClick={() => {
            const on = !s.on
            set((x) => void (x.on = on))
            toast.success(t(on ? 'shownToast' : 'hiddenToast', { n: k + 1 }))
          }}
          className={`relative ml-1 h-6 w-[42px] shrink-0 rounded-full transition-colors disabled:cursor-not-allowed ${live ? 'bg-cta' : 'bg-field'}`}
        >
          <span
            className={`absolute top-[3px] size-[18px] rounded-full bg-white transition-[left] ${live ? 'left-[21px]' : 'left-[3px]'}`}
          />
        </button>
        <button
          type="button"
          aria-label={t('delete', { n: k + 1 })}
          onClick={remove}
          className="p-1 text-error"
        >
          <Icon name="trash" size={16} />
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {(['light', 'dark'] as const).map((w) => (
          <ImageSlot
            key={w}
            label={t(w === 'light' ? 'imgLight' : 'imgDark')}
            src={s.img[w]}
            original={s.img[w]}
            required={s.type === 'promo' && w === 'light'}
            empty={course ? t('usesThumbnail') : w === 'dark' ? t('optional') : t('required')}
            onChange={(url) => set((x) => void (x.img[w] = url))}
            onRemove={() => set((x) => void (x.img[w] = ''))}
          />
        ))}
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] font-semibold">{t('opens')}</span>
        <div className="flex gap-2">
          <select
            aria-label={t('linkType')}
            value={l.kind}
            onChange={(e) =>
              set((x) => {
                const kind = e.target.value as SlideLink['kind']
                x.link =
                  kind === 'course'
                    ? { kind, courseId: x.courseId ?? Object.keys(courses)[0] ?? '' }
                    : kind === 'page'
                      ? { kind, page: '/courses' }
                      : { kind, url: 'https://' }
              })
            }
            className={`${inputClass()} w-40! shrink-0`}
          >
            <option value="course">{t('linkCourse')}</option>
            <option value="page">{t('linkPage')}</option>
            <option value="url">{t('linkUrl')}</option>
          </select>
          {l.kind === 'course' ? (
            <select
              aria-label={t('linkCourse')}
              value={l.courseId}
              onChange={(e) =>
                set((x) => void (x.link = { kind: 'course', courseId: e.target.value }))
              }
              className={inputClass()}
            >
              {Object.entries(courses).map(([id, c]) => (
                <option key={id} value={id} disabled={c.status !== 'PUBLISHED'}>
                  {c.title}
                  {c.status !== 'PUBLISHED' ? ` (${t('notPublished')})` : ''}
                </option>
              ))}
            </select>
          ) : l.kind === 'page' ? (
            <select
              aria-label={t('linkPage')}
              value={l.page}
              onChange={(e) =>
                set(
                  (x) =>
                    void (x.link = {
                      kind: 'page',
                      page: e.target.value as (typeof CAROUSEL_PAGES)[number],
                    }),
                )
              }
              className={inputClass()}
            >
              {CAROUSEL_PAGES.map((p) => (
                <option key={p} value={p}>
                  {t(`pages.${p.slice(1)}` as 'pages.courses')}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="url"
              aria-label={t('linkUrl')}
              aria-invalid={!HTTPS.test(l.url)}
              value={l.url}
              placeholder="https://…"
              onChange={(e) => set((x) => void (x.link = { kind: 'url', url: e.target.value }))}
              className={inputClass(!HTTPS.test(l.url))}
            />
          )}
        </div>
      </div>
      <TextField
        label={course ? t('altOptional') : t('alt')}
        value={s.alt}
        maxLength={CAROUSEL.altMax}
        placeholder={course?.title ?? t('altPlaceholder')}
        onChange={(e) => {
          const v = e.target.value
          set((x) => void (x.alt = v))
        }}
      />
    </div>
  )
}
