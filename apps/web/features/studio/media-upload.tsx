'use client'

import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { useRef, useState } from 'react'
import { putToStorage } from '@/lib/api/endpoints/community'
import { completeUpload, createUpload, type MediaAsset } from '@/lib/api/endpoints/studio'
import { fieldErrors } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import type { MediaKind } from '@/lib/api/types'
import { Button } from '@/components/ui/button'
import { Banner, ProgressBar, StatusBadge } from '@/components/ui/display'

const MB = 1024 * 1024
/** Same limits as the API (media.service LIMITS); checked here first so nobody waits for a doomed upload. */
export const LIMITS: Record<MediaKind, { maxBytes: number; types: string[]; label: string }> = {
  VIDEO: {
    maxBytes: 2048 * MB,
    types: ['video/mp4', 'video/webm', 'video/quicktime'],
    label: 'MP4, WebM, MOV · 2 GB',
  },
  PDF: { maxBytes: 50 * MB, types: ['application/pdf'], label: 'PDF · 50 MB' },
  IMAGE: {
    maxBytes: 10 * MB,
    types: ['image/jpeg', 'image/png', 'image/webp'],
    label: 'JPG, PNG, WebP · 10 MB',
  },
  FILE: {
    maxBytes: 100 * MB,
    types: [
      'application/pdf',
      'application/zip',
      'text/plain',
      'text/csv',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ],
    label: 'PDF, ZIP, TXT, CSV, DOCX, XLSX, PPTX · 100 MB',
  },
}

export function checkFile(kind: MediaKind, file: File): 'FILE_TYPE' | 'FILE_TOO_LARGE' | null {
  const l = LIMITS[kind]
  if (!l.types.includes(file.type)) return 'FILE_TYPE'
  if (file.size > l.maxBytes) return 'FILE_TOO_LARGE'
  return null
}

export type Phase =
  | { s: 'idle' }
  | { s: 'up'; p: number }
  | { s: 'done'; asset: MediaAsset }
  | { s: 'fail'; msg: string }

/** Checks limits, uploads to storage with progress, completes; shared by MediaUpload and ThumbnailUpload. */
export function useMediaUpload(
  courseId: string,
  kind: MediaKind,
  onDone: (asset: MediaAsset) => void,
) {
  const t = useTranslations('upload')
  const errorMessage = useErrorMessage()
  const [phase, setPhase] = useState<Phase>({ s: 'idle' })

  async function start(file: File) {
    const bad = checkFile(kind, file)
    if (bad) return setPhase({ s: 'fail', msg: t(bad) })
    try {
      setPhase({ s: 'up', p: 0 })
      const { assetId, upload } = await createUpload({
        courseId,
        kind,
        filename: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
      })
      await putToStorage(upload, file, (p) => setPhase({ s: 'up', p }))
      const asset = await completeUpload(assetId)
      setPhase({ s: 'done', asset })
      toast.success(t('uploadedToast', { name: file.name }))
      onDone(asset)
    } catch (e) {
      const f = fieldErrors(e)
      setPhase({
        s: 'fail',
        msg:
          f.file || f.mimeType || f.sizeBytes
            ? t(
                f.sizeBytes === 'FILE_TOO_LARGE' || f.file === 'FILE_TOO_LARGE'
                  ? 'FILE_TOO_LARGE'
                  : 'FILE_TYPE',
              )
            : errorMessage(e),
      })
    }
  }
  return { phase, setPhase, start }
}

/** W2-09: limits first, drop or choose, progress, then Processing (video) / Ready / Failed. */
export function MediaUpload({
  courseId,
  kind,
  onDone,
  compact,
}: {
  courseId: string
  kind: MediaKind
  onDone: (asset: MediaAsset) => void
  compact?: boolean
}) {
  const t = useTranslations('upload')
  const input = useRef<HTMLInputElement>(null)
  const { phase, start } = useMediaUpload(courseId, kind, onDone)
  const [over, setOver] = useState(false)

  return (
    <div className="flex flex-col gap-2.5">
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          const f = e.dataTransfer.files[0]
          if (f) start(f)
        }}
        className={`flex flex-wrap items-center gap-3 rounded-xl border-[1.5px] border-dashed border-[#94a3b8] p-4 transition-colors ${over ? 'bg-yellow' : 'bg-white'} ${compact ? '' : 'sm:p-6'}`}
      >
        <input
          ref={input}
          type="file"
          accept={LIMITS[kind].types.join(',')}
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) start(f)
            e.target.value = ''
          }}
        />
        <Button
          size="sm"
          icon="plus"
          disabled={phase.s === 'up'}
          onClick={() => input.current?.click()}
        >
          {phase.s === 'done' ? t('replace') : t('choose')}
        </Button>
        <span className="text-[12px] text-muted">
          {t('dropHint')} · {LIMITS[kind].label}
        </span>
      </div>
      {phase.s === 'up' && <ProgressBar percent={phase.p} label={t('uploading')} />}
      {phase.s === 'done' && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <StatusBadge status={phase.asset.status} />
          <b>{phase.asset.originalFilename}</b>
          {phase.asset.status === 'PROCESSING' && (
            <span className="text-muted">{t('processing')}</span>
          )}
        </div>
      )}
      {phase.s === 'fail' && <Banner tone="error">{phase.msg}</Banner>}
    </div>
  )
}
