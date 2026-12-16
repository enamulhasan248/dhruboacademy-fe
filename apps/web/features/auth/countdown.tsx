'use client'

import { useEffect, useState } from 'react'

/** Seconds left until `until` (ms timestamp), ticking every second; 0 when passed. */
export function useCountdown(until: number | null) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!until) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [until])
  return until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0
}

export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** "Now" fixed at mount, for render-time expiry checks (render must stay pure). */
export function useMountTime() {
  return useState(() => Date.now())[0]
}
