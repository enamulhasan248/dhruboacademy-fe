'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Suspense, useState, type ReactNode } from 'react'
import { Toaster } from 'sonner'
import { AnalyticsTracker } from '@/lib/analytics'
import { isApiError } from '@/lib/api/errors'
import { SessionProvider } from '@/lib/auth/session'

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Retry network/5xx once; never retry a 4xx (a DB rule or permission answer won't change).
        retry: (count, e) => count < 1 && !(isApiError(e) && e.status >= 400 && e.status < 500),
        refetchOnWindowFocus: false,
      },
      mutations: { retry: false },
    },
  })
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(makeQueryClient)
  return (
    <QueryClientProvider client={client}>
      <SessionProvider>{children}</SessionProvider>
      <Suspense fallback={null}>
        <AnalyticsTracker />
      </Suspense>
      <Toaster
        position="bottom-center"
        // Every action confirms with a toast that stays 2 seconds (client update 2026-12-19).
        duration={2000}
        toastOptions={{
          unstyled: true,
          classNames: {
            toast:
              'flex w-full items-start gap-3 rounded-xl bg-[rgb(30_27_75/0.92)] px-[18px] py-3 text-[12px] font-medium text-[#fff] shadow-[0_12px_32px_rgb(30_27_75/0.3)] backdrop-blur-md sm:w-[356px]',
            error: 'bg-[rgb(136_19_55/0.94)]!',
            description: 'font-normal',
          },
        }}
      />
    </QueryClientProvider>
  )
}
