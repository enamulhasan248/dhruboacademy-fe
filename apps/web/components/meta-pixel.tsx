'use client'

import { useEffect } from 'react'
import { usePathname } from '@/i18n/navigation'
import { pixelEvent, pixelPageView, type PixelEventName, type PixelParams } from '@/lib/meta-pixel'

/** Mounted once in the root layout. */
export function MetaPixel({ id }: { id: string | null }) {
  const pathname = usePathname()
  useEffect(() => {
    pixelPageView(id)
  }, [id, pathname])
  return null
}

/** Sends one event when its page opens. */
export function PixelEvent({ name, params }: { name: PixelEventName; params: PixelParams }) {
  const key = JSON.stringify(params)
  useEffect(() => {
    pixelEvent(name, JSON.parse(key))
  }, [name, key])
  return null
}
