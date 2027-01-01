'use client'

import { useQueryClient } from '@tanstack/react-query'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { onAccessTokenChange, refreshSession, setAccessToken } from '@/lib/api/client'
import * as authApi from '@/lib/api/endpoints/auth'
import type { AuthTokens, AuthUser } from '@/lib/api/types'

export type SessionStatus = 'loading' | 'anonymous' | 'authenticated'

interface SessionValue {
  status: SessionStatus
  user: AuthUser | null
  login: (email: string, password: string) => Promise<AuthUser>
  /** Start a session from tokens the API already issued (register, change-password). */
  signIn: (tokens: AuthTokens) => void
  logout: () => Promise<void>
  /** Re-read the user after profile or password changes. */
  reload: () => Promise<void>
}

const SessionContext = createContext<SessionValue | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<AuthUser | null>(null)
  const [status, setStatus] = useState<SessionStatus>('loading')

  // Without a session there is nothing private to forget, and clearing would drop public data still loading:
  // its page then waits forever.
  const hadSession = useRef(false)
  const signedOut = useCallback(() => {
    setUser(null)
    setStatus('anonymous')
    if (hadSession.current) queryClient.clear()
    hadSession.current = false
  }, [queryClient])

  const reload = useCallback(async () => {
    const me = await authApi.getMe()
    setUser(me)
    setStatus('authenticated')
  }, [])

  // A failed silent refresh anywhere clears the token: treat it as signed out. Before the restore below, to see its token.
  useEffect(
    () =>
      onAccessTokenChange((token) => {
        if (token === null) signedOut()
        else hadSession.current = true
      }),
    [signedOut],
  )

  // Restore the session from the refresh cookie on first load (access token is memory-only).
  useEffect(() => {
    let cancelled = false
    refreshSession()
      .then((ok) => (ok ? reload() : signedOut()))
      .catch(() => !cancelled && signedOut())
    return () => {
      cancelled = true
    }
  }, [reload, signedOut])

  const signIn = useCallback(({ accessToken, user: u }: AuthTokens) => {
    setAccessToken(accessToken)
    setUser(u)
    setStatus('authenticated')
  }, [])

  const login = useCallback(
    async (email: string, password: string) => {
      const tokens = await authApi.login(email, password)
      signIn(tokens)
      return tokens.user
    },
    [signIn],
  )

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } finally {
      setAccessToken(null)
    }
  }, [])

  const value = useMemo(
    () => ({ status, user, login, signIn, logout, reload }),
    [status, user, login, signIn, logout, reload],
  )
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

const noSubscribe = () => () => {}
const LOADING = { user: null, status: 'loading' as const }

export function useSession() {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>')
  // A component hydrating after the session resolved (later Suspense boundary) must still render what the
  // server rendered, or React throws hydration error #418: report 'loading' until this one has hydrated.
  const hydrated = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  )
  return hydrated ? ctx : { ...ctx, ...LOADING }
}
