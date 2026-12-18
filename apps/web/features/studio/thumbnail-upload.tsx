'use client'

import { useTranslations } from 'next-intl'
import { useRef, useState } from 'react'
import type { MediaAsset } from '@/lib/api/endpoints/studio'
import { Button } from '@/components/ui/button'
import { Banner, ProgressBar } from '@/components/ui/display'
import { checkFile, LIMITS, useMediaUpload } from './media-upload'

/** Same as the API (courses.service THUMBNAIL_MAX_BYTES). */
export const THUMBNAIL_MAX_BYTES = 5 * 1024 * 1024
const tooBig = (f: File) => f.size > THUMBNAIL_MAX_BYTES

/** Course thumbnails are shown at 16:9 everywhere; 1% slack absorbs 1366×768-style rounding. */
export const is16by9 = (w: number, h: number) => h > 0 && Math.abs(w / h - 16 / 9) < 0.01

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
/** "4:3", "1:1" or, for odd sizes, "1.50:1". */
export const ratioText = (w: number, h: number) => {
  const g = gcd(w, h)
  return w / g <= 32 && h / g <= 32 ? `${w / g}:${h / g}` : `${(w / h).toFixed(2)}:1`
}

const loadImage = (file: File) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => resolve(img)
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('not an image'))
    }
    img.src = url
  })

/** Largest centred 16:9 area of the image, as a JPEG file. */
async function cropTo16by9(img: HTMLImageElement, name: string): Promise<File> {
  const w = img.naturalWidth
  const h = img.naturalHeight
  let cw = w
  let ch = Math.round((w * 9) / 16)
  if (ch > h) {
    ch = h
    cw = Math.round((h * 16) / 9)
  }
  const canvas = document.createElement('canvas')
  canvas.width = cw
  canvas.height = ch
  canvas.getContext('2d')!.drawImage(img, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, cw, ch)
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.9))
  if (!blob) throw new Error('crop failed')
  return new File([blob], name.replace(/\.[^.]+$/, '') + '-16x9.jpg', { type: 'image/jpeg' })
}

/** W2-06: the 16:9 rule is said before choosing, checked after, and a centre crop is offered. */
export function ThumbnailUpload({
  courseId,
  onDone,
}: {
  courseId: string
  onDone: (asset: MediaAsset) => void
}) {
  const t = useTranslations('upload')
  const input = useRef<HTMLInputElement>(null)
  const { phase, setPhase, start } = useMediaUpload(courseId, 'IMAGE', onDone)
  const [bad, setBad] = useState<{ img: HTMLImageElement; name: string } | null>(null)

  async function pick(file: File) {
    setBad(null)
    const err = checkFile('IMAGE', file)
    if (err) return setPhase({ s: 'fail', msg: t(err) })
    if (tooBig(file))
      return setPhase({
        s: 'fail',
        msg: t('thumbTooBig', { mb: (file.size / 1048576).toFixed(1) }),
      })
    try {
      const img = await loadImage(file)
      if (is16by9(img.naturalWidth, img.naturalHeight)) return start(file)
      setPhase({ s: 'idle' })
      setBad({ img, name: file.name })
    } catch {
      setPhase({ s: 'fail', msg: t('FILE_TYPE') })
    }
  }

  return (
    <div className="flex flex-col gap-2.5">
      <Banner tone="info">
        <b>{t('thumbRuleTitle')}</b> {t('thumbRuleBody')}
      </Banner>
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={input}
          type="file"
          accept={LIMITS.IMAGE.types.join(',')}
          aria-label={t('thumbChoose')}
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) pick(f)
            e.target.value = ''
          }}
        />
        <Button
          size="sm"
          icon="plus"
          disabled={phase.s === 'up'}
          onClick={() => input.current?.click()}
        >
          {t('thumbChoose')}
        </Button>
        <span className="text-[12px] text-muted">{t('thumbShown')}</span>
      </div>
      {phase.s === 'up' && <ProgressBar percent={phase.p} label={t('uploading')} />}
      {phase.s === 'fail' && <Banner tone="error">{phase.msg}</Banner>}
      {bad && (
        <Banner tone="error">
          <span className="flex flex-col items-start gap-2">
            <span>
              <b>
                {t('thumbWrongRatio', {
                  ratio: ratioText(bad.img.naturalWidth, bad.img.naturalHeight),
                  w: bad.img.naturalWidth,
                  h: bad.img.naturalHeight,
                })}
              </b>{' '}
              {t('thumbWrongRatioBody')}
            </span>
            <Button
              size="sm"
              variant="primary"
              onClick={async () => {
                const file = await cropTo16by9(bad.img, bad.name)
                setBad(null)
                if (tooBig(file))
                  return setPhase({
                    s: 'fail',
                    msg: t('thumbTooBig', { mb: (file.size / 1048576).toFixed(1) }),
                  })
                start(file)
              }}
            >
              {t('thumbCrop')}
            </Button>
          </span>
        </Banner>
      )}
    </div>
  )
}
