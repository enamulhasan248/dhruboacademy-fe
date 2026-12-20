import { render } from '@testing-library/react'
import { VideoPlayer } from './video-player'

const noop = () => undefined

test('plain files play in the native element, HLS playlists in <hls-video> with a quality menu', () => {
  const mp4 = render(
    <VideoPlayer
      src="https://s3.example/v.mp4?X-Amz-Signature=a"
      playerRef={null}
      onError={noop}
      onEnded={noop}
    />,
  )
  expect(mp4.container.querySelector('video[slot=media]')).not.toBeNull()
  expect(mp4.container.querySelector('hls-video, media-rendition-menu')).toBeNull()
  expect(mp4.container.querySelector('media-playback-rate-menu')).not.toBeNull()

  const hls = render(
    <VideoPlayer
      src="https://cdn.example/hls/a1/master.m3u8"
      playerRef={null}
      onError={noop}
      onEnded={noop}
    />,
  )
  expect(hls.container.querySelector('hls-video[slot=media]')).not.toBeNull()
  expect(hls.container.querySelector('media-rendition-menu')).not.toBeNull()
})
