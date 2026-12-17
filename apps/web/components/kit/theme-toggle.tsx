'use client'

import { useTranslations } from 'next-intl'
import { useSyncExternalStore } from 'react'
import { Icon } from '@/components/ui/icon'

// The class on <html> is the source of truth (set before paint by the script in [locale]/layout.tsx).
const listeners = new Set<() => void>()
function subscribe(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
const isDark = () => document.documentElement.classList.contains('dark')

export function setTheme(dark: boolean) {
  document.documentElement.classList.toggle('dark', dark)
  try {
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  } catch {}
  listeners.forEach((l) => l())
}

export function useDarkTheme() {
  return useSyncExternalStore(subscribe, isDark, () => false)
}

/** Prototype `themeSw`: round sun / moon button. */
export function ThemeToggle({ className }: { className?: string }) {
  const t = useTranslations('common')
  const dark = useDarkTheme()
  return (
    <button
      type="button"
      onClick={() => setTheme(!dark)}
      aria-label={dark ? t('lightMode') : t('darkMode')}
      title={dark ? t('lightMode') : t('darkMode')}
      className={`inline-flex size-[34px] shrink-0 items-center justify-center rounded-full border border-line bg-chip text-ink hover:shadow-[0_4px_12px_rgb(15_23_42/0.1)] ${className ?? ''}`}
    >
      <span key={String(dark)} className="inline-flex animate-pop">
        <Icon name={dark ? 'sun' : 'moon'} size={16} />
      </span>
    </button>
  )
}
