'use client'

import { createContext, useContext, type ReactNode } from 'react'
import type { SiteFacts } from '@/lib/api/types'

const Facts = createContext<SiteFacts | null>(null)

export function FactsProvider({
  value,
  children,
}: {
  value: SiteFacts | null
  children: ReactNode
}) {
  return <Facts value={value}>{children}</Facts>
}

/** Refund period and payment methods from the settings. null = not known: promise nothing. */
export const useFacts = () => useContext(Facts)

export const METHOD_NAMES: Record<SiteFacts['methods'][number], string> = {
  bkash: 'bKash',
  sslcommerz: 'SSLCommerz',
}
