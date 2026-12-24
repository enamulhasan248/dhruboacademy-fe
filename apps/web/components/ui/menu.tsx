'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { usePathname } from '@/i18n/navigation'

/** Disclosure dropdown: button + panel; closes on outside click, Escape and navigation. */
export function Menu({
  trigger,
  label,
  children,
  align = 'right',
  width = 'w-[220px]',
}: {
  trigger: ReactNode
  label: string
  children: ReactNode
  align?: 'left' | 'right'
  width?: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const id = useId()
  const pathname = usePathname()
  const [lastPath, setLastPath] = useState(pathname)
  if (pathname !== lastPath) {
    setLastPath(pathname)
    setOpen(false)
  }
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 p-1"
      >
        {trigger}
      </button>
      {open && (
        <div
          id={id}
          className={`absolute top-12 z-50 animate-pop rounded-[18px] border border-glass-edge bg-glass-hover p-1.5 shadow-lift backdrop-blur-xl ${width} ${align === 'right' ? 'right-0 origin-top-right' : 'left-0 origin-top-left'}`}
          onClick={(e) => (e.target as HTMLElement).closest('a,button') && setOpen(false)}
        >
          {children}
        </div>
      )}
    </div>
  )
}

export const menuItemClass =
  'block w-full rounded-[9px] px-3 py-2.5 text-left text-sm font-medium hover:bg-hover'
