'use client'

import HlsVideo from 'hls-video-element/react'
import {
  MediaControlBar,
  MediaController,
  MediaFullscreenButton,
  MediaLoadingIndicator,
  MediaMuteButton,
  MediaPipButton,
  MediaPlayButton,
  MediaSeekBackwardButton,
  MediaSeekForwardButton,
  MediaTimeDisplay,
  MediaTimeRange,
  MediaVolumeRange,
} from 'media-chrome/react'
import {
  MediaPlaybackRateMenu,
  MediaRenditionMenu,
  MediaSettingsMenu,
  MediaSettingsMenuButton,
  MediaSettingsMenuItem,
} from 'media-chrome/react/menu'
import { useId, type Ref } from 'react'

/** What the progress beacon reads; both <video> and <hls-video> have it. */
export type PlayerEl = { currentTime: number }

/**
 * Lesson video player: ±10 s, seek bar, speed, quality (HLS only), volume, PiP, fullscreen.
 * Keyboard (when focused): space/k play, ←/→ seek 10 s, ↑/↓ volume, m mute, f fullscreen.
 */
export function VideoPlayer({
  src,
  playerRef,
  onError,
  onEnded,
}: {
  src: string
  playerRef: Ref<PlayerEl>
  onError: () => void
  onEnded: () => void
}) {
  const menuId = useId()
  // hls-video-element sends every src through hls.js, so plain files (today's MP4/WebM) use the native element.
  const hls = new URL(src, 'http://x').pathname.endsWith('.m3u8')
  const media = { slot: 'media', preload: 'metadata' as const, onError, onEnded }
  return (
    <MediaController className="aspect-video w-full overflow-hidden rounded-xl bg-cta">
      {hls ? (
        <HlsVideo ref={playerRef as Ref<never>} src={src} {...media} />
      ) : (
        <video ref={playerRef as Ref<HTMLVideoElement>} src={src} {...media} />
      )}
      <MediaLoadingIndicator slot="centered-chrome" noAutohide />
      <MediaSettingsMenu hidden anchor="auto" id={menuId}>
        <MediaSettingsMenuItem>
          Speed
          <MediaPlaybackRateMenu slot="submenu" hidden rates={[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]}>
            <div slot="title">Speed</div>
          </MediaPlaybackRateMenu>
        </MediaSettingsMenuItem>
        {hls && (
          <MediaSettingsMenuItem>
            Quality
            <MediaRenditionMenu slot="submenu" hidden>
              <div slot="title">Quality</div>
            </MediaRenditionMenu>
          </MediaSettingsMenuItem>
        )}
      </MediaSettingsMenu>
      <MediaControlBar>
        <MediaPlayButton />
        <MediaSeekBackwardButton seekOffset={10} />
        <MediaSeekForwardButton seekOffset={10} />
        <MediaTimeRange />
        <MediaTimeDisplay showDuration />
        <MediaMuteButton />
        <MediaVolumeRange />
        <MediaSettingsMenuButton invokeTarget={menuId} />
        <MediaPipButton />
        <MediaFullscreenButton />
      </MediaControlBar>
    </MediaController>
  )
}
