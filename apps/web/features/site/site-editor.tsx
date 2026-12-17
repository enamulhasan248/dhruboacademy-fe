'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useRef, useState } from 'react'
import { putToStorage } from '@/lib/api/endpoints/community'
import {
  discardSiteDraft,
  publishSitePage,
  saveSiteDraft,
  siteImageComplete,
  siteImageUpload,
  type AboutContent,
  type ContactContent,
  type Localized,
  type SiteContent,
  type SitePageAdmin,
  type SitePageId,
} from '@/lib/api/endpoints/site'
import { isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { Button, ButtonLink } from '@/components/ui/button'
import { Banner, Card, Tag } from '@/components/ui/display'
import { Dialog } from '@/components/ui/dialog'
import { TextArea, TextField } from '@/components/ui/form'
import { Icon } from '@/components/ui/icon'
import { QueryView } from '@/components/ui/query-view'
import { AboutBody } from './about-body'
import { ContactBody } from './contact-body'
import {
  clone,
  diffCount,
  getPath,
  missingBangla,
  SCHEMA,
  setPath,
  validate,
  type Errors,
  type SharedSlot,
  type TextSlot,
} from './content'
import { sitePageQuery } from './queries'

type Lang = 'en' | 'bn'
type Msg = { tone: 'info' | 'warning' | 'error' | 'success'; text: string; reload?: boolean }

/** Loads the page, then mounts the editor keyed by the live version (a publish resets the working copy). */
export function SiteEditor({ page }: { page: SitePageId }) {
  const q = useQuery(sitePageQuery(page))
  const [justPublished, setJustPublished] = useState<number | null>(null)
  return (
    <QueryView query={q}>
      {(data) => (
        <Editor
          key={`${data.version}`}
          page={page}
          data={data}
          published={justPublished === data.version}
          onPublished={setJustPublished}
        />
      )}
    </QueryView>
  )
}

function Editor({
  page,
  data,
  published,
  onPublished,
}: {
  page: SitePageId
  data: SitePageAdmin & { content: SiteContent }
  published: boolean
  onPublished: (version: number) => void
}) {
  const t = useTranslations('admin.site')
  const f = useFormat()
  const qc = useQueryClient()
  const errorMessage = useErrorMessage()
  const [d, setD] = useState<SiteContent>(() => clone(data.draft ?? data.content))
  const [savedDraft, setSavedDraft] = useState(data.draft)
  const [lang, setLang] = useState<Lang>('en')
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [device, setDevice] = useState<'desktop' | 'phone'>('desktop')
  const [errors, setErrors] = useState<Errors>({})
  const [msg, setMsg] = useState<Msg | null>(() =>
    published
      ? { tone: 'success', text: t('publishedMsg', { v: data.version, page: t(`pages.${page}`) }) }
      : null,
  )
  const [dialog, setDialog] = useState<'publish' | 'discard' | null>(null)
  const [note, setNote] = useState('')
  const [history, setHistory] = useState(false)

  const pub = data.content
  const dirty = diffCount(d, pub)
  const draftMatches = !!savedDraft && diffCount(d, savedDraft) === 0
  const missBn = missingBangla(page, d)
  const name = t(`pages.${page}`)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'site-pages'] })

  const set = (path: string, value: unknown) => {
    setD((o) => setPath(o, path, value))
    // Editing a field clears its own errors (both languages).
    if (Object.keys(errors).length)
      setErrors((e) =>
        Object.fromEntries(
          Object.entries(e).filter(([k]) => k !== path && !k.startsWith(`${path}|`)),
        ),
      )
  }
  const check = (forPublish: boolean) => {
    const e = validate(page, d, forPublish)
    setErrors(e)
    const n = Object.keys(e).length
    if (n) setMsg({ tone: 'error', text: t(forPublish ? 'fixToPublish' : 'fixToSave', { n }) })
    return !n
  }

  const save = useMutation({
    mutationFn: () => saveSiteDraft(page, d),
    onSuccess: () => {
      setSavedDraft(clone(d))
      setMsg({ tone: 'info', text: t('draftSaved') })
      refresh()
    },
    onError: (e) => setMsg({ tone: 'error', text: errorMessage(e) }),
  })
  const publish = useMutation({
    mutationFn: () =>
      publishSitePage(page, {
        content: d,
        note: note.trim() || undefined,
        baseVersion: data.version,
      }),
    onSuccess: async (r) => {
      setDialog(null)
      onPublished(r.version)
      // The refetch re-keys the editor on the new version, which shows the “Published” banner.
      await refresh()
    },
    onError: (e) => {
      setDialog(null)
      setMsg(
        isApiError(e) && e.status === 409
          ? { tone: 'warning', text: t('conflict'), reload: true }
          : { tone: 'error', text: errorMessage(e) },
      )
    },
  })
  const discard = useMutation({
    mutationFn: () => (savedDraft ? discardSiteDraft(page) : Promise.resolve()),
    onSuccess: () => {
      setD(clone(pub))
      setSavedDraft(null)
      setErrors({})
      setDialog(null)
      setMsg({ tone: 'info', text: t('discarded') })
      refresh()
    },
    onError: (e) => setMsg({ tone: 'error', text: errorMessage(e) }),
  })

  const changed = (path: string) =>
    JSON.stringify(getPath(d, path)) !== JSON.stringify(getPath(pub, path))
  const errorText = (path: string, max?: number) => {
    const code = errors[`${path}|${lang}`] ?? errors[path]
    return code && t(`errors.${code}`, { max: max ?? 0 })
  }

  const textSlot = (slot: TextSlot) => {
    const v = (getPath(d, slot.path) as Localized | undefined) ?? { en: '', bn: '' }
    const Field = slot.area ? TextArea : TextField
    return (
      <div key={`${slot.path}-${lang}`} className="relative">
        {changed(slot.path) && <ChangedDot />}
        <Field
          label={t(`slots.${slot.path.replaceAll('.', '_')}` as 'slots.kicker')}
          value={v[lang]}
          maxLength={slot.max}
          rows={slot.area ? (slot.max > 250 ? 5 : 3) : undefined}
          placeholder={lang === 'bn' ? v.en : undefined}
          lang={lang}
          hint={`${v[lang].length} / ${slot.max}`}
          error={errorText(slot.path, slot.max)}
          onChange={(e) => set(`${slot.path}.${lang}`, e.target.value)}
        />
      </div>
    )
  }
  const sharedSlot = (slot: SharedSlot) => {
    const label = t(`slots.${slot.path}` as 'slots.kicker')
    if (slot.kind === 'bool')
      return (
        <label key={slot.path} className="flex cursor-pointer items-center gap-2.5 text-sm">
          <input
            type="checkbox"
            checked={!!getPath(d, slot.path)}
            onChange={(e) => set(slot.path, e.target.checked)}
            className="size-4 accent-cta"
          />
          {label}
        </label>
      )
    return (
      <div key={slot.path} className="relative">
        {changed(slot.path) && <ChangedDot />}
        <TextField
          label={slot.required ? `${label} *` : label}
          type={slot.kind === 'email' ? 'email' : slot.kind === 'url' ? 'url' : 'tel'}
          value={String(getPath(d, slot.path) ?? '')}
          hint={slot.kind === 'url' ? t('urlHint') : undefined}
          error={errorText(slot.path)}
          onChange={(e) => set(slot.path, e.target.value)}
        />
      </div>
    )
  }

  const about = d as AboutContent
  const status = dirty ? (
    draftMatches ? (
      <Tag color="bg-blue">{t('statusDraft')}</Tag>
    ) : (
      <Tag color="bg-yellow">{t('statusUnpublished', { n: dirty })}</Tag>
    )
  ) : (
    <Tag color="bg-mint">
      {data.version ? t('statusPublished', { v: data.version }) : t('builtIn')}
    </Tag>
  )

  return (
    <div className="flex flex-col gap-[18px]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <nav
            aria-label={t('breadcrumb')}
            className="flex items-center gap-1.5 text-[13px] text-muted"
          >
            <Link href="/admin/site-pages" className="hover:text-ink">
              {t('title')}
            </Link>
            <span aria-hidden>/</span>
            <span>{name}</span>
          </nav>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[22px] sm:text-[26px]">{t('editTitle', { page: name })}</h1>
            <span key={`${dirty}-${draftMatches}`} className="inline-flex animate-pop">
              {status}
            </span>
          </div>
          <p className="text-xs text-muted">
            {data.version && data.publishedAt
              ? t('lastPublished', {
                  page,
                  at: f.dateTime(data.publishedAt),
                  by: data.publishedBy?.fullName ?? '—',
                })
              : t('neverPublished', { page })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            icon="history"
            onClick={() => setHistory((h) => !h)}
            disabled={!data.history.length}
          >
            {t('history')}
          </Button>
          <ButtonLink size="sm" icon="eye" href={`/${page}`} target="_blank">
            {t('viewPage')}
          </ButtonLink>
          {dirty > 0 && (
            <Button size="sm" onClick={() => setDialog('discard')}>
              {t('discard')}
            </Button>
          )}
          <Button
            size="sm"
            disabled={!dirty || draftMatches}
            pending={save.isPending}
            onClick={() => check(false) && save.mutate()}
          >
            {t('saveDraft')}
          </Button>
          <Button
            size="sm"
            variant="primary"
            icon="globe"
            disabled={!dirty}
            onClick={() => check(true) && setDialog('publish')}
          >
            {t('publish')}
          </Button>
        </div>
      </div>

      <Banner tone="neutral">
        <b>{t('fixedLayout')}</b> {t('fixedLayoutBody')}
      </Banner>
      {msg && (
        <Banner
          tone={msg.tone}
          actions={
            msg.reload && (
              <Button
                size="sm"
                onClick={() => qc.resetQueries({ queryKey: ['admin', 'site-pages', page] })}
              >
                {t('reload')}
              </Button>
            )
          }
        >
          {msg.text}
        </Banner>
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
                  <Button
                    size="sm"
                    onClick={() => {
                      setD(clone(h.content))
                      setHistory(false)
                      setMsg({ tone: 'warning', text: t('versionLoaded', { v: h.version }) })
                    }}
                  >
                    {t('loadVersion')}
                  </Button>
                ) : (
                  <span className="text-xs text-muted">{t('liveNow')}</span>
                )}
              </li>
            ))}
          </ol>
        </Card>
      )}

      <div className="grid grid-cols-1 items-start gap-[22px] xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <div
            role="tablist"
            aria-label={t('language')}
            className="inline-flex gap-1 self-start glass rounded-full! p-[5px] shadow-none!"
          >
            {(['en', 'bn'] as const).map((l) => {
              const n = Object.keys(errors).filter((k) => k.endsWith(`|${l}`)).length
              const missing = l === 'bn' ? missBn : 0
              return (
                <button
                  key={l}
                  type="button"
                  role="tab"
                  aria-selected={lang === l}
                  lang={l}
                  onClick={() => setLang(l)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-[7px] text-[13px] font-semibold ${lang === l ? 'bg-cta text-white' : 'text-body'}`}
                >
                  {l === 'en' ? 'English' : 'বাংলা'}
                  {(n || missing) > 0 && (
                    <span
                      title={n ? t('errorCount', { n }) : t('missingCount', { n: missing })}
                      className={`inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10.5px] font-bold text-[#fff] ${n ? 'bg-[#e11d48]' : 'bg-[#f59e0b]'}`}
                    >
                      {n || missing}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
          {lang === 'bn' && missBn > 0 && (
            <Banner tone="warning">{t('missingBangla', { n: missBn })}</Banner>
          )}
          {SCHEMA[page].map((sec) => (
            <Card key={sec.id}>
              <div className="flex items-center justify-between">
                <h2 className="text-[15px]">{t(`sections.${sec.id}` as 'sections.heroText')}</h2>
                {sec.text && (
                  <span className="text-xs text-muted">{lang === 'en' ? 'English' : 'বাংলা'}</span>
                )}
              </div>
              {sec.image && (
                <>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <ImageSlot
                      label={t('imageLight')}
                      required
                      src={about.image.light}
                      original={(pub as AboutContent).image.light}
                      error={errors['image.light'] && t('errors.image')}
                      onChange={(url) => set('image.light', url)}
                    />
                    <ImageSlot
                      label={t('imageDark')}
                      src={about.image.dark}
                      original={(pub as AboutContent).image.dark}
                      empty={t('imageDarkEmpty')}
                      onChange={(url) => set('image.dark', url)}
                      onRemove={() => set('image.dark', '')}
                    />
                  </div>
                  <p className="text-xs text-muted">{t('imageRules')}</p>
                </>
              )}
              {sec.text?.map(textSlot)}
              {sec.shared?.map(sharedSlot)}
            </Card>
          ))}
        </div>

        <div className="flex min-w-0 flex-col gap-2.5 xl:sticky xl:top-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-[13px] font-semibold">
              {t('livePreview')}
              <span className="size-[7px] animate-pulse rounded-full bg-[#10b981]" aria-hidden />
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(['light', 'dark'] as const).map((x) => (
                <PreviewChip key={x} on={theme === x} onClick={() => setTheme(x)}>
                  <Icon name={x === 'light' ? 'sun' : 'moon'} size={13} />
                  {t(x)}
                </PreviewChip>
              ))}
              {(['desktop', 'phone'] as const).map((x) => (
                <PreviewChip key={x} on={device === x} onClick={() => setDevice(x)}>
                  {t(x)}
                </PreviewChip>
              ))}
            </div>
          </div>
          <Preview page={page} content={d} lang={lang} theme={theme} device={device} />
          <p className="text-xs text-muted">{t('previewNote')}</p>
        </div>
      </div>

      <Dialog
        open={dialog === 'publish'}
        onClose={() => setDialog(null)}
        title={t('publishTitle', { page: name })}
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
        <p className="text-sm text-body">{t('publishBody', { n: dirty })}</p>
        <TextField
          label={t('noteLabel')}
          placeholder={t('notePlaceholder')}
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
        <p className="text-sm text-body">{t(savedDraft ? 'discardBodyDraft' : 'discardBody')}</p>
      </Dialog>
    </div>
  )
}

function ChangedDot() {
  const t = useTranslations('admin.site')
  return (
    <span
      title={t('changed')}
      className="absolute top-1.5 -left-3 size-1.5 rounded-full bg-[#f59e0b]"
    />
  )
}

function PreviewChip({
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
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${on ? 'border-transparent bg-cta text-white' : 'border-line bg-chip text-body'}`}
    >
      {children}
    </button>
  )
}

const WIDTH = { desktop: 1180, phone: 390 }

/** The real page body, scaled down, in the chosen language and theme. Not interactive. */
function Preview({
  page,
  content,
  lang,
  theme,
  device,
}: {
  page: SitePageId
  content: SiteContent
  lang: Lang
  theme: 'light' | 'dark'
  device: 'desktop' | 'phone'
}) {
  const zoom = device === 'phone' ? 0.62 : 0.44
  return (
    <div
      className={`flex justify-center overflow-hidden rounded-2xl border border-glass-edge shadow-[0_12px_36px_rgb(15_23_42/0.14)] ${device === 'phone' ? 'h-[560px]' : 'h-[520px]'} ${theme} bg-bg`}
    >
      <div className="h-full overflow-auto" style={{ width: WIDTH[device] * zoom + 2 }}>
        <div
          key={theme + lang + device}
          inert
          aria-hidden
          lang={lang}
          className="pointer-events-none min-h-full animate-fade-in bg-bg text-ink"
          style={{ zoom, width: WIDTH[device] }}
        >
          {page === 'about' ? (
            <AboutBody c={content as AboutContent} locale={lang} />
          ) : (
            <ContactBody c={content as ContactContent} locale={lang} preview />
          )}
        </div>
      </div>
    </div>
  )
}

const MAX_BYTES = 2 * 1024 * 1024
const TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** One image slot: drop or pick a JPG/PNG/WebP up to 2 MB; it goes to storage and the slot keeps its URL. */
function ImageSlot({
  label,
  src,
  original,
  required,
  error,
  empty,
  onChange,
  onRemove,
}: {
  label: string
  src: string
  original: string
  required?: boolean
  error?: string
  empty?: string
  onChange: (url: string) => void
  onRemove?: () => void
}) {
  const t = useTranslations('admin.site')
  const errorMessage = useErrorMessage()
  const input = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [problem, setProblem] = useState('')
  const [info, setInfo] = useState('')

  const pick = async (file?: File) => {
    if (!file) return
    setProblem('')
    setInfo('')
    if (!TYPES.includes(file.type)) return setProblem(t('errors.imageType'))
    if (file.size > MAX_BYTES)
      return setProblem(t('errors.imageSize', { mb: (file.size / 1048576).toFixed(1) }))
    try {
      setProgress(0)
      const up = await siteImageUpload({
        filename: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
      })
      await putToStorage(up.upload, file, setProgress)
      const { url } = await siteImageComplete(up.assetId)
      const img = new Image()
      img.onload = () =>
        setInfo(
          `${file.name} · ${img.width}×${img.height}${img.width < 900 ? ` · ${t('imageSmall')}` : ''}`,
        )
      img.src = url
      onChange(url)
    } catch (e) {
      setProblem(errorMessage(e))
    } finally {
      setProgress(null)
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-semibold">
          {label}
          {required && <span className="text-error"> *</span>}
        </span>
        {src !== original && <Tag color="bg-yellow">{t('changedTag')}</Tag>}
      </div>
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          pick(e.dataTransfer.files[0])
        }}
        className={`relative flex h-[170px] items-center justify-center overflow-hidden rounded-xl border-[1.5px] border-dashed bg-surface ${error || problem ? 'border-error' : 'border-field'}`}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- admin-uploaded image
          <img key={src} src={src} alt="" className="size-full animate-fade-in object-contain" />
        ) : (
          <div className="flex flex-col items-center gap-1.5 px-3 text-center text-muted">
            <Icon name="img" size={28} />
            <span className="text-xs">{empty}</span>
          </div>
        )}
        {progress !== null && (
          <div className="absolute inset-x-3 bottom-3 h-1.5 overflow-hidden rounded-full bg-field">
            <div className="h-full bg-cta transition-[width]" style={{ width: `${progress}%` }} />
          </div>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept={TYPES.join(',')}
        className="hidden"
        aria-label={t('chooseImage', { label })}
        onChange={(e) => {
          pick(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          icon="upload"
          pending={progress !== null}
          onClick={() => input.current?.click()}
        >
          {src ? t('replaceImage') : t('uploadImage')}
        </Button>
        {src !== original && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setInfo('')
              setProblem('')
              onChange(original)
            }}
          >
            {t('undo')}
          </Button>
        )}
        {onRemove && src && (
          <Button size="sm" variant="ghost" className="text-error!" onClick={onRemove}>
            {t('removeImage')}
          </Button>
        )}
      </div>
      {info && <p className="text-xs text-muted">{info}</p>}
      {(error || problem) && <p className="text-xs font-semibold text-error">{error || problem}</p>}
    </div>
  )
}
