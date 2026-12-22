"use client"

import { useEffect, useRef } from "react"

type Curve = [number, number, number, number, number, number, number, number]
type Stops = [number, string][]

function mountPaper(canvas: HTMLCanvasElement, frozen?: number) {
  const root = document.documentElement
  const motion = matchMedia("(prefers-reduced-motion: reduce)")
  const ctx = canvas.getContext("2d")
  const cycle = 48
  let time = ((frozen ?? 0) % cycle + cycle) % cycle
  let light = Number(root.dataset.theme === "light")
  let target = light
  let width = 0, height = 0, ratio = 1
  let visible = false, lost = !ctx, ready = false
  let request = 0, previous = 0

  function reveal() {
    if (ready) return
    ready = true
    canvas.style.transition = motion.matches ? "none" : "opacity 650ms ease-out"
    canvas.style.opacity = "1"
  }

  function fallback() {
    canvas.style.backgroundImage =
      "radial-gradient(ellipse 33% 52% at 0% 40%, #ffab542e, transparent)," +
      "radial-gradient(ellipse 34% 55% at 100% 57%, #4a92ff33, transparent)," +
      "radial-gradient(ellipse 26% 36% at 95% 32%, #39d6cd1c, transparent)"
    reveal()
  }

  // A small, stationary grain keeps the paper matte without sampling pixels per frame.
  function paperGrain() {
    const tile = document.createElement("canvas")
    tile.width = tile.height = 160
    const brush = tile.getContext("2d")
    if (!ctx || !brush) return null
    const pixels = brush.createImageData(160, 160)
    let seed = 123
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed = (1664525 * seed + 1013904223) >>> 0
      const value = seed >>> 31 ? 255 : 0
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value
      pixels.data[i + 3] = (seed >>> 24) % 10
    }
    brush.putImageData(pixels, 0, 0)
    return ctx.createPattern(tile, "repeat")
  }
  const grain = paperGrain()

  function draw(c: CanvasRenderingContext2D) {
    const phase = time * (2 * Math.PI / cycle)
    const phone = width < 700
    const reach = Math.min(width * 0.26, Math.max(width * 0.19, (width - 760) / 2))
    const scale = Math.max(0.84, reach / 340)
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    c.clearRect(0, 0, width, height)

    function gradient(x: number, y: number, u: number, v: number, stops: Stops) {
      const g = c.createLinearGradient(x, y, u, v)
      for (const [at, color] of stops) g.addColorStop(at, color)
      return g
    }

    function side(right: boolean) {
      const a = phase + (right ? 2.3 : 0)
      const drift = Math.sin(2 * a)
      const lift = Math.sin(3 * a + 0.8)
      const roll = Math.cos(2 * a - 0.4)
      const x = 232 + drift * 24, y = 200 + lift * 35
      const stretch = 1 + roll * 0.12
      c.save()
      if (right) {
        c.translate(width, height * (phone ? 0.79 : 0.90))
        c.scale(-1, -1)
      }
      if (phone) {
        const sx = Math.min(0.9, width / 665)
        c.translate(right ? -24 : width / 2 - 62 - 350 * sx, 0)
        c.scale(sx, 0.39 * height / 900)
      } else {
        c.translate(reach - 340 * scale, 0)
        c.scale(scale, height / 860)
        if (right) c.transform(1, -0.28, 0.11, 1, -38, -15)
        else c.transform(1, 0.11, -0.06, 1, 14, 0)
      }

      const ambient = c.createRadialGradient(55, 360, 10, 55, 360, 470)
      ambient.addColorStop(0, right ? "#799cdf3b" : "#ffc28638")
      ambient.addColorStop(1, right ? "#4a92ff00" : "#ffab5400")
      c.fillStyle = ambient
      c.fillRect(-440, -120, 1000, 980)

      // The three cubic sections share a turning edge. Their spacing opens and
      // closes with the roll, like strips cut from one sheet and curled together.
      function edge(t: number, section: number, leaf: number): Curve {
        const bend = Math.sin(t * Math.PI) * (16 + 8 * roll)
        const open = 0.55 + 0.45 * Math.sin(a * 3 + leaf * 0.48)
        const spread = leaf === 0 ? -10 * open : leaf === 1 ? 0 : 7 * open
        const tx = x + t * (54 + roll * 15) + spread
        const ty = y + t * 122 * stretch + spread * 1.6
        const bx = -75 + t * 139 + 20 * roll + spread
        const by = 315 + t * 38 + 16 * drift + spread
        if (section === 0) return [
          tx, ty, tx - 61, ty - 138, bx + 19, 88 + 134 * t + lift * 22 + spread, bx, by,
        ]
        if (section === 1) return [
          bx, by, bx - 24, 572 - 90 * t + 22 * drift,
          phone ? -125 : 184 + 145 * t, 654 - t * 62 + lift * 38, phone ? -275 : 296 + 166 * t + spread * 4, 990,
        ]
        return [
          tx, ty, tx + 62, ty + 138, 78 + 78 * t + 32 * roll,
          381 + t * 141 - 47 * drift + bend + spread * 1.5,
          -175, 419 + t * 199 + 54 * lift - bend * 2 + spread,
        ]
      }

      function band(lo: number, hi: number, front: boolean, leaf: number) {
        const p = new Path2D()
        const start = front ? 2 : 0, end = front ? 2 : 1
        const initial = edge(lo, start, leaf)
        p.moveTo(initial[0], initial[1])
        for (let i = start; i <= end; i++) {
          const v = edge(lo, i, leaf)
          p.bezierCurveTo(v[2], v[3], v[4], v[5], v[6], v[7])
        }
        const last = edge(hi, end, leaf)
        p.lineTo(last[6], last[7])
        for (let i = end; i >= start; i--) {
          const v = edge(hi, i, leaf)
          p.bezierCurveTo(v[4], v[5], v[2], v[3], v[0], v[1])
        }
        p.closePath()
        return p
      }

      const colors = right
        ? ["#1fe0d3", "#1a6dff", "#f8f5ef", "#ff8a1a", "#ffe03d"]
        : ["#ffe03d", "#ff8a1a", "#f8f5ef", "#1a6dff", "#1fe0d3"]
      const cuts = [0, 0.265, 0.65, 1]
      const ash = 144 + light * 99
      const paper = `rgb(${ash + 6} ${ash + 3} ${ash})`
      // The occlusion moves with the crossing, including when the ribbon flexes.
      const cross = edge(1, 2, 2)
      function point(u: number, axis: number) {
        const v = 1 - u
        return v ** 3 * cross[axis] + 3 * v * v * u * cross[axis + 2] +
          3 * v * u * u * cross[axis + 4] + u ** 3 * cross[axis + 6]
      }
      const cx = point(0.72, 0), cy = point(0.72, 1)
      const slope = (point(0.64, 1) - point(0.8, 1)) / (point(0.64, 0) - point(0.8, 0))
      const shadow = gradient(cx + slope * 110, cy - 110, cx - slope * 114, cy + 114, [
        [0, "#21172100"], [0.44, "#211721ac"], [0.5, "#231b24a8"], [0.58, "#231b2478"],
        [0.73, "#331f2635"], [0.88, "#301d260a"], [1, "#301d2600"],
      ])
      for (const front of [false, true]) {
        const shade = front
          ? gradient(-35, 340, x + 81, 310, [
            [0, "#48322750"], [0.32, "#50341603"], [0.65 + roll * 0.06, "#fffef653"],
            [0.82, "#64382508"], [0.94, "#411b1457"], [1, "#fff4df58"],
          ])
          : gradient(0, y - 100, 0, 785, [
            [0, "#fffdebba"], [0.14, "#fff9eb39"], [0.28, "#241e224d"],
            [0.43, "#1b141aa6"], [0.65, "#402d251c"], [0.84, "#fffaf281"], [1, "#fff4da22"],
          ])
        for (let i = 2; i >= 0; --i) {
          const strip = band(cuts[i], cuts[i + 1], front, i)
          c.fillStyle = front ? colors[i] : paper
          c.fill(strip)
          if (i === 2) {
            c.fillStyle = colors[3]
            c.fill(band(0.921, 1, front, i))
            c.fillStyle = colors[4]
            c.fill(band(0.971, 1, front, i))
          }
          c.fillStyle = shade
          c.fill(strip)
          if (!front) {
            c.fillStyle = shadow
            c.fill(strip)
          }
          if (grain) {
            c.fillStyle = grain
            c.fill(strip)
          }
          c.strokeStyle = "#36262347"
          c.lineWidth = 1.4
          c.stroke(strip)
          c.save()
          c.translate(0, right ? 0.85 : -0.85)
          c.strokeStyle = "#fffdf3ac"
          c.lineWidth = 1
          c.stroke(strip)
          c.restore()
        }
      }
      c.restore()
    }

    side(false)
    side(true)
    // Fade the returning ends into the page before they meet the copy.
    c.globalCompositeOperation = "destination-out"
    const mask = phone
      ? gradient(0, 0, 0, height, [[0, "transparent"], [0.13, "transparent"],
        [0.21, "#000"], [0.54, "#000"], [0.62, "transparent"], [1, "transparent"]])
      : gradient(0, 0, width, 0, [[0, "transparent"], [0.26, "transparent"],
        [0.41, "#000"], [0.59, "#000"], [0.74, "transparent"], [1, "transparent"]])
    c.fillStyle = mask
    c.fillRect(0, 0, width, height)
    c.globalCompositeOperation = "source-over"
    reveal()
  }

  function schedule() {
    if (!request && visible && !document.hidden && width && height && !lost)
      request = requestAnimationFrame(frame)
  }

  function frame(now: number) {
    request = 0
    const dt = previous ? Math.min((now - previous) / 1000, 0.08) : 0
    previous = now
    const animate = frozen === undefined && !motion.matches
    if (animate) time = (time + dt) % cycle
    light += Math.sign(target - light) * Math.min(Math.abs(target - light), dt / 0.6)
    if (ctx) {
      const w = Math.round(width * ratio), h = Math.round(height * ratio)
      if (canvas.width !== w) canvas.width = w
      if (canvas.height !== h) canvas.height = h
      draw(ctx)
    }
    if (animate || light !== target) schedule()
  }

  function sync() {
    cancelAnimationFrame(request)
    request = previous = 0
    target = Number(root.dataset.theme === "light")
    if (motion.matches) light = target
    if (lost) fallback()
    else schedule()
  }

  function onLoss() {
    lost = true
    sync()
  }

  function onRestore() {
    lost = !ctx
    canvas.style.backgroundImage = "none"
    sync()
  }

  const resize = new ResizeObserver(([entry]) => {
    width = entry.contentRect.width
    height = entry.contentRect.height
    ratio = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2600000 / (width * height)))
    sync()
  })
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  })
  const theme = new MutationObserver(sync)
  resize.observe(canvas)
  intersection.observe(canvas)
  theme.observe(root, { attributes: true, attributeFilter: ["data-theme"] })
  document.addEventListener("visibilitychange", sync)
  motion.addEventListener("change", sync)
  canvas.addEventListener("contextlost", onLoss)
  canvas.addEventListener("contextrestored", onRestore)
  sync()
  return () => {
    cancelAnimationFrame(request)
    resize.disconnect()
    intersection.disconnect()
    theme.disconnect()
    document.removeEventListener("visibilitychange", sync)
    motion.removeEventListener("change", sync)
    canvas.removeEventListener("contextlost", onLoss)
    canvas.removeEventListener("contextrestored", onRestore)
  }
}

/** Strips of cut paper that curl in from the edges behind the hero. Drawn by hand on a canvas, and still when motion is turned off. */
export function HeroBackground({ className }: { className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (canvas.current) return mountPaper(canvas.current)
  }, [])

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className={`absolute inset-0 pointer-events-none ${className ?? ""}`}
      style={{
        position: "absolute", inset: 0, width: "100%", height: "100%",
        pointerEvents: "none", opacity: 0,
        maskImage: "linear-gradient(transparent 2%, black 16%, black 73%, transparent 98%)",
      }}
    />
  )
}
