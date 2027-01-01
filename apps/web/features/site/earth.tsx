'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { PauseButton } from '@/components/kit/pause-button'
import { FRAG, VERT } from './earth-shader'
import { useStill } from './sky'

// Terra Dusk by Originkit (originkit.dev), with the settings picked there. The Earth from orbit: drag spins it, it
// turns to face the pointer, and the pointer carries the sun, so cities light up behind it. Here it starts over
// Bangladesh, stands in the page's own sky, and rests while out of sight.
// The pictures in public/earth are NASA's (Blue Marble, Black Marble) and three-globe's, made smaller.

const STARS = 5 // 0–10
const HOVER = 6.8 / 5 // how far it turns to face the pointer; 1 = about 11°
const SUN_ANGLE = (181 * Math.PI) / 180 // where the sun is until there is a pointer
const DAYLIGHT = 87 // % of the visible face
const SPEED = 9.4 / 5 // turns a minute
const ATMOSPHERE = [0x4f, 0x9b, 0xff].map((v) => (v / 255) ** 2.2)
const BANGLADESH = (90.4 * Math.PI) / 180 // longitude

const AXIAL_TILT = (23.44 * Math.PI) / 180
const CLOUD_DRIFT = 0.012 // clouds' slide against the ground, rad/s at SPEED 1
const CURSOR_SUN_Z = 0.55 // how far in front of the globe the pointer's sun sits
const MAX_PITCH = 1.1 // rad; past this the poles take over the view
const INERTIA_S = 0.9 // time constant of the coast after a fling
const PITCH_RETURN_S = 1.6 // drag tilt eases back to level over this
const HOVER_TURN = 0.2 // rad at HOVER 1, pointer at the frame's edge
const HOVER_SOFT = 1.4 // tanh knee: the turn eases off toward the edges
const HOVER_LIFT = 0.025 // the globe grows by this share while the pointer is on it
const HOVER_K = 60 // spring stiffness, 1/s²
const HOVER_C = 11 // spring damping, 1/s: one small overshoot, then still
const STAR_PARALLAX = 0.35 // star drift, in radii per radian of turn

const TAU = Math.PI * 2
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

type V3 = [number, number, number]
type M3 = [V3, V3, V3]
const mul = (a: M3, b: M3) =>
  a.map((row) =>
    [0, 1, 2].map((j) => row[0] * b[0][j]! + row[1] * b[1][j]! + row[2] * b[2][j]!),
  ) as M3
const apply = (m: M3, v: V3) => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]) as V3
const unit = (v: V3) => v.map((x) => x / (Math.hypot(...v) || 1)) as V3
const turned = (m: M3) => [0, 1, 2].map((c) => m.map((row) => row[c])) as M3
const rotX = (a: number): M3 => [
  [1, 0, 0],
  [0, Math.cos(a), -Math.sin(a)],
  [0, Math.sin(a), Math.cos(a)],
]
const rotY = (a: number): M3 => [
  [Math.cos(a), 0, Math.sin(a)],
  [0, 1, 0],
  [-Math.sin(a), 0, Math.cos(a)],
]
const rotZ = (a: number): M3 => [
  [Math.cos(a), -Math.sin(a), 0],
  [Math.sin(a), Math.cos(a), 0],
  [0, 0, 1],
]

/** Sampler in the shader, file in public/earth. All but the first hold one channel. */
const MAPS = [
  ['uDay', 'day'],
  ['uNight', 'lights'],
  ['uWater', 'water'],
  ['uRelief', 'relief'],
  ['uCloud', 'clouds'],
] as const

function makeGL(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { antialias: false, depth: false })
  if (!gl) return null
  gl.getExtension('OES_standard_derivatives')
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
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const pos = gl.getAttribLocation(prog, 'aPos')
  gl.enableVertexAttribArray(pos)
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0)
  const at = new Map<string, WebGLUniformLocation | null>()
  const u = (name: string) => {
    if (!at.has(name)) at.set(name, gl.getUniformLocation(prog, name))
    return at.get(name)!
  }
  return { gl, u }
}

/** The maps, decoded off the main thread and put on the graphics card. */
async function loadMaps({ gl, u }: NonNullable<ReturnType<typeof makeGL>>, signal: AbortSignal) {
  const maps = await Promise.all(
    MAPS.map(async ([, file]) => {
      const res = await fetch(`/earth/earth-${file}.webp`, { signal })
      if (!res.ok) throw new Error(`earth-${file}: ${res.status}`)
      return createImageBitmap(await res.blob())
    }),
  )
  if (signal.aborted) return
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic')
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  maps.forEach((map, i) => {
    const format = i ? gl.LUMINANCE : gl.RGB
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D, 0, format, format, gl.UNSIGNED_BYTE, map)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8)
    gl.uniform1i(u(MAPS[i]![0]), i)
    map.close()
  })
}

/** Runs the globe in `root` until the returned function is called. `live` is read every frame. */
function run(root: HTMLElement, live: { still: boolean; paused: boolean }) {
  const canvas = document.createElement('canvas')
  const made = makeGL(canvas)
  if (!made) return
  const { gl, u } = made
  root.append(canvas)

  let [W, H, R, dpr] = [0, 0, 1, 1]
  const ro = new ResizeObserver(() => {
    W = root.offsetWidth
    H = root.offsetHeight
    R = root.parentElement!.offsetWidth / 2
    dpr = Math.min(2, devicePixelRatio)
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
  })
  ro.observe(root)

  // ---- pointer ----
  let [px, py, over] = [0, 0, false]
  let [dragId, lastX, lastY, lastT] = [-1, 0, 0, 0]
  let [yaw, pitch, vYaw, vPitch] = [-BANGLADESH, 0, 0, 0]
  const off = new AbortController()
  const on = (types: string[], fn: (e: PointerEvent) => void) =>
    types.forEach((type) =>
      root.addEventListener(type, (e) => fn(e as PointerEvent), { signal: off.signal }),
    )
  const place = (e: PointerEvent) => {
    const b = root.getBoundingClientRect()
    px = e.clientX - b.left
    py = e.clientY - b.top
    over = true
  }
  on(['pointermove', 'pointerenter'], (e) => {
    place(e)
    if (e.pointerId !== dragId) return
    const now = performance.now()
    const dt = Math.max(0.001, (now - lastT) / 1000)
    // 1:1 under the finger: a drag of one radius turns the globe one radian.
    const [dYaw, dPitch] = [(px - lastX) / R, (py - lastY) / R]
    yaw += dYaw
    pitch = clamp(pitch + dPitch, -MAX_PITCH, MAX_PITCH)
    // Smoothed, so the coast matches the last stretch of the drag.
    vYaw += (dYaw / dt - vYaw) * 0.4
    vPitch += (dPitch / dt - vPitch) * 0.4
    ;[lastX, lastY, lastT] = [px, py, now]
  })
  on(['pointerleave'], () => {
    if (dragId < 0) over = false
  })
  on(['pointerdown'], (e) => {
    place(e)
    if (dragId >= 0 || e.button !== 0 || Math.hypot(px - W / 2, py - H / 2) > R * 1.15) return
    ;[dragId, lastX, lastY, lastT] = [e.pointerId, px, py, performance.now()]
    vYaw = vPitch = 0
    root.setPointerCapture(e.pointerId)
  })
  on(['pointerup', 'pointercancel'], (e) => {
    if (e.pointerId !== dragId) return
    dragId = -1
    // Held still before letting go: no fling.
    if (performance.now() - lastT > 80) vYaw = vPitch = 0
    if (e.type === 'pointercancel') over = false
  })

  // ---- frame ----
  let [last, time, cloudRot, raf] = [0, 0, 0, 0]
  // Springs: turn right, turn up (rad), lift (0–1); each is [value, speed].
  type Spring = [number, number]
  const right: Spring = [0, 0]
  const up: Spring = [0, 0]
  const lift: Spring = [0, 0]
  const spring = (s: Spring, to: number, dt: number) => {
    const steps = Math.ceil(dt * 120)
    for (let i = 0; i < steps; i++) {
      s[1] += ((HOVER_K * (to - s[0]) - HOVER_C * s[1]) * dt) / steps
      s[0] += (s[1] * dt) / steps
    }
  }
  const soft = (v: number) => Math.tanh(HOVER_SOFT * clamp(v, -1.5, 1.5)) / Math.tanh(HOVER_SOFT)
  // The lit share of a sphere's visible face is (1 + sin elevation) / 2, so daylight is the sun's depth.
  const depth = clamp(DAYLIGHT / 50 - 1, -0.98, 1)
  const flat = Math.sqrt(1 - depth * depth)
  const rest: V3 = [Math.cos(SUN_ANGLE) * flat, Math.sin(SUN_ANGLE) * flat, depth]
  let sun = rest

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0
    last = now
    if (W < 2) return
    const { still, paused } = live
    const go = still || paused ? 0 : 1
    const dragging = dragId >= 0
    const [cx, cy] = [W / 2, H / 2]
    time += dt * go
    cloudRot += dt * SPEED * CLOUD_DRIFT * go

    if (!dragging) {
      if (still) vYaw = vPitch = 0
      yaw += ((TAU * SPEED * go) / 60 + vYaw) * dt
      pitch = clamp(pitch + vPitch * dt, -MAX_PITCH, MAX_PITCH) * Math.exp(-dt / PITCH_RETURN_S)
      vYaw *= Math.exp(-dt / INERTIA_S)
      vPitch *= Math.exp(-dt / INERTIA_S)
      // While the globe is in the hand the view holds, so grabbing it never jerks.
      const near = over && !still
      spring(right, near ? soft((px - cx) / cx) * HOVER_TURN * HOVER : 0, dt)
      spring(up, near ? -soft((py - cy) / cy) * HOVER_TURN * HOVER : 0, dt)
      spring(lift, near && Math.hypot(px - cx, py - cy) < R * 1.1 ? 1 : 0, dt)
    }
    // A camera orbit, not a spin: surface, sunlight, air and stars turn together.
    const view = mul(rotY(right[0]), rotX(-up[0]))
    const globe = mul(mul(mul(rotY(-yaw), rotX(-pitch)), rotZ(-AXIAL_TILT)), turned(view))

    // Placed at the pointer as seen, then taken back into the world the orbit turns.
    const to = over
      ? unit(
          apply(turned(view), [
            clamp((px - cx) / R, -2.5, 2.5),
            clamp((cy - py) / R, -2.5, 2.5),
            CURSOR_SUN_Z,
          ]),
        )
      : rest
    const k = 1 - Math.exp(-dt / 0.35)
    sun = sun.map((v, i) => v + (to[i]! - v) * k) as V3

    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform2f(u('uCenter'), canvas.width / 2, canvas.height / 2)
    gl.uniform1f(u('uRadius'), R * (1 + HOVER_LIFT * lift[0]) * dpr)
    gl.uniform1f(u('uDpr'), dpr)
    gl.uniformMatrix3fv(u('uRot'), false, turned(globe).flat())
    gl.uniform1f(u('uCloudRot'), cloudRot)
    gl.uniform3fv(u('uLight'), apply(view, unit(sun)))
    gl.uniform3fv(u('uAtmo'), ATMOSPHERE)
    gl.uniform1f(u('uStars'), STARS / 10)
    gl.uniform1f(u('uTime'), time)
    gl.uniform2f(
      u('uStarShift'),
      right[0] * R * dpr * STAR_PARALLAX,
      up[0] * R * dpr * STAR_PARALLAX,
    )
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    // The first frame is drawn: change over from the still picture.
    root.dataset.live = ''
  }

  // Loads when it is nearly in view, and draws only while it is.
  let maps: Promise<void> | undefined
  let shown = false
  const io = new IntersectionObserver(
    ([e]) => {
      shown = e!.isIntersecting
      cancelAnimationFrame(raf)
      if (!shown) return
      maps ??= loadMaps(made, off.signal)
      maps.then(
        () => {
          cancelAnimationFrame(raf)
          last = 0
          if (shown && !off.signal.aborted) raf = requestAnimationFrame(frame)
        },
        () => {}, // the still picture stays
      )
    },
    { rootMargin: '200px' },
  )
  io.observe(root)
  const stop = () => {
    off.abort()
    io.disconnect()
    ro.disconnect()
    cancelAnimationFrame(raf)
    delete root.dataset.live
    canvas.remove()
  }
  // Phones take the graphics card away from pages in the background: back to the still picture.
  canvas.addEventListener('webglcontextlost', stop)
  return () => {
    stop()
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}

/** The Earth in the page. Until it runs, or where it cannot, a still picture of the same view. */
export function Earth({ alt }: { alt: string }) {
  const t = useTranslations('static.about')
  const still = useStill()
  const [paused, setPaused] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const live = useRef({ still, paused })
  useEffect(() => {
    Object.assign(live.current, { still, paused })
  }, [still, paused])
  useEffect(() => run(root.current!, live.current), [])
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="earth">
        <div ref={root}>
          {/* eslint-disable-next-line @next/next/no-img-element -- static picture, already small */}
          <img src="/art/earth.webp" alt={alt} draggable={false} />
        </div>
      </div>
      <PauseButton
        paused={paused}
        onToggle={() => setPaused(!paused)}
        pause={t('pause')}
        play={t('play')}
      />
    </div>
  )
}
