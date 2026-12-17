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
  ['bg-glow-1', 'left-[-8%] top-[4%] size-[460px]', '[animation-duration:14s]'],
  [
    'bg-glow-2',
    'left-[64%] top-[-6%] size-[420px]',
    '[animation-duration:17s] [animation-delay:1s]',
  ],
  [
    'bg-glow-3',
    'left-[78%] top-[40%] size-[380px]',
    '[animation-duration:20s] [animation-delay:2s]',
  ],
  [
    'bg-glow-1',
    'left-[4%] top-[60%] size-[480px]',
    '[animation-duration:23s] [animation-delay:3s]',
  ],
  [
    'bg-glow-2',
    'left-[42%] top-[84%] size-[420px]',
    '[animation-duration:26s] [animation-delay:4s]',
  ],
] as const

/** Prototype `bgfx`: an 80px grid plus soft drifting glows (sky in light mode, emerald in dark). */
export function Ambient() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[linear-gradient(var(--color-grid)_1px,transparent_1px),linear-gradient(90deg,var(--color-grid)_1px,transparent_1px)] bg-[length:80px_80px] print:hidden"
    >
      {BLOBS.map(([bg, pos, timing]) => (
        <div
          key={pos}
          className={`absolute animate-drift rounded-full opacity-60 blur-[80px] ${bg} ${pos} ${timing}`}
        />
      ))}
    </div>
  )
}

/** Floating serif formulas (prototype hero / auth backdrop). Hidden below the desktop breakpoint. */
export function Equations({
  items,
  className,
}: {
  items: readonly (readonly [string, string])[]
  className?: string
}) {
  return items.map(([x, pos], i) => (
    <div
      key={x}
      aria-hidden
      className={`pointer-events-none absolute hidden animate-float font-serif text-ink/60 italic lg:block dark:text-[rgb(52_211_153/0.55)] dark:[text-shadow:0_0_12px_rgb(16_185_129/0.5)] ${pos} ${className ?? ''}`}
      style={{ animationDuration: `${5 + i}s`, animationDelay: `${i * 0.4}s` }}
    >
      {x}
    </div>
  ))
}
