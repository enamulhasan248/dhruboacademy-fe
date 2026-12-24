import { Icon } from '@/components/ui/icon'

/** Previous / next pair under a slider. */
export function Arrows({
  previous,
  next,
  onStep,
  atStart,
  atEnd,
}: {
  previous: string
  next: string
  onStep: (dir: 1 | -1) => void
  atStart?: boolean
  atEnd?: boolean
}) {
  return (
    <div className="flex justify-center gap-2.5">
      {([-1, 1] as const).map((dir) => (
        <button
          key={dir}
          type="button"
          aria-label={dir < 0 ? previous : next}
          disabled={dir < 0 ? atStart : atEnd}
          onClick={() => onStep(dir)}
          className="flex size-12 items-center justify-center rounded-full bg-surface text-ink enabled:hover:bg-ink enabled:hover:text-white enabled:active:scale-[.96]"
        >
          <Icon name={dir < 0 ? 'back' : 'arrow'} size={20} />
        </button>
      ))}
    </div>
  )
}
