'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { Button, TextLink } from '@/components/ui/button'

/** First-visit notice about the analytics cookie (Brief W1-29, NEW). Dismissal remembered in this browser. */
export function CookieNotice() {
  const t = useTranslations('cookie')
  const [show, setShow] = useState(false)
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only flag, read after hydration
      setShow(!localStorage.getItem('cookie-ok'))
    } catch {
      // storage blocked: don't nag
    }
  }, [])
  if (!show) return null
  return (
    <div
      role="region"
      aria-label={t('label')}
      className="fixed right-4 bottom-4 left-4 z-40 flex print:hidden flex-wrap items-center gap-3 animate-fade-in rounded-[18px] border border-glass-edge bg-white/90 p-4 text-sm shadow-dialog backdrop-blur-xl sm:left-auto sm:max-w-md"
    >
      <p className="min-w-48 flex-1">
        {t('body')} <TextLink href="/privacy">{t('more')}</TextLink>
      </p>
      <Button
        size="sm"
        variant="dark"
        onClick={() => {
          try {
            localStorage.setItem('cookie-ok', '1')
          } catch {}
          setShow(false)
        }}
      >
        {t('ok')}
      </Button>
    </div>
  )
}
