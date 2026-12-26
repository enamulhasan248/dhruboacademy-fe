'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { listCourses, listTeachers } from '@/lib/api/endpoints/catalog'
import { listReviews } from '@/lib/api/endpoints/community'
import { isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { useCan } from '@/lib/auth/use-can'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { Button, ButtonLink } from '@/components/ui/button'
import { Banner, Card, Tag } from '@/components/ui/display'
import { Dialog } from '@/components/ui/dialog'
import { SelectField, Switch, TextArea, TextField, inputClass } from '@/components/ui/form'
import { Icon, type IconName } from '@/components/ui/icon'
import { QueryView } from '@/components/ui/query-view'
import { CAROUSEL_PAGES, HTTPS, pictureOf, setPicture } from './carousel'
import {
  adminHomePage,
  contrastOf,
  coursesFor,
  DEFAULT_HOME,
  discardHomeDraft,
  EXTRA,
  FOOTER_PAGES,
  HEX,
  HOME,
  homeProblems,
  ICONS,
  isRequired,
  newSection,
  publishHomePage,
  saveHomeDraft,
  withRequired,
  type BodySection,
  type FooterSection,
  type HomeButton,
  type HomeLink,
  type HomePageAdmin,
  type HomePageContent,
  type HomeSection,
  type Look,
  type SectionType,
} from './home-page'
import { PREVIEW_READY, type PreviewMessage } from './home-preview'
import { type HomeData } from './home-sections'
import { ImageSlot } from './site-editor'

const KEY = ['admin', 'site-pages', 'homepage']
const clone = <T,>(x: T): T => structuredClone(x)
const newId = (t: string) =>
  `${t}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const TYPE_ICON: Record<SectionType, IconName> = {
  popular: 'book',
  mentors: 'users',
  reviews: 'star',
  footer: 'layers',
  features: 'grid',
  text: 'file',
  imageText: 'img',
  courses: 'bookmark',
  stats: 'chart',
  cta: 'bolt',
  faq: 'quiz',
  cards: 'layers',
}
type Patch<S> = (p: Partial<S>) => void
interface Pool {
  catalog: HomeData['catalog']
  teachers: HomeData['teachers']
  reviews: HomeData['autoReviews']
}

/** W3-36 Home page builder: sections below the carousel and the footer, the headline, the closing block; drafts, publish, history. */
export function HomeEditor() {
  const page = useQuery({
    queryKey: KEY,
    // Never saved: start from the built-in layout (what visitors see meanwhile).
    queryFn: () =>
      adminHomePage().catch((e): HomePageAdmin => {
        if (isApiError(e) && e.status === 404)
          return {
            version: 0,
            publishedAt: null,
            publishedBy: null,
            content: null,
            draft: null,
            draftSavedAt: null,
            history: [],
          }
        throw e
      }),
  })
  // Public lists: what visitors can see is what can be featured. shortcut: one page of 100 each is the whole set at launch.
  const pool = useQuery({
    queryKey: ['admin', 'home-builder', 'pool'],
    queryFn: async (): Promise<Pool> => {
      const [c, t, r] = await Promise.all([
        listCourses({ pageSize: 100 }),
        listTeachers({ pageSize: 100 }),
        listReviews({ pageSize: 100 }),
      ])
      return { catalog: c.items, teachers: t.items, reviews: r.items }
    },
  })
  return (
    <QueryView query={page}>
      {(data) => (
        <QueryView query={pool}>
          {(p) => <Editor key={data.version} data={data} pool={p} />}
        </QueryView>
      )}
    </QueryView>
  )
}

function Editor({ data, pool }: { data: HomePageAdmin; pool: Pool }) {
  const t = useTranslations('admin.homePage')
  const { can } = useCan()
  const canUpdate = can('admin.homePage.update')
  const canPublish = can('admin.homePage.publish')
  const f = useFormat()
  const qc = useQueryClient()
  const errorMessage = useErrorMessage()
  const live = data.content ? withRequired(data.content) : DEFAULT_HOME
  const start = data.draft ? withRequired(data.draft) : live
  const [saved, setSaved] = useState<HomePageContent>(() => clone(start))
  const [hasDraft, setHasDraft] = useState(!!data.draft)
  const [d, setD] = useState<HomePageContent>(() => clone(start))
  const [sel, setSel] = useState<string | null>('popular')
  const [adding, setAdding] = useState(false)
  const [history, setHistory] = useState(false)
  const [dialog, setDialog] = useState<'publish' | 'discard' | { del: string } | null>(null)
  const [note, setNote] = useState('')
  const [msg, setMsg] = useState<{
    tone: 'error' | 'warning' | 'success' | 'info'
    text: string
  } | null>(null)
  const [dragging, setDragging] = useState<number | null>(null)
  const dirty = JSON.stringify(d) !== JSON.stringify(saved)
  const changed = JSON.stringify(d) !== JSON.stringify(live)
  const last = d.sections.length - 1
  const shown = d.sections.filter((s) => s.type !== 'footer' && s.on).length
  const nameOf = (s: HomeSection) => (s.type !== 'footer' && s.title) || t(`types.${s.type}`)

  const upd = (fn: (x: HomePageContent) => void) =>
    setD((o) => {
      const x = clone(o)
      fn(x)
      return x
    })
  // The footer stays last: other sections move between 0 and last - 1.
  const move = (a: number, b: number) =>
    upd((x) => {
      if (b < 0 || b >= x.sections.length - 1 || x.sections[a].type === 'footer') return
      const [it] = x.sections.splice(a, 1)
      x.sections.splice(b, 0, it)
    })
  const patchAt = (id: string) => (p: Partial<HomeSection>) =>
    upd(
      (x) =>
        void Object.assign(
          x.sections.find((s) => s.id === id)!,
          clone(p),
        ),
    )
  const addSection = (type: (typeof EXTRA)[number]) => {
    const id = newId(type)
    upd((x) => {
      // Below the headline, the section chosen, or else at the end (the footer stays last).
      const at =
        sel && sel !== 'close'
          ? x.sections.findIndex((s) => s.id === sel) + 1
          : x.sections.length - 1
      x.sections.splice(Math.min(Math.max(at, 0), x.sections.length - 1), 0, newSection(type, id))
    })
    setSel(id)
    setAdding(false)
  }
  const duplicate = (s: BodySection) => {
    const id = newId(s.type)
    upd(
      (x) =>
        void x.sections.splice(x.sections.findIndex((q) => q.id === s.id) + 1, 0, {
          ...clone(s),
          id,
          title: s.title ? `${s.title}${t('copySuffix')}` : '',
        }),
    )
    setSel(id)
  }

  const problems = homeProblems(d, pool.catalog)
  const warnings = d.sections.flatMap((s) => {
    if (s.type === 'footer' || !s.on || s.style.bg !== 'color') return []
    const r = contrastOf(s.style)
    return r >= 3 && r < 4.5 ? [t('lowContrast', { name: nameOf(s), r: r.toFixed(1) })] : []
  })
  const problemText = () =>
    `${t('fixFirst')} ${problems.map((p) => (p.section === undefined ? t(`problems.${p.code}` as 'problems.title') : t('problemOn', { name: nameOf(d.sections[p.section]), problem: t(`problems.${p.code}` as 'problems.title') }))).join(' · ')}`

  const fail = (e: unknown) => {
    setDialog(null)
    const stale = isApiError(e) && e.status === 409
    setMsg({ tone: stale ? 'warning' : 'error', text: stale ? t('conflict') : errorMessage(e) })
  }
  const save = useMutation({
    mutationFn: () => saveHomeDraft(d),
    onSuccess: () => {
      setSaved(clone(d))
      setHasDraft(true)
      setMsg(null)
      toast.success(t('draftSavedToast'))
    },
    onError: fail,
  })
  const discard = useMutation({
    mutationFn: async () => {
      if (hasDraft) await discardHomeDraft()
    },
    onSuccess: () => {
      setD(clone(live))
      setSaved(clone(live))
      setHasDraft(false)
      setDialog(null)
      setMsg(null)
      toast.success(t('discardedToast'))
    },
    onError: fail,
  })
  const publish = useMutation({
    mutationFn: () =>
      publishHomePage({ content: d, note: note.trim() || undefined, baseVersion: data.version }),
    onSuccess: async (r) => {
      setDialog(null)
      toast.success(t('publishedToast', { v: r.version }))
      await qc.invalidateQueries({ queryKey: ['admin', 'site-pages'] })
    },
    onError: fail,
  })
  const askPublish = () =>
    problems.length ? setMsg({ tone: 'error', text: problemText() }) : setDialog('publish')
  const delS =
    dialog && typeof dialog === 'object' ? d.sections.find((s) => s.id === dialog.del) : undefined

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
            <h1 className="text-xl sm:text-2xl">{t('title')}</h1>
            <span key={`${changed}${dirty}`} className="inline-flex animate-pop">
              {dirty ? (
                <Tag color="bg-yellow">{t('unsaved')}</Tag>
              ) : changed ? (
                <Tag color="bg-blue">{t('draft')}</Tag>
              ) : data.version ? (
                <Tag color="bg-mint">{t('publishedV', { v: data.version })}</Tag>
              ) : (
                <Tag color="bg-surface">{t('never')}</Tag>
              )}
            </span>
          </div>
          <p className="text-xs text-muted">
            {t('sub', { n: shown })}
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
          {canUpdate && (changed || hasDraft) && (
            <Button size="sm" onClick={() => setDialog('discard')}>
              {t('discard')}
            </Button>
          )}
          {canUpdate && (
            <Button
              size="sm"
              icon="file"
              disabled={!dirty}
              pending={save.isPending}
              onClick={() => save.mutate()}
            >
              {t('saveDraft')}
            </Button>
          )}
          {canPublish && (
            <Button
              size="sm"
              variant="primary"
              icon="globe"
              disabled={!changed}
              onClick={askPublish}
            >
              {t('publish')}
            </Button>
          )}
        </div>
      </div>

      {!canUpdate && <Banner tone="info">{t('readOnly')}</Banner>}
      {canUpdate && !canPublish && <Banner tone="info">{t('noPublish')}</Banner>}
      {msg && <Banner tone={msg.tone}>{msg.text}</Banner>}
      {!msg && warnings.length > 0 && (
        <Banner tone="warning">{`${t('warn')} ${warnings.join(' · ')}`}</Banner>
      )}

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
                  canUpdate && (
                    <Button
                      size="sm"
                      onClick={() => {
                        setD(withRequired(clone(h.content)))
                        setHistory(false)
                        setMsg({ tone: 'warning', text: t('versionLoaded', { v: h.version }) })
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

      <div className="grid grid-cols-1 items-start gap-[22px] xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <fieldset disabled={!canUpdate} className="flex min-w-0 flex-col gap-3">
          <PageLook d={d} upd={upd} />
          <TextRow
            name={t('heroRow')}
            sub={t('heroRowSub')}
            open={sel === 'hero'}
            onToggle={() => setSel(sel === 'hero' ? null : 'hero')}
          >
            {(['line1', 'line2', 'body'] as const).map((k) => (
              <TextField
                key={k}
                label={t(`hero.${k}`)}
                value={d.hero[k]}
                maxLength={k === 'body' ? 160 : 60}
                onChange={(e) => {
                  const v = e.target.value
                  upd((x) => void (x.hero[k] = v))
                }}
              />
            ))}
            <ButtonLink size="sm" href="/admin/site-pages/home" className="self-start">
              {t('editCarousel')}
            </ButtonLink>
          </TextRow>
          {d.sections.map((s, k) => (
            <div key={s.id} className="contents">
              {s.type === 'footer' && (
                <TextRow
                  name={t('closeRow')}
                  sub={t('closeRowSub')}
                  open={sel === 'close'}
                  onToggle={() => setSel(sel === 'close' ? null : 'close')}
                >
                  <TextField
                    label={t('heading')}
                    value={d.close.title}
                    maxLength={80}
                    onChange={(e) => {
                      const v = e.target.value
                      upd((x) => void (x.close.title = v))
                    }}
                  />
                  <TextArea
                    label={t('text')}
                    value={d.close.body}
                    maxLength={240}
                    rows={3}
                    onChange={(e) => {
                      const v = e.target.value
                      upd((x) => void (x.close.body = v))
                    }}
                  />
                </TextRow>
              )}
              {s.type === 'footer' &&
                (adding ? (
                  <AddPicker
                    hint={
                      sel && sel !== 'footer' && sel !== 'close' ? t('addHint') : t('addHintEnd')
                    }
                    onPick={addSection}
                    onClose={() => setAdding(false)}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setAdding(true)}
                    className="flex items-center justify-center gap-2 rounded-rule border-[1.5px] border-dashed border-field p-3 text-sm font-semibold text-accent"
                  >
                    <Icon name="plus" size={16} />
                    {t('add')}
                  </button>
                ))}
              <SectionRow
                s={s}
                k={k}
                last={last}
                open={sel === s.id}
                name={nameOf(s)}
                pool={pool}
                dragging={dragging === k}
                onToggle={() => setSel(sel === s.id ? null : s.id)}
                onDragStart={() => setDragging(k)}
                onDrop={() => {
                  if (dragging !== null) move(dragging, k)
                  setDragging(null)
                }}
                move={move}
                patch={patchAt(s.id)}
                duplicate={() => s.type !== 'footer' && duplicate(s)}
                remove={() => setDialog({ del: s.id })}
              />
            </div>
          ))}
          <p className="text-xs text-muted">{t('requiredNote')}</p>
        </fieldset>
        <Preview d={d} pool={pool} sel={sel} />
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
        <p className="text-sm text-body">{t('publishBody', { n: shown })}</p>
        {warnings.length > 0 && <Banner tone="warning">{warnings.join(' · ')}</Banner>}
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
            <Button variant="danger" pending={discard.isPending} onClick={() => discard.mutate()}>
              {t('discardNow')}
            </Button>
            <Button onClick={() => setDialog(null)}>{t('keepEditing')}</Button>
          </>
        }
      >
        <p className="text-sm text-body">{t('discardBody')}</p>
      </Dialog>
      <Dialog
        open={!!delS}
        onClose={() => setDialog(null)}
        title={t('deleteTitle', { name: delS ? nameOf(delS) : '' })}
        actions={
          <>
            <Button
              variant="danger"
              onClick={() => {
                upd((x) => void (x.sections = x.sections.filter((s) => s.id !== delS?.id)))
                if (sel === delS?.id) setSel(null)
                setDialog(null)
              }}
            >
              {t('deleteNow')}
            </Button>
            <Button onClick={() => setDialog(null)}>{t('cancel')}</Button>
          </>
        }
      >
        <p className="text-sm text-body">{t('deleteBody')}</p>
      </Dialog>
    </div>
  )
}

// ---- preview ----
const DESKTOP = 1280
const HEIGHT = 640

/**
 * The page as visitors see it: an iframe (/home-preview) at the real phone or desktop width, so
 * every screen-size rule applies as on that device, scaled down to fit. The draft is sent to it as a message.
 */
function Preview({ d, pool, sel }: { d: HomePageContent; pool: Pool; sel: string | null }) {
  const t = useTranslations('admin.homePage')
  const locale = useLocale()
  const [device, setDevice] = useState<'desktop' | 'phone'>('desktop')
  const box = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const [ready, setReady] = useState(false)
  const [w, setW] = useState(640)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    const on = (e: MessageEvent) => {
      if (
        e.origin === location.origin &&
        e.source === frame.current?.contentWindow &&
        e.data?.type === PREVIEW_READY
      )
        setReady(true)
    }
    addEventListener('message', on)
    return () => {
      ro.disconnect()
      removeEventListener('message', on)
    }
  }, [])
  const data = useMemo<HomeData>(
    () => ({
      catalog: pool.catalog,
      teachers: pool.teachers,
      reviews: Object.fromEntries(pool.reviews.map((r) => [r.id, r])),
      autoReviews: pool.reviews.filter((r) => r.rating >= 4 && r.body?.trim()).slice(0, 12),
    }),
    [pool],
  )
  useEffect(() => {
    if (!ready) return
    const msg: PreviewMessage = { type: 'home-preview', content: d, data, sel }
    frame.current?.contentWindow?.postMessage(msg, location.origin)
  }, [ready, d, data, sel])
  const width = device === 'phone' ? 390 : DESKTOP
  const scale = Math.min(1, (w - 2) / width)
  const chip = (key: string, on: boolean, onClick: () => void, label: ReactNode) => (
    <button
      key={key}
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${on ? 'border-transparent bg-cta text-white' : 'border-line bg-chip text-body'}`}
    >
      {label}
    </button>
  )
  return (
    <div className="flex min-w-0 flex-col gap-2.5 xl:sticky xl:top-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-semibold">
          {t('preview')}
          <span className="size-[7px] animate-pulse rounded-full bg-ok" aria-hidden />
        </span>
        <div className="flex gap-1.5">
          {(['desktop', 'phone'] as const).map((x) =>
            chip(x, device === x, () => setDevice(x), t(x)),
          )}
        </div>
      </div>
      <div
        ref={box}
        className="flex justify-center overflow-hidden rounded-2xl border border-glass-edge bg-bg"
        style={{ height: HEIGHT }}
      >
        <div style={{ width: width * scale, height: HEIGHT }} className="shrink-0">
          <iframe
            ref={frame}
            src={`/${locale}/home-preview`}
            title={t('preview')}
            tabIndex={-1}
            style={{
              width,
              height: HEIGHT / scale,
              transform: `scale(${scale})`,
              transformOrigin: '0 0',
            }}
            className="block border-0"
          />
        </div>
      </div>
      <p className="text-xs text-muted">{t('previewHint')}</p>
    </div>
  )
}

// ---- page look ----
function PageLook({
  d,
  upd,
}: {
  d: HomePageContent
  upd: (fn: (x: HomePageContent) => void) => void
}) {
  const t = useTranslations('admin.homePage')
  return (
    <Card>
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-base">{t('pageLook')}</h2>
        <span className="text-xs text-muted">{t('pageLookHint')}</span>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SelectField
          label={t('pageBg')}
          value={d.page.bg}
          options={[
            ['brand', t('brand')],
            ['solid', t('solid')],
          ]}
          onChange={(e) => upd((x) => void (x.page.bg = e.target.value as 'brand'))}
        />
        <SelectField
          label={t('gap')}
          value={d.page.gap}
          options={[
            ['s', t('s')],
            ['m', t('m')],
            ['l', t('l')],
          ]}
          onChange={(e) => upd((x) => void (x.page.gap = e.target.value as 's'))}
        />
      </div>
      {d.page.bg === 'solid' && (
        <ColorField
          label={t('color')}
          value={d.page.dark}
          onChange={(v) => upd((x) => void (x.page.dark = v))}
        />
      )}
    </Card>
  )
}

function ColorField({
  label,
  value,
  onChange,
  extra,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  extra?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">{label}</span>
      <div className="flex gap-2">
        <input
          type="color"
          aria-label={label}
          value={HEX.test(value) ? value : '#000000'}
          onChange={(e) => onChange(e.target.value)}
          className="h-[38px] w-10 shrink-0 cursor-pointer rounded-lg border border-line bg-transparent p-0"
        />
        <input
          aria-label={label}
          value={value}
          maxLength={7}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!HEX.test(value)}
          className={`${inputClass(!HEX.test(value))} font-mono text-xs`}
        />
      </div>
      {extra}
    </div>
  )
}

// ---- add a section ----
function AddPicker({
  hint,
  onPick,
  onClose,
}: {
  hint: string
  onPick: (t: (typeof EXTRA)[number]) => void
  onClose: () => void
}) {
  const t = useTranslations('admin.homePage')
  return (
    <Card className="animate-fade-in border-dashed!">
      <div className="flex items-center justify-between">
        <h3 className="text-base">{t('add')}</h3>
        <Button size="sm" variant="ghost" onClick={onClose}>
          {t('close')}
        </Button>
      </div>
      <p className="text-xs text-muted">{hint}</p>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {EXTRA.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => onPick(k)}
            className="flex items-start gap-2.5 glass p-3 text-left lift"
          >
            <TypeIcon type={k} />
            <span className="flex flex-col gap-0.5">
              <b className="text-sm">{t(`types.${k}`)}</b>
              <span className="text-xs leading-snug text-muted">{t(`typesSub.${k}`)}</span>
            </span>
          </button>
        ))}
      </div>
    </Card>
  )
}

function TypeIcon({ type }: { type: SectionType }) {
  return (
    <span className="flex size-[30px] shrink-0 items-center justify-center rounded-lg border border-glass-edge bg-surface text-accent">
      <Icon name={TYPE_ICON[type]} size={16} />
    </span>
  )
}

// ---- one section ----
const iconBtn =
  'flex size-[28px] shrink-0 items-center justify-center rounded-lg border border-line bg-chip text-ink disabled:opacity-35'

/** The headline or the closing block: always in its place, only its words are edited. */
function TextRow({
  name,
  sub,
  open,
  onToggle,
  children,
}: {
  name: string
  sub: string
  open: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <div className={`flex flex-col overflow-hidden glass p-0! ${open ? 'ring-3 ring-ring' : ''}`}>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex items-center gap-2.5 px-3 py-2.5 text-left"
      >
        <Icon name="lock" size={16} className="text-muted" />
        <span className="flex min-w-0 flex-1 flex-col">
          <b className="text-sm font-semibold">{name}</b>
          <span className="text-xs text-muted">{sub}</span>
        </span>
        <Icon
          name="chev"
          size={15}
          className={`text-muted transition-transform ${open ? 'rotate-90' : ''}`}
        />
      </button>
      {open && (
        <div className="flex animate-fade-in flex-col gap-3.5 border-t border-line px-3.5 pt-3.5 pb-4">
          {children}
        </div>
      )}
    </div>
  )
}

function SectionRow({
  s,
  k,
  last,
  open,
  name,
  pool,
  dragging,
  onToggle,
  onDragStart,
  onDrop,
  move,
  patch,
  duplicate,
  remove,
}: {
  s: HomeSection
  k: number
  last: number
  open: boolean
  name: string
  pool: Pool
  dragging: boolean
  onToggle: () => void
  onDragStart: () => void
  onDrop: () => void
  move: (a: number, b: number) => void
  patch: Patch<HomeSection>
  duplicate: () => void
  remove: () => void
}) {
  const t = useTranslations('admin.homePage')
  const footer = s.type === 'footer'
  const req = isRequired(s)
  const hidden = !s.on
  return (
    <div
      draggable={!footer}
      onDragStart={onDragStart}
      onDragOver={(e) => !footer && e.preventDefault()}
      onDrop={onDrop}
      className={`flex flex-col overflow-hidden glass p-0! transition-shadow ${open ? 'ring-3 ring-ring' : ''} ${dragging ? 'border-sky!' : ''}`}
    >
      <div className={`flex items-center gap-2.5 px-3 py-2.5 ${hidden ? 'opacity-55' : ''}`}>
        <span
          title={footer ? t('alwaysLast') : t('drag')}
          className={`text-muted ${footer ? '' : 'cursor-grab'}`}
        >
          <Icon name={footer ? 'lock' : 'grip'} size={16} />
        </span>
        <TypeIcon type={s.type} />
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="flex min-w-0 flex-1 flex-col text-left"
        >
          <span className="flex flex-wrap items-center gap-1.5">
            <b className="truncate text-sm font-semibold">{name}</b>
            {req && <Tag color="bg-blue">{t('required')}</Tag>}
            {hidden && <Tag color="bg-surface">{t('hidden')}</Tag>}
          </span>
          <span className="text-xs text-muted">
            {t(`types.${s.type}`)}
            {footer && ` · ${t('alwaysLast')}`}
          </span>
        </button>
        {!footer && (
          <>
            <button
              type="button"
              aria-label={t('moveUp', { name })}
              disabled={k === 0}
              onClick={() => move(k, k - 1)}
              className={iconBtn}
            >
              <Icon name="up" size={14} />
            </button>
            <button
              type="button"
              aria-label={t('moveDown', { name })}
              disabled={k >= last - 1}
              onClick={() => move(k, k + 1)}
              className={iconBtn}
            >
              <Icon name="down" size={14} />
            </button>
          </>
        )}
        {!req && (
          <>
            <button
              type="button"
              role="switch"
              aria-checked={!hidden}
              aria-label={t('show', { name })}
              onClick={() => patch({ on: hidden })}
              className={`relative h-[23px] w-10 shrink-0 rounded-full transition-colors ${!hidden ? 'bg-cta' : 'bg-field'}`}
            >
              <span
                className={`absolute top-[3px] size-[17px] rounded-full bg-white transition-[left] ${!hidden ? 'left-5' : 'left-[3px]'}`}
              />
            </button>
            <button
              type="button"
              aria-label={t('duplicate', { name })}
              onClick={duplicate}
              className={iconBtn}
            >
              <Icon name="file" size={14} />
            </button>
            <button
              type="button"
              aria-label={t('delete', { name })}
              onClick={remove}
              className={`${iconBtn} text-error`}
            >
              <Icon name="trash" size={14} />
            </button>
          </>
        )}
        <Icon
          name="chev"
          size={15}
          className={`text-muted transition-transform ${open ? 'rotate-90' : ''}`}
        />
      </div>
      {open && (
        <div className="flex animate-fade-in flex-col gap-3.5 border-t border-line px-3.5 pt-3.5 pb-4">
          {footer ? (
            <FooterEd s={s} patch={patch as Patch<FooterSection>} />
          ) : (
            <>
              {s.type !== 'cta' && <HeadEd s={s} patch={patch} />}
              <ContentEd s={s} patch={patch} pool={pool} />
              <LookEd y={s.style} set={(p) => patch({ style: { ...s.style, ...p } })} />
            </>
          )}
        </div>
      )}
    </div>
  )
}

function HeadEd({ s, patch }: { s: BodySection; patch: Patch<HomeSection> }) {
  const t = useTranslations('admin.homePage')
  return (
    <div className="flex flex-col gap-2.5">
      <TextField
        label={t('kicker')}
        value={s.kicker}
        maxLength={40}
        onChange={(e) => patch({ kicker: e.target.value })}
      />
      <Switch
        label={t('kShow')}
        checked={s.kShow !== 'none'}
        onChange={(on) => patch({ kShow: on ? 'both' : 'none' })}
      />
      <TextField
        label={t('heading')}
        value={s.title}
        maxLength={80}
        onChange={(e) => patch({ title: e.target.value })}
      />
      <TextField
        label={t('subLine')}
        value={s.sub}
        maxLength={160}
        onChange={(e) => patch({ sub: e.target.value })}
      />
    </div>
  )
}

function LookEd({ y, set }: { y: Look; set: (p: Partial<Look>) => void }) {
  const t = useTranslations('admin.homePage')
  const r = contrastOf(y)
  return (
    <div className="flex flex-col gap-3 rounded-rule border border-line bg-surface/40 p-3.5">
      <b className="text-sm">{t('look')}</b>
      <SelectField
        label={t('bg')}
        value={y.bg}
        options={[
          ['page', t('bgPage')],
          ['glass', t('bgGlass')],
          ['tint', t('bgTint')],
          ['color', t('bgColor')],
        ]}
        onChange={(e) => set({ bg: e.target.value as Look['bg'] })}
      />
      {y.bg === 'color' && (
        <div className="grid animate-fade-in grid-cols-1 gap-3 sm:grid-cols-2">
          <ColorField
            label={t('color')}
            value={y.dark}
            onChange={(dark) => set({ dark })}
            extra={
              <span className="flex items-center gap-1.5 text-xs text-muted">
                {t('contrast')}
                <Tag color={r >= 4.5 ? 'bg-mint' : r >= 3 ? 'bg-yellow' : 'bg-red'}>
                  {r >= 4.5 ? '✓' : r >= 3 ? '!' : '✕'} {r.toFixed(1)}:1
                </Tag>
              </span>
            }
          />
          <SelectField
            label={t('tone')}
            value={y.tone}
            options={[
              ['auto', t('toneAuto')],
              ['dark', t('toneDark')],
              ['light', t('toneLight')],
            ]}
            onChange={(e) => set({ tone: e.target.value as Look['tone'] })}
          />
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SelectField
          label={t('pad')}
          value={y.pad}
          options={[
            ['s', t('s')],
            ['m', t('m')],
            ['l', t('l')],
          ]}
          onChange={(e) => set({ pad: e.target.value as Look['pad'] })}
        />
        <SelectField
          label={t('width')}
          value={y.width}
          options={[
            ['narrow', t('widthNarrow')],
            ['normal', t('widthNormal')],
            ['wide', t('widthWide')],
          ]}
          onChange={(e) => set({ width: e.target.value as Look['width'] })}
        />
        <SelectField
          label={t('align')}
          value={y.align}
          options={[
            ['center', t('alignCenter')],
            ['left', t('alignLeft')],
          ]}
          onChange={(e) => set({ align: e.target.value as Look['align'] })}
        />
      </div>
      <p className="text-xs text-muted">{t('lookHint')}</p>
    </div>
  )
}

/** Checked items show, in this order; unchecked ones can be added up to `max`. */
function PickList({
  label,
  all,
  ids,
  max,
  onChange,
}: {
  label: string
  all: [id: string, label: ReactNode][]
  ids: string[]
  max: number
  onChange: (ids: string[]) => void
}) {
  const t = useTranslations('admin.homePage')
  const on = ids.flatMap((id) => all.filter(([x]) => x === id))
  const off = all.filter(([id]) => !ids.includes(id))
  const row = 'flex items-center gap-2 rounded-lg border border-line px-2.5 py-1.5'
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1 text-sm font-semibold">{label}</legend>
      {on.map(([id, l], k) => (
        <div key={id} className={`${row} bg-chip`}>
          <input
            type="checkbox"
            checked
            onChange={() => onChange(ids.filter((x) => x !== id))}
            className="size-4 accent-cta"
            aria-label={t('showItem', { n: k + 1 })}
          />
          <span className="min-w-0 flex-1 text-sm">{l}</span>
          <button
            type="button"
            aria-label={t('moveUpN', { n: k + 1 })}
            disabled={k === 0}
            onClick={() => onChange(swap(ids, k, k - 1))}
            className={iconBtn}
          >
            <Icon name="up" size={13} />
          </button>
          <button
            type="button"
            aria-label={t('moveDownN', { n: k + 1 })}
            disabled={k === on.length - 1}
            onClick={() => onChange(swap(ids, k, k + 1))}
            className={iconBtn}
          >
            <Icon name="down" size={13} />
          </button>
        </div>
      ))}
      {off.map(([id, l]) => (
        <label key={id} className={`${row} cursor-pointer border-dashed opacity-85`}>
          <input
            type="checkbox"
            checked={false}
            disabled={on.length >= max}
            onChange={() => onChange([...on.map(([x]) => x), id])}
            className="size-4 accent-cta"
          />
          <span className="min-w-0 flex-1 text-sm">{l}</span>
        </label>
      ))}
      <p className="text-xs text-muted">{t('picked', { n: on.length, max })}</p>
    </fieldset>
  )
}
const swap = <T,>(a: T[], i: number, j: number) => {
  const n = [...a]
  ;[n[i], n[j]] = [n[j], n[i]]
  return n
}

/** Editable list of items with move up / down / remove and an add button. */
function ItemList<T>({
  items,
  max,
  onChange,
  make,
  addLabel,
  render,
}: {
  items: T[]
  max: number
  onChange: (v: T[]) => void
  make: () => T
  addLabel: string
  render: (x: T, set: (p: Partial<T>) => void, i: number) => ReactNode
}) {
  const t = useTranslations('admin.homePage')
  return (
    <div className="flex flex-col gap-2">
      {items.map((x, i) => (
        <div key={i} className="flex items-start gap-2 rounded-xl border border-line bg-chip p-2.5">
          <b className="w-3.5 pt-2 text-xs text-muted">{i + 1}</b>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            {render(x, (p) => onChange(items.map((y, k) => (k === i ? { ...y, ...p } : y))), i)}
          </div>
          <div className="flex flex-col gap-1">
            <button
              type="button"
              aria-label={t('moveUpN', { n: i + 1 })}
              disabled={i === 0}
              onClick={() => onChange(swap(items, i, i - 1))}
              className={iconBtn}
            >
              <Icon name="up" size={13} />
            </button>
            <button
              type="button"
              aria-label={t('moveDownN', { n: i + 1 })}
              disabled={i === items.length - 1}
              onClick={() => onChange(swap(items, i, i + 1))}
              className={iconBtn}
            >
              <Icon name="down" size={13} />
            </button>
            <button
              type="button"
              aria-label={t('removeItem', { n: i + 1 })}
              onClick={() => onChange(items.filter((_, k) => k !== i))}
              className={`${iconBtn} text-error`}
            >
              <Icon name="trash" size={13} />
            </button>
          </div>
        </div>
      ))}
      {items.length < max && (
        <Button
          size="sm"
          icon="plus"
          className="self-start"
          onClick={() => onChange([...items, make()])}
        >
          {addLabel}
        </Button>
      )}
      <p className="text-xs text-muted">{t('itemsCount', { n: items.length, max })}</p>
    </div>
  )
}

function LinkEd({
  label,
  l,
  pool,
  onChange,
}: {
  label: string
  l: HomeLink
  pool: Pool
  onChange: (l: HomeLink) => void
}) {
  const t = useTranslations('admin.homePage')
  const p = useTranslations('admin.carousel')
  const pub = pool.catalog.filter((c) => c.status === 'PUBLISHED')
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">{label}</span>
      <div className="flex gap-2">
        <select
          aria-label={t('linkType')}
          value={l.kind}
          onChange={(e) => {
            const kind = e.target.value
            onChange(
              kind === 'course'
                ? { kind, courseId: pub[0]?.id ?? '' }
                : kind === 'page'
                  ? { kind, page: '/courses' }
                  : { kind: 'url', url: 'https://' },
            )
          }}
          className={`${inputClass()} w-36! shrink-0`}
        >
          <option value="page">{t('linkPage')}</option>
          <option value="course">{t('linkCourse')}</option>
          <option value="url">{t('linkUrl')}</option>
        </select>
        {l.kind === 'course' ? (
          <select
            aria-label={t('linkCourse')}
            value={l.courseId}
            onChange={(e) => onChange({ kind: 'course', courseId: e.target.value })}
            className={inputClass(!pub.some((c) => c.id === l.courseId))}
          >
            {!pub.some((c) => c.id === l.courseId) && (
              <option value={l.courseId}>{t('notPublished')}</option>
            )}
            {pub.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        ) : l.kind === 'page' ? (
          <select
            aria-label={t('linkPage')}
            value={l.page}
            onChange={(e) =>
              onChange({ kind: 'page', page: e.target.value as (typeof CAROUSEL_PAGES)[number] })
            }
            className={inputClass()}
          >
            {CAROUSEL_PAGES.map((x) => (
              <option key={x} value={x}>
                {p(`pages.${x.slice(1)}` as 'pages.courses')}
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
            onChange={(e) => onChange({ kind: 'url', url: e.target.value })}
            className={inputClass(!HTTPS.test(l.url))}
          />
        )}
      </div>
    </div>
  )
}

function ButtonEd({
  b,
  pool,
  required,
  onChange,
}: {
  b: HomeButton
  pool: Pool
  required?: boolean
  onChange: (b: HomeButton) => void
}) {
  const t = useTranslations('admin.homePage')
  return (
    <>
      <TextField
        label={t(required ? 'btnLabelReq' : 'btnLabel')}
        value={b.label}
        maxLength={30}
        onChange={(e) => onChange({ ...b, label: e.target.value })}
      />
      {(required || b.label) && (
        <LinkEd
          label={t('opens')}
          l={b.link}
          pool={pool}
          onChange={(link) => onChange({ ...b, link })}
        />
      )}
    </>
  )
}

function ContentEd({ s, patch, pool }: { s: BodySection; patch: Patch<HomeSection>; pool: Pool }) {
  const t = useTranslations('admin.homePage')
  const pub = pool.catalog.filter((c) => c.status === 'PUBLISHED')
  const tags = [...new Set(pub.flatMap((c) => c.hashtags))].sort()
  const courseOpts = pub.map((c): [string, ReactNode] => [c.id, c.title])
  const tagField = (tag: string) => (
    <SelectField
      label={t('tag')}
      value={tag}
      hint={tags.length ? undefined : t('noTags')}
      options={[
        ['', '—'],
        ...tags.map((x): [string, string] => [
          x,
          `#${x} (${pub.filter((c) => c.hashtags.includes(x)).length})`,
        ]),
      ]}
      onChange={(e) => patch({ tag: e.target.value })}
    />
  )
  switch (s.type) {
    case 'popular':
    case 'courses': {
      const n = coursesFor(s, pool.catalog).length
      return (
        <div className="flex flex-col gap-3">
          <SelectField
            label={t('which')}
            value={s.mode}
            options={[
              ...(s.type === 'popular' ? [['auto', t('auto')] as [string, string]] : []),
              ['manual', t('manual')],
              ['tag', t('byTag')],
            ]}
            onChange={(e) => patch({ mode: e.target.value as 'manual' })}
          />
          {s.mode === 'manual' && (
            <PickList
              label={t('manual')}
              all={courseOpts}
              ids={s.ids.filter((id) => pub.some((c) => c.id === id))}
              max={s.type === 'popular' ? HOME.popular : s.count}
              onChange={(ids) => patch({ ids })}
            />
          )}
          {s.mode === 'tag' && tagField(s.tag)}
          {s.mode === 'auto' && <p className="text-xs text-muted">{t('autoHint')}</p>}
          {s.type === 'popular' ? (
            <Switch label={t('chips')} checked={s.chips} onChange={(chips) => patch({ chips })} />
          ) : (
            <SelectField
              label={t('count')}
              value={String(s.count)}
              options={[
                ['3', '3'],
                ['4', '4'],
              ]}
              onChange={(e) =>
                patch({
                  count: Number(e.target.value) as 3,
                  ids: s.ids.slice(0, Number(e.target.value)),
                })
              }
            />
          )}
          <p className="text-xs text-muted">
            {s.type === 'popular' ? t('sliderHint', { n }) : t('matchHint', { n })}
          </p>
        </div>
      )
    }
    case 'mentors':
    case 'reviews': {
      const m = s.type === 'mentors'
      const all: [string, ReactNode][] = m
        ? pool.teachers.map((x) => [x.id, x.fullName + (x.headline ? ` · ${x.headline}` : '')])
        : pool.reviews.map((r) => [
            r.id,
            <span key={r.id} className="flex flex-col">
              <b className="font-semibold">{`${r.author.fullName} · ${'★'.repeat(r.rating)}`}</b>
              <span className="text-xs text-muted">{`“${(r.body ?? '').slice(0, 70)}” · ${r.course.title}`}</span>
            </span>,
          ])
      return (
        <div className="flex flex-col gap-3">
          <SelectField
            label={t(m ? 'whichMentors' : 'whichReviews')}
            value={s.mode}
            options={[
              ['auto', t(m ? 'autoMentors' : 'autoReviews')],
              ['manual', t(m ? 'pickMentors' : 'pickReviews')],
            ]}
            onChange={(e) => patch({ mode: e.target.value as 'auto' })}
          />
          {s.mode === 'manual' &&
            (all.length ? (
              <PickList
                label={t(m ? 'pickMentors' : 'pickReviews')}
                all={all}
                ids={s.ids}
                max={m ? HOME.mentors : HOME.reviews}
                onChange={(ids) => patch({ ids })}
              />
            ) : (
              <p className="text-xs text-muted">{t(m ? 'noMentors' : 'noReviews')}</p>
            ))}
        </div>
      )
    }
    case 'features':
      return (
        <div className="flex flex-col gap-3">
          <SelectField
            label={t('cols')}
            value={String(s.cols)}
            options={[
              ['2', '2'],
              ['3', '3'],
              ['4', '4'],
            ]}
            onChange={(e) => patch({ cols: Number(e.target.value) as 2 })}
          />
          <ItemList
            items={s.items}
            max={HOME.items}
            addLabel={t('addCard')}
            make={() => ({ icon: 'star' as const, t: t('newCard'), s: '' })}
            onChange={(items) => patch({ items })}
            render={(x, set) => (
              <>
                <div className="flex items-center gap-2">
                  <select
                    aria-label={t('icon')}
                    value={x.icon}
                    onChange={(e) => set({ icon: e.target.value as 'star' })}
                    className={`${inputClass()} w-28! shrink-0`}
                  >
                    {ICONS.map((i) => (
                      <option key={i} value={i}>
                        {i}
                      </option>
                    ))}
                  </select>
                  <Icon name={x.icon} size={18} className="shrink-0 text-accent" />
                  <input
                    aria-label={t('cardTitle')}
                    value={x.t}
                    maxLength={40}
                    placeholder={t('cardTitle')}
                    onChange={(e) => set({ t: e.target.value })}
                    className={inputClass(!x.t.trim())}
                  />
                </div>
                <input
                  aria-label={t('cardLine')}
                  value={x.s}
                  maxLength={70}
                  placeholder={t('cardLine')}
                  onChange={(e) => set({ s: e.target.value })}
                  className={inputClass()}
                />
              </>
            )}
          />
          <ImageSlot
            label={t('sidePic')}
            src={pictureOf(s.img)}
            original={pictureOf(s.img)}
            empty={t('optional')}
            onChange={(url) =>
              patch({ img: setPicture(s.img, url), side: { ...s.side, dark: true } })
            }
            onRemove={() => patch({ img: setPicture(s.img, '') })}
          />
          <Switch
            label={t('sideShow')}
            checked={s.side.dark}
            onChange={(dark) => patch({ side: { ...s.side, dark } })}
          />
        </div>
      )
    case 'text':
      return (
        <div className="flex flex-col gap-3">
          <TextArea
            label={t('paragraphs')}
            hint={t('parasHint')}
            rows={5}
            maxLength={1200}
            value={s.body}
            onChange={(e) => patch({ body: e.target.value })}
          />
          <ButtonEd b={s.btn} pool={pool} onChange={(btn) => patch({ btn })} />
        </div>
      )
    case 'imageText':
      return (
        <div className="flex flex-col gap-3">
          <TextArea
            label={t('text')}
            rows={4}
            maxLength={800}
            value={s.body}
            onChange={(e) => patch({ body: e.target.value })}
          />
          <ImageSlot
            label={t('picture')}
            src={pictureOf(s.img)}
            original={pictureOf(s.img)}
            required
            empty={t('requiredImg')}
            onChange={(url) => patch({ img: setPicture(s.img, url) })}
          />
          <p className="text-xs text-muted">{t('imgHint')}</p>
          <TextField
            label={t('alt')}
            value={s.alt}
            maxLength={120}
            onChange={(e) => patch({ alt: e.target.value })}
          />
          <SelectField
            label={t('picSide')}
            value={s.side}
            options={[
              ['left', t('left')],
              ['right', t('right')],
            ]}
            onChange={(e) => patch({ side: e.target.value as 'left' })}
          />
          <ButtonEd b={s.btn} pool={pool} onChange={(btn) => patch({ btn })} />
        </div>
      )
    case 'stats':
      return (
        <ItemList
          items={s.items}
          max={HOME.stats}
          addLabel={t('addNumber')}
          make={() => ({ v: '100+', l: t('newNumber') })}
          onChange={(items) => patch({ items })}
          render={(x, set) => (
            <div className="flex gap-2">
              <input
                aria-label={t('number')}
                value={x.v}
                maxLength={12}
                placeholder="15K+"
                onChange={(e) => set({ v: e.target.value })}
                className={`${inputClass(!x.v.trim())} w-28! shrink-0`}
              />
              <input
                aria-label={t('label')}
                value={x.l}
                maxLength={40}
                placeholder={t('label')}
                onChange={(e) => set({ l: e.target.value })}
                className={inputClass(!x.l.trim())}
              />
            </div>
          )}
        />
      )
    case 'cta':
      return (
        <div className="flex flex-col gap-3">
          <TextField
            label={t('heading')}
            value={s.title}
            maxLength={80}
            onChange={(e) => patch({ title: e.target.value })}
          />
          <TextField
            label={t('subLine')}
            value={s.sub}
            maxLength={160}
            onChange={(e) => patch({ sub: e.target.value })}
          />
          <ButtonEd b={s.btn} pool={pool} required onChange={(btn) => patch({ btn })} />
        </div>
      )
    case 'faq':
      return (
        <ItemList
          items={s.items}
          max={HOME.faq}
          addLabel={t('addQuestion')}
          make={() => ({ q: t('newQuestion'), a: '' })}
          onChange={(items) => patch({ items })}
          render={(x, set) => (
            <>
              <input
                aria-label={t('question')}
                value={x.q}
                maxLength={120}
                placeholder={t('question')}
                onChange={(e) => set({ q: e.target.value })}
                className={`${inputClass(!x.q.trim())} font-semibold`}
              />
              <textarea
                aria-label={t('answer')}
                value={x.a}
                maxLength={400}
                rows={2}
                placeholder={t('answer')}
                onChange={(e) => set({ a: e.target.value })}
                className={inputClass(!x.a.trim())}
              />
            </>
          )}
        />
      )
    case 'cards':
      return (
        <div className="flex flex-col gap-3">
          <SelectField
            label={t('cols')}
            value={String(s.cols)}
            options={[
              ['2', '2'],
              ['3', '3'],
              ['4', '4'],
            ]}
            onChange={(e) => patch({ cols: Number(e.target.value) as 2 })}
          />
          <ItemList
            items={s.items}
            max={HOME.items}
            addLabel={t('addCard')}
            make={() => ({
              img: '',
              t: t('newCard'),
              s: '',
              link: { kind: 'page', page: '/courses' } as HomeLink,
            })}
            onChange={(items) => patch({ items })}
            render={(x, set) => (
              <>
                <ImageSlot
                  label={t('picture')}
                  src={x.img}
                  original={x.img}
                  empty={t('optional')}
                  onChange={(img) => set({ img })}
                  onRemove={() => set({ img: '' })}
                />
                <input
                  aria-label={t('cardTitle')}
                  value={x.t}
                  maxLength={40}
                  placeholder={t('cardTitle')}
                  onChange={(e) => set({ t: e.target.value })}
                  className={inputClass(!x.t.trim())}
                />
                <input
                  aria-label={t('cardText')}
                  value={x.s}
                  maxLength={90}
                  placeholder={t('cardText')}
                  onChange={(e) => set({ s: e.target.value })}
                  className={inputClass()}
                />
                <LinkEd
                  label={t('cardOpens')}
                  l={x.link}
                  pool={pool}
                  onChange={(link) => set({ link })}
                />
              </>
            )}
          />
        </div>
      )
  }
}

function FooterEd({ s, patch }: { s: FooterSection; patch: Patch<FooterSection> }) {
  const t = useTranslations('admin.homePage')
  return (
    <div className="flex flex-col gap-3">
      <Banner tone="info">{t('footerNote')}</Banner>
      <TextField
        label={t('tagline')}
        value={s.tagline}
        maxLength={120}
        onChange={(e) => patch({ tagline: e.target.value })}
      />
      <span className="text-sm font-semibold">{t('links')}</span>
      <div className="flex flex-col gap-1.5">
        {s.links.map((l, i) => (
          <div
            key={l.page}
            className="flex items-center gap-2.5 rounded-lg border border-line bg-chip px-2.5 py-1.5"
          >
            <input
              type="checkbox"
              checked={l.on}
              aria-label={t('showLink', { name: l.label || l.page })}
              onChange={() =>
                patch({ links: s.links.map((x, k) => (k === i ? { ...x, on: !x.on } : x)) })
              }
              className="size-4 accent-cta"
            />
            <input
              aria-label={t('linkText', { page: l.page })}
              value={l.label}
              maxLength={30}
              onChange={(e) =>
                patch({
                  links: s.links.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)),
                })
              }
              className={`${inputClass(!l.label.trim())} py-1.5!`}
            />
            <code className="w-28 shrink-0 text-xs text-muted">{l.page}</code>
          </div>
        ))}
        {/* Pages added to the platform later can be added back here. */}
        {FOOTER_PAGES.filter((p) => !s.links.some((l) => l.page === p)).map((p) => (
          <Button
            key={p}
            size="sm"
            icon="plus"
            className="self-start"
            onClick={() => patch({ links: [...s.links, { page: p, label: p.slice(1), on: true }] })}
          >
            {p}
          </Button>
        ))}
      </div>
      <Switch label={t('pay')} checked={s.pay} onChange={(pay) => patch({ pay })} />
      {s.pay && (
        <TextField
          label={t('payNote')}
          value={s.payNote}
          maxLength={60}
          onChange={(e) => patch({ payNote: e.target.value })}
        />
      )}
      <TextField
        label={t('copy')}
        value={s.copy}
        maxLength={100}
        onChange={(e) => patch({ copy: e.target.value })}
      />
    </div>
  )
}
