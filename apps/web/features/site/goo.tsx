'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { outline } from './goo-pill'
import { FRAG, POINTS, SPIKES, STRANDS, VERT } from './goo-shader'
import { useStill } from './sky'

// Venom Button by Originkit (originkit.dev), with the settings picked there, in the site's button colour. The button is
// liquid: it swells toward a pointer that comes near, feels about for it, lunges and holds on, then snaps back with a
// wobble. Here it wraps a link that stays a link, distances suit a button half that size, and it rests when left alone.

// Distances from the edge of the button, px.
const SENSE = 200 // it notices the pointer
const REACH = 100 // it grabs it
const RELEASE = 155 // it lets go
/** Room round the button for all that; `.goo canvas` has the same. */
const ROOM = 210
const LUNGE_S = 0.3
const LINGER_MS = 1700 // how long it holds on after a finger lifts
const PRESSED = 0.96
const GRAVITY = 260
const SWAY = 14
const PULSE = 0.24
const DART = 0.28
const COIL = 13 // px
const COIL_TURN = (468 * Math.PI) / 180
const RECOIL = 90
/** The strands gather round the tip of the pointer, one to each of these. */
const GRIPS = [
  [0, 0],
  [5, 7],
  [-4, 6],
  [8, 13],
  [-2, 12],
  [3, 3],
  [6, 18],
] as const

interface Strand {
  x: Float32Array
  y: Float32Array
  px: Float32Array
  py: Float32Array
  /** Its place among the others, -1 to 1, and where it leaves the button. */
  spread: number
  s: number
  slack: number
  width: number
  grip: readonly [number, number]
  reach: number
  /** Its tip. */
  ex: number
  ey: number
  follow: number
  seg: number
  phase: number
  /** A fine thread, not part of the liquid. */
  hair: boolean
}

function makeGL(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { antialias: false, depth: false })
  if (!gl) return null
  const prog = gl.createProgram()
  for (const [type, src] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ] as const) {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    gl.attachShader(prog, s)
  }
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null
  gl.useProgram(prog)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  const pos = gl.getAttribLocation(prog, 'a')
  gl.enableVertexAttribArray(pos)
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0)
  const at = new Map<string, WebGLUniformLocation | null>()
  const u = (name: string) => {
    if (!at.has(name)) at.set(name, gl.getUniformLocation(prog, name))
    return at.get(name)!
  }
  return { gl, u }
}

/** Turns the link in `root` to liquid until the returned function is called. Without WebGL it stays as it is. */
function run(root: HTMLElement) {
  const link = root.firstElementChild as HTMLElement
  const canvas = document.createElement('canvas')
  const threads = document.createElement('canvas')
  const c2 = threads.getContext('2d')
  const made = makeGL(canvas)
  if (!made || !c2) return
  const { gl, u } = made
  canvas.ariaHidden = threads.ariaHidden = 'true'
  canvas.style.color = 'var(--color-cta)'
  root.append(canvas, threads)
  const colour = getComputedStyle(canvas).color
  const [red = 0, green = 0, blue = 0] = (colour.match(/[\d.]+/g) ?? []).map((v) => +v / 255)
  gl.uniform3f(u('uBase'), red, green, blue)

  const points = new Float32Array(STRANDS * POINTS * 4)
  const boxes = new Float32Array(STRANDS * 4)
  const spikeAt = new Float32Array(SPIKES * 4)
  const spikeR = new Float32Array(SPIKES * 4)

  let [W, H, dpr, raf, prev] = [0, 0, 1, 0, 0]
  // The liquid's sharpness, a share of the screen's: it steps down when frames run slow.
  let [sharp, slow, slowN] = [1, 16, 0]
  const fit = () => {
    W = root.offsetWidth + ROOM * 2
    H = root.offsetHeight + ROOM * 2
    dpr = Math.min(2, devicePixelRatio)
    threads.width = Math.round(W * dpr)
    threads.height = Math.round(H * dpr)
    canvas.width = Math.round(W * dpr * sharp)
    canvas.height = Math.round(H * dpr * sharp)
    gl.viewport(0, 0, canvas.width, canvas.height)
  }

  // ---- pointer, in window px, so that it stays put while the page scrolls ----
  let [mx, my, here, until] = [0, 0, false, Infinity]
  let [pressed, press, pressV] = [false, 1, 0]
  const wake = () => {
    if (raf) return
    prev = performance.now()
    raf = requestAnimationFrame(frame)
  }
  const off = new AbortController()
  const on = (target: EventTarget, types: string[], fn: (e: PointerEvent) => void) =>
    types.forEach((type) =>
      target.addEventListener(type, (e) => fn(e as PointerEvent), {
        signal: off.signal,
        passive: true,
      }),
    )
  on(window, ['pointermove', 'pointerdown'], (e) => {
    if (!e.isPrimary) return
    ;[mx, my, here, until] = [e.clientX, e.clientY, true, Infinity]
    if (raf) return
    const b = root.getBoundingClientRect()
    const dx = Math.max(b.left - mx, mx - b.right, 0)
    const dy = Math.max(b.top - my, my - b.bottom, 0)
    if (Math.hypot(dx, dy) < SENSE) wake()
  })
  on(link, ['pointerdown'], () => {
    pressed = true
    wake()
  })
  on(window, ['pointerup', 'pointercancel'], (e) => {
    pressed = false
    if (e.pointerType === 'mouse') return
    // Cancelled: the browser took the finger to scroll the page, so let go at once.
    if (e.type === 'pointercancel') here = false
    else until = performance.now() + LINGER_MS
  })
  on(document.documentElement, ['pointerleave'], (e) => {
    if (e.pointerType === 'mouse') here = false
  })

  // ---- the liquid ----
  // idle, seek (it feels about for the pointer), grow (it lunges), hold, snap
  let mode: 'idle' | 'seek' | 'grow' | 'hold' | 'snap' = 'idle'
  let [torn, grow, seekF, lean, time] = [false, 0, 0, 0, 0]
  let list: Strand[] = []
  let webs: { a: Strand; b: Strand; i: number; j: number; kink: number }[] = []
  let spikes: { s: number; tilt: number; len: number; age: number; life: number }[] = []
  // The swelling is a loose spring, so the button wobbles when the strands let go.
  let [mound, moundV, moundS] = [0, 0, 0]
  let moundDir = { x: 0, y: 1 }

  const spawn = (s: number, root: { x: number; y: number }) => {
    const total = STRANDS * 2 - 1
    list = Array.from({ length: total }, (_, k) => {
      const hair = k % 2 === 1
      const i = k >> 1
      const [a, b] = [GRIPS[i]!, GRIPS[(i + 1) % GRIPS.length]!]
      const full = (v: number) => new Float32Array(POINTS).fill(v)
      return {
        x: full(root.x),
        y: full(root.y),
        px: full(root.x),
        py: full(root.y),
        spread: (k / (total - 1)) * 2 - 1 + (Math.random() - 0.5) * 0.15,
        s,
        slack: 1.02 + Math.random() * (hair ? 0.2 : 0.12),
        width: hair ? 0.5 : 0.8 + Math.random() * 0.45,
        // Each strand has its own place to hold, each hair one between two of them.
        grip: hair ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : a,
        reach: hair ? 0.35 : 0.55 + Math.random() * 0.4,
        ex: root.x,
        ey: root.y,
        follow: 9 + Math.random() * 8,
        seg: 0,
        phase: Math.random() * 10,
        hair,
      }
    })
    webs = list.slice(1).flatMap((b, k) =>
      Array.from({ length: 1 + Math.floor(Math.random() * 2) }, () => {
        const i = 3 + Math.floor(Math.random() * (POINTS - 5))
        const j = Math.max(2, Math.min(POINTS - 2, i + Math.round((Math.random() - 0.5) * 3)))
        return { a: list[k]!, b, i, j, kink: (Math.random() - 0.5) * 5 }
      }),
    )
    grow = 0
    mode = 'seek'
  }

  const snap = (tear: boolean) => {
    mode = 'snap'
    torn = tear
    if (!tear) return
    moundV -= RECOIL
    const seen = new Set<number>()
    for (const st of list) {
      const key = Math.round(st.s / 8)
      if (st.hair || seen.has(key) || spikes.length >= SPIKES) continue
      seen.add(key)
      spikes.push({
        s: st.s,
        tilt: (Math.random() - 0.5) * 0.8,
        len: 10 + Math.random() * 16,
        age: 0,
        life: 1.1 + Math.random() * 0.6,
      })
    }
  }

  /** One strand, one frame: a rope of points with heavy damping. Returns whether it is still out. */
  const move = (
    st: Strand,
    from: ReturnType<ReturnType<typeof outline>['at']>,
    dt: number,
    hx: number,
    hy: number,
  ) => {
    const { x, y, px, py } = st
    const last = POINTS - 1
    const [rx, ry] = [from.x - from.nx * 3, from.y - from.ny * 3]
    const [gx, gy] = [hx + st.grip[0], hy + st.grip[1]]
    const held = mode !== 'snap'
    if (mode === 'seek') {
      // Part of the way there, swaying; now and then it darts a little further, as if testing the air.
      const far = Math.hypot(gx - rx, gy - ry) || 1
      const [ux, uy] = [(gx - rx) / far, (gy - ry) / far]
      const ease = seekF * seekF * (3 - 2 * seekF)
      const dart = Math.max(0, Math.sin(time * 1.9 + st.phase * 3.1)) ** 10 * DART
      const len = Math.max(3, far * st.reach * 0.85 * ease * (1 + dart))
      const sway =
        Math.sin(time * 2.7 + st.phase) * (3 + 9 * ease) +
        Math.sin(time * 5.3 + st.phase * 2) * 2 * ease
      const k = 1 - Math.exp(-dt * 6)
      st.ex += (rx + ux * len - uy * sway - st.ex) * k
      st.ey += (ry + uy * len + ux * sway - st.ey) * k
      st.seg = (Math.hypot(st.ex - rx, st.ey - ry) * (st.slack + 0.06)) / last
    } else if (held) {
      // It coils in round the pointer, then trails it like syrup.
      const coil = mode === 'grow' ? (1 - grow) ** 1.6 * COIL * (st.hair ? 0.54 : 1) : 0
      const a = st.phase + grow * COIL_TURN
      const k = 1 - Math.exp(-dt * (mode === 'grow' ? 20 + st.follow : st.follow * 1.4))
      st.ex += (gx + Math.cos(a) * coil - st.ex) * k
      st.ey += (gy + Math.sin(a) * coil * 0.8 - st.ey) * k
      st.seg = (Math.hypot(st.ex - rx, st.ey - ry) * st.slack) / last
    } else st.seg *= Math.exp(-dt * 5.5)

    const damp = held ? 0.92 : 0.86
    for (let i = 1; i < POINTS; i++) {
      const [vx, vy] = [(x[i]! - px[i]!) * damp, (y[i]! - py[i]!) * damp]
      px[i] = x[i]!
      py[i] = y[i]!
      const mid = Math.sin((i / last) * Math.PI) * SWAY
      x[i]! += vx + Math.sin(time * 1.6 + st.phase + i * 0.55) * mid * dt * dt
      y[i]! += vy + (GRAVITY + Math.cos(time * 1.3 + st.phase * 1.3 + i * 0.45) * mid) * dt * dt
    }
    x[0] = px[0] = rx
    y[0] = py[0] = ry
    if (held) {
      x[last] = st.ex
      y[last] = st.ey
    }
    const len = Math.max(0.01, st.seg)
    for (let pass = 0; pass < 14; pass++)
      for (let i = 0; i < last; i++) {
        const [dx, dy] = [x[i + 1]! - x[i]!, y[i + 1]! - y[i]!]
        const d = Math.hypot(dx, dy) || 0.0001
        const pull = (d - len) / d
        // The ends that are held do not give; the point next to one takes it all.
        const a = i === 0 ? 0 : held && i + 1 === last ? 1 : 0.5
        const b = held && i + 1 === last ? 0 : 1 - a
        x[i]! += dx * pull * a
        y[i]! += dy * pull * a
        x[i + 1]! -= dx * pull * b
        y[i + 1]! -= dy * pull * b
      }
    // A little stiffness, so it curves instead of folding.
    for (let pass = 0; pass < 2; pass++)
      for (let i = 1; i < last; i++) {
        x[i]! += ((x[i - 1]! + x[i + 1]!) / 2 - x[i]!) * 0.22
        y[i]! += ((y[i - 1]! + y[i + 1]!) / 2 - y[i]!) * 0.22
      }
    return st.seg * last > 1.5
  }

  function frame(now: number) {
    const ms = Math.max(0, now - prev)
    const dt = Math.min(0.033, ms / 1000)
    prev = now
    time += dt

    for (let i = 0; i < 4; i++) {
      pressV += ((420 * ((pressed ? PRESSED : 1) - press) - 18 * pressV) * dt) / 4
      press += (pressV * dt) / 4
    }
    if (!pressed && Math.abs(press - 1) < 1e-4 && Math.abs(pressV) < 1e-3) [press, pressV] = [1, 0]
    link.style.transform = press === 1 ? '' : `scale(${press})`
    const [w, h] = [(W - ROOM * 2) * press, (H - ROOM * 2) * press]
    const pill = { x: (W - w) / 2, y: (H - h) / 2, w, h }
    const edge = outline(pill)

    if (now > until) here = false
    const b = root.getBoundingClientRect()
    const [hx, hy] = [mx - b.left + ROOM, my - b.top + ROOM]
    const near = edge.nearest(hx, hy)
    const D = here ? Math.max(0, near.dist) : Infinity
    const leanTo = here ? Math.max(-1, Math.min(1, (hx - W / 2) / (w * 1.5))) : 0
    lean += (leanTo - lean) * Math.min(1, dt * 4)

    if (mode === 'idle' && D < SENSE) spawn(near.s, edge.at(near.s))
    else if (mode === 'snap' && !torn && D < SENSE) mode = 'seek'
    else if (mode === 'seek' && D > SENSE + 25) snap(false)
    else if (mode === 'seek' && D < REACH) [mode, grow] = ['grow', 0]
    else if ((mode === 'grow' || mode === 'hold') && D > RELEASE) snap(true)
    const seeking = mode === 'seek'
    if (mode === 'grow') {
      grow = Math.min(1, grow + dt / LUNGE_S)
      if (grow === 1) mode = 'hold'
    }
    const holding = mode === 'grow' || mode === 'hold'
    // How hard it is reaching: nothing at the edge of its senses, everything when it can grab.
    const want = holding ? 1 : seeking ? Math.max(0, Math.min(1, (SENSE - D) / (SENSE - REACH))) : 0
    seekF += (want - seekF) * Math.min(1, dt * 5)
    const stretch = holding ? Math.min(1, D / RELEASE) : 0

    // ---- move ----
    const spread = Math.max(14, Math.min(w * 0.3, (here ? D : 0) * 0.4 + 14)) * (seeking ? 0.65 : 1)
    let out = false
    for (const st of list) {
      const turn = Math.min(1, dt * (mode === 'snap' ? 1.5 : 6))
      if (here) st.s += edge.between(st.s, near.s + st.spread * spread) * turn
      out = move(st, edge.at(st.s), dt, hx, hy) || out
    }
    if (mode === 'snap' && !out) [mode, list, webs] = ['idle', [], []]

    const swell = holding ? 5 + 16 * stretch : seeking ? 3 + 9 * seekF : 0
    moundV += ((swell - mound) * 150 - moundV * 9) * dt
    mound += moundV * dt
    if (holding || seeking) {
      moundS += edge.between(moundS, near.s) * Math.min(1, dt * 6)
      const e = edge.at(moundS)
      const far = Math.hypot(hx - e.x, hy - e.y) || 1
      moundDir = {
        x: e.nx * 0.55 + ((hx - e.x) / far) * 0.45,
        y: e.ny * 0.55 + ((hy - e.y) / far) * 0.45,
      }
    }
    for (const sp of spikes) sp.age += dt
    spikes = spikes.filter((sp) => sp.age < sp.life)

    // ---- draw ----
    const thin = 1 - 0.5 * stretch
    const mains = list.filter((st) => !st.hair)
    let [x0, y0, x1, y1] = [pill.x, pill.y, pill.x + w, pill.y + h]
    const cover = (ax: number, ay: number, bx: number, by: number) => {
      ;[x0, y0] = [Math.min(x0, ax), Math.min(y0, ay)]
      ;[x1, y1] = [Math.max(x1, bx), Math.max(y1, by)]
    }
    mains.forEach((st, k) => {
      const box = [Infinity, Infinity, -Infinity, -Infinity] as [number, number, number, number]
      for (let i = 0; i < POINTS; i++) {
        const f = i / (POINTS - 1)
        // Thick where it leaves the button, a fine thread at the pointer.
        let r = st.width * (3 - 1.9 * f) * thin * (seeking ? 0.55 + 0.45 * seekF : 1)
        if (holding) r *= 1 + PULSE * Math.sin(f * 9 - time * 6 + st.phase) * Math.sin(f * Math.PI)
        if (mode === 'snap') r *= 1.15
        r = Math.max(0.55, r)
        const [px, py] = [st.x[i]!, st.y[i]!]
        points.set([px, py, r, 1], (k * POINTS + i) * 4)
        box[0] = Math.min(box[0], px - r)
        box[1] = Math.min(box[1], py - r)
        box[2] = Math.max(box[2], px + r)
        box[3] = Math.max(box[3], py + r)
      }
      boxes.set(box, k * 4)
      cover(...box)
    })
    spikeR.fill(0)
    spikes.forEach((sp, k) => {
      const p = sp.age / sp.life
      const up =
        p < 0.15 ? 1 - (1 - p / 0.15) ** 3 : p > 0.45 ? Math.max(0, 1 - (p - 0.45) / 0.55) : 1
      const len = sp.len * (p > 0.45 ? up * up * (3 - 2 * up) : up)
      const e = edge.at(sp.s)
      const sway = Math.sin(sp.age * 14) * Math.exp(-sp.age * 3) * 0.35
      const a = Math.atan2(e.ny, e.nx) + sp.tilt + sway
      const [tx, ty] = [e.x + Math.cos(a) * len, e.y + Math.sin(a) * len]
      spikeAt.set([e.x - e.nx * 2, e.y - e.ny * 2, tx, ty], k * 4)
      spikeR.set([2.6 * Math.min(1, up + 0.2), len > 0.6 ? 1 : 0], k * 4)
      cover(tx, ty, tx, ty)
    })
    const m = edge.at(moundS)
    const mr = mound > 0.3 ? (9 + spread * 0.32) * Math.min(1, mound / 6) : 0

    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform2f(u('uRes'), canvas.width, canvas.height)
    gl.uniform1f(u('uDpr'), dpr * sharp)
    gl.uniform4f(u('uPill'), pill.x, pill.y, w, h)
    gl.uniform4fv(u('uPts'), points)
    gl.uniform4fv(u('uBox'), boxes)
    gl.uniform1f(u('uCount'), mains.length)
    gl.uniform4fv(u('uSpk'), spikeAt)
    gl.uniform4fv(u('uSpkR'), spikeR)
    const [tipX, tipY] = [m.x + moundDir.x * mound, m.y + moundDir.y * mound]
    gl.uniform4f(u('uMound'), m.x - m.nx * 6, m.y - m.ny * 6, tipX, tipY)
    gl.uniform2f(u('uMoundR'), mr, mr * 0.45)
    gl.uniform1f(u('uLean'), lean)
    // Only the box round the liquid is shaded.
    const X = (v: number) => (v / W) * 2 - 1
    const Y = (v: number) => 1 - (v / H) * 2
    const [l, t, r, d] = [X(x0 - 34), Y(y0 - 34), X(x1 + 34), Y(y1 + 34)]
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([l, t, r, t, l, d, r, d]), gl.DYNAMIC_DRAW)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    c2!.setTransform(dpr, 0, 0, dpr, 0, 0)
    c2!.clearRect(0, 0, W, H)
    c2!.strokeStyle = colour
    c2!.lineCap = c2!.lineJoin = 'round'
    if (holding || mode === 'snap') {
      c2!.globalAlpha = 0.9
      c2!.lineWidth = 0.7 * thin
      for (const { hair, x, y } of list) {
        if (!hair) continue
        c2!.beginPath()
        c2!.moveTo(x[0]!, y[0]!)
        for (let i = 1; i < POINTS - 1; i++)
          c2!.quadraticCurveTo(x[i]!, y[i]!, (x[i]! + x[i + 1]!) / 2, (y[i]! + y[i + 1]!) / 2)
        c2!.lineTo(x[POINTS - 1]!, y[POINTS - 1]!)
        c2!.stroke()
      }
    }
    if (mode === 'hold') {
      c2!.globalAlpha = 0.6
      c2!.lineWidth = 0.5
      for (const { a, b, i, j, kink } of webs) {
        c2!.beginPath()
        c2!.moveTo(a.x[i]!, a.y[i]!)
        c2!.lineTo((a.x[i]! + b.x[j]!) / 2 + kink, (a.y[i]! + b.y[j]!) / 2 - Math.abs(kink) * 0.4)
        c2!.lineTo(b.x[j]!, b.y[j]!)
        c2!.stroke()
      }
    }

    if (ms < 250) slow += (ms - slow) * 0.08
    if (++slowN > 45 && slow > 38 && dpr * sharp * 0.75 >= 0.8) {
      ;[sharp, slow, slowN] = [sharp * 0.75, 16, 0]
      fit()
    }
    // Nothing left to move: what is drawn stays until a pointer comes near again.
    const rest =
      mode === 'idle' &&
      !spikes.length &&
      !pressed &&
      press === 1 &&
      Math.abs(mound) + Math.abs(moundV) < 0.05 &&
      Math.abs(leanTo - lean) < 0.005
    raf = rest ? 0 : requestAnimationFrame(frame)
  }

  fit()
  const ro = new ResizeObserver(() => {
    fit()
    wake()
  })
  ro.observe(root)
  const stop = () => {
    cancelAnimationFrame(raf)
    ro.disconnect()
    off.abort()
    delete root.dataset.live
    link.style.transform = ''
    canvas.remove()
    threads.remove()
  }
  canvas.addEventListener('webglcontextlost', stop, { signal: off.signal })
  root.dataset.live = ''
  return () => {
    stop()
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}

/** Makes the link inside it liquid. With reduced motion, or without WebGL, it is the plain button. */
export function Goo({ children }: { children: ReactNode }) {
  const root = useRef<HTMLSpanElement>(null)
  const still = useStill()
  useEffect(() => (still ? undefined : run(root.current!)), [still])
  return (
    <span ref={root} className="goo">
      {children}
    </span>
  )
}
