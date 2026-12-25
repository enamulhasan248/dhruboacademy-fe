/** Stops and restarts something that moves by itself. Gone with reduced motion, when nothing does. */
export function PauseButton({
  paused,
  onToggle,
  pause,
  play,
}: {
  paused: boolean
  onToggle: () => void
  pause: string
  play: string
}) {
  return (
    <button
      type="button"
      aria-label={paused ? play : pause}
      onClick={onToggle}
      className="flex size-8 items-center justify-center rounded-full text-body hover:text-ink motion-reduce:hidden"
    >
      <svg aria-hidden width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
        <path d={paused ? 'M3 1l10 6-10 6z' : 'M2 1h3.5v12H2zM8.5 1H12v12H8.5z'} />
      </svg>
    </button>
  )
}
