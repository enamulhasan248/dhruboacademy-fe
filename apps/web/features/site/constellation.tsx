'use client'

import { motion, useMotionValueEvent, useScroll, useTransform } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useStill } from './sky'

/** Where each star sits between the two columns, in percent of the channel; never quite regular, like real ones. */
const ACROSS = [22, 84, 8, 70, 30, 92, 14, 78]

/** Points joined into a constellation as the visitor scrolls: a star lights when the line reaches it. */
export function Constellation({ items }: { items: { key: number; body: ReactNode }[] }) {
  const box = useRef<HTMLOListElement>(null)
  const still = useStill()
  const [path, setPath] = useState('')
  const [lit, setLit] = useState(0)
  const { scrollYProgress } = useScroll({ target: box, offset: ['start 70%', 'end 75%'] })
  const drawn = useTransform(scrollYProgress, (p) => (still ? 1 : p))
  const light = (p: number) => setLit(Math.floor(p * (items.length - 1) + 0.04) + 1)
  useMotionValueEvent(drawn, 'change', light)

  useEffect(() => {
    const el = box.current!
    const measure = () => {
      const o = el.getBoundingClientRect()
      const at = [...el.querySelectorAll('[data-star]')].map((s) => {
        const r = s.getBoundingClientRect()
        return `${(r.x + r.width / 2 - o.x).toFixed(1)} ${(r.y + r.height / 2 - o.y).toFixed(1)}`
      })
      setPath(`M${at.join('L')}`)
    }
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <ol ref={box} className="constellation">
      <svg aria-hidden className="absolute inset-0 size-full overflow-visible">
        <path d={path} />
        <motion.path d={path} className="drawn" style={{ pathLength: drawn }} />
      </svg>
      {items.map((x, i) => (
        <li key={x.key}>
          <span className="channel" aria-hidden>
            <i
              data-star
              data-lit={still || i < lit || undefined}
              style={{ '--x': `${ACROSS[i % ACROSS.length]}%` } as React.CSSProperties}
            />
          </span>
          <div>{x.body}</div>
        </li>
      ))}
    </ol>
  )
}
