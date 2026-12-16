import { ViewTransition, type ReactNode } from 'react'

/**
 * Page content boundary: on router navigation the old page fades out and the new one lifts in
 * (router navigations run in a React transition; CSS `::view-transition-*(.page)` is in globals.css).
 * Shells wrap their content in it, so headers and sidebars stay still.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return <ViewTransition default="page">{children}</ViewTransition>
}

const BLOBS = [
  ['bg-[#bae6fd]', 'left-[-6%] top-[6%] size-[420px]', '[animation-duration:14s]'],
  [
    'bg-[#c7d2fe]',
    'left-[62%] top-[-4%] size-[380px]',
    '[animation-duration:17s] [animation-delay:1s]',
  ],
  [
    'bg-[#a5f3fc]',
    'left-[76%] top-[38%] size-[360px]',
    '[animation-duration:20s] [animation-delay:2s]',
  ],
  [
    'bg-[#e0f2fe]',
    'left-[8%] top-[58%] size-[460px]',
    '[animation-duration:23s] [animation-delay:3s]',
  ],
  [
    'bg-[#bfdbfe]',
    'left-[40%] top-[82%] size-[420px]',
    '[animation-duration:26s] [animation-delay:4s]',
  ],
] as const

/** Prototype `bgfx`: soft drifting colour blobs that give the glass surfaces something to blur. */
export function Ambient() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden print:hidden"
    >
      {BLOBS.map(([bg, pos, timing]) => (
        <div
          key={pos}
          className={`absolute animate-drift rounded-full opacity-55 blur-[70px] ${bg} ${pos} ${timing}`}
        />
      ))}
    </div>
  )
}
