'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { toast } from 'sonner'
import { mediaUrl, saveProgress, type LearnerNode } from '@/lib/api/endpoints/learning'
import { isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { Button } from '@/components/ui/button'
import { Banner, Skeleton, StatusBadge } from '@/components/ui/display'
import { Icon } from '@/components/ui/icon'
import { RichText } from '@/components/kit/rich-text'

const BEAT_MS = 15_000

/**
 * Progress beacon (Arch: every 15 s and on leave). The API keeps the highest values, so repeats are harmless.
 * Off in preview mode and for visitors (nothing is counted).
 */
export function useProgressBeacon(
  nodeId: string,
  enabled: boolean,
  video: RefObject<HTMLVideoElement | null>,
) {
  useEffect(() => {
    if (!enabled) return
    const start = Date.now()
    const send = () =>
      saveProgress(nodeId, {
        timeSpentSeconds: Math.round((Date.now() - start) / 1000),
        ...(video.current && { positionSeconds: Math.floor(video.current.currentTime) }),
      }).catch(() => undefined)
    send()
    const id = setInterval(send, BEAT_MS)
    const onHide = () => document.visibilityState === 'hidden' && send()
    document.addEventListener('visibilitychange', onHide)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onHide)
      send()
    }
  }, [nodeId, enabled, video])
}

function useSignedUrl(mediaId: string | null, nodeId: string) {
  return useQuery({
    queryKey: ['media', mediaId, nodeId],
    queryFn: () => mediaUrl(mediaId!, nodeId),
    enabled: !!mediaId,
    staleTime: 0,
    gcTime: 0,
    retry: (n, e) => n < 1 && !(isApiError(e) && e.status < 500),
  })
}

/** W1-23 content area: text, video, PDF, image or file, plus attachments. */
export function LessonContent({
  data,
  trackProgress,
}: {
  data: LearnerNode
  trackProgress: boolean
}) {
  const t = useTranslations('learn')
  const qc = useQueryClient()
  const video = useRef<HTMLVideoElement>(null)
  const r = data.revision
  const media = useSignedUrl(r?.mediaAssetId ?? null, data.node.id)
  useProgressBeacon(data.node.id, trackProgress, video)
  if (!r) return <Banner tone="warning">{t('removed')}</Banner>
  const code = isApiError(media.error) ? media.error.code : null

  let player: React.ReactNode = null
  if (r.mediaAssetId) {
    if (media.isPending) player = <Skeleton lines={5} />
    else if (code === 'MEDIA_NOT_READY')
      player = (
        <div className="flex flex-col gap-2">
          <div>
            <StatusBadge status="PROCESSING" />
          </div>
          <p className="text-[13px] text-muted">{t('processing')}</p>
          <div>
            <Button size="sm" onClick={() => media.refetch()}>
              {t('checkAgain')}
            </Button>
          </div>
        </div>
      )
    else if (media.isError)
      player = (
        <Banner
          tone="warning"
          actions={
            <Button size="sm" variant="dark" onClick={() => media.refetch()}>
              {t('retry')}
            </Button>
          }
        >
          {t('hostDown')}
        </Banner>
      )
    else if (media.data) {
      const { url } = media.data
      const expired = () => media.refetch() // signed links last 5 min (files) / 2 h (video): fetch a fresh one
      player =
        r.contentKind === 'VIDEO' ? (
          <video
            ref={video}
            key={url}
            controls
            preload="metadata"
            src={url}
            onError={expired}
            onEnded={() =>
              trackProgress &&
              saveProgress(data.node.id, { completed: true }).then(() =>
                qc.invalidateQueries({ queryKey: ['learning'] }),
              )
            }
            className="aspect-video w-full rounded-xl bg-cta"
          />
        ) : r.contentKind === 'PDF' ? (
          <div className="flex flex-col gap-2">
            <iframe
              key={url}
              src={url}
              title={r.title}
              className="h-[70vh] min-h-[380px] w-full rule bg-white"
            />
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm font-semibold text-link underline"
            >
              <Icon name="dl" size={16} /> {t('openPdf')}
            </a>
          </div>
        ) : r.contentKind === 'IMAGE' ? (
          <ZoomImage url={url} alt={r.title} onError={expired} />
        ) : (
          <a
            href={url}
            className="inline-flex items-center gap-2 rule bg-white px-4 py-3 font-bold hover:bg-hover"
          >
            <Icon name="dl" /> {t('download')}
          </a>
        )
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {player}
      {r.body && <RichText doc={r.body} />}
      {r.attachments.length > 0 && <Attachments data={data} />}
    </div>
  )
}

function ZoomImage({ url, alt, onError }: { url: string; alt: string; onError: () => void }) {
  const t = useTranslations('learn')
  const [zoom, setZoom] = useState(1)
  return (
    <div className="flex flex-col gap-2">
      <div className="max-h-[75vh] overflow-auto rule bg-surface">
        {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
        <img
          key={url}
          src={url}
          alt={alt}
          onError={onError}
          style={{ width: `${zoom * 100}%` }}
          className="max-w-none"
        />
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => setZoom((z) => Math.min(4, z + 0.5))}>
          {t('zoomIn')}
        </Button>
        <Button size="sm" disabled={zoom <= 1} onClick={() => setZoom((z) => Math.max(1, z - 0.5))}>
          {t('zoomOut')}
        </Button>
      </div>
    </div>
  )
}

/** "Other files": each download asks for a fresh signed URL (downloads for attachments only, Q17). */
function Attachments({ data }: { data: LearnerNode }) {
  const t = useTranslations('learn')
  const errorMessage = useErrorMessage()
  const [busy, setBusy] = useState<string | null>(null)
  return (
    <section className="flex flex-col gap-1.5 bg-surface p-5">
      <h2 className="text-base">{t('otherFiles')}</h2>
      {data.revision!.attachments.map((a) => (
        <div key={a.mediaAssetId} className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-sm">
            <Icon name="file" size={16} /> {a.label || a.filename}
          </span>
          <Button
            size="sm"
            icon="dl"
            pending={busy === a.mediaAssetId}
            onClick={async () => {
              setBusy(a.mediaAssetId)
              try {
                window.open(
                  (await mediaUrl(a.mediaAssetId, data.node.id)).url,
                  '_blank',
                  'noopener',
                )
              } catch (e) {
                toast.error(errorMessage(e))
              } finally {
                setBusy(null)
              }
            }}
          >
            {t('download')}
          </Button>
        </div>
      ))}
    </section>
  )
}
