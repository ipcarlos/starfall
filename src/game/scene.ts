import { pilots, type Echo } from './flight.ts'
import { fields, ray } from './effects.ts'
import { Campaign, clamp, foeColor, K, isBoss, weapons } from './campaign.ts'
import { FlightPath } from './scenery.ts'
import { capsule, vessel, foe, satellite, pods } from './models.ts'
import { BALL, BLOCK, FLAME, HALO, RING, createPainter, type Painter } from './painter.ts'

const enemies = Array.from({ length: 41 }, (_, i) => foe(i))
const elites = Array.from({ length: 41 }, (_, i) => foe(i, true))
const drops = [0, 1, 2].map(capsule)
const starColors = [0x86aaff, 0x9de8ff, 0xd78dff, 0xb9c7ff, 0xffffff]

export class Scene {
  p: Painter
  scenery = new FlightPath()
  width = 0
  height = 0
  k = 1
  offset = 0
  dpr = 1
  auto = 1
  echo: Echo | null = null
  paint = 0
  reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  stars = Array.from({ length: 310 }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    speed: Math.random() * 0.054 + 0.018,
    color: starColors[i % 5],
    size: Math.random() * 1.7 + 0.55,
    phase: Math.random() * 7,
  }))
  constructor(canvas: HTMLCanvasElement) {
    this.p = createPainter(canvas)
    this.resize()
  }
  resize() {
    this.width = innerWidth
    this.height = innerHeight
    this.k = Math.min(this.width, this.height * 1.93) / 1000
    this.offset = (this.width - 1000 * this.k) / 2
    const cap = Math.sqrt(3_200_000 / (this.width * this.height))
    this.dpr = Math.max(0.56, Math.min(devicePixelRatio, 2, cap) * this.auto)
    this.p.resize(this.width, this.height, this.dpr)
  }
  preview(level: number, paint: number, rect: DOMRect, time: number, craft = 0) {
    const p = this.p
    p.begin()
    const t = this.reduced ? 0 : time
    const w = Math.min(rect.width * 0.87, rect.height * 1.09)
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height * 0.475
    p.model(
      vessel(level, paint, craft),
      x,
      y,
      w,
      -0.47,
      0.46 * Math.sin(t * 1.45),
      -0.36 + Math.sin(t * 0.85) * 0.12,
    )
    p.end()
  }
  render(g: Campaign) {
    const p = this.p
    p.begin()
    const k = this.k,
      ky = this.height / 720,
      u = k * g.scale
    this.scenery.update(g, this.reduced)
    const t = g.elapsed,
      shake = this.reduced ? 0 : g.shake
    const x0 = this.offset + Math.sin(t * 138) * shake * 16
    const y0 = Math.cos(t * 112) * shake * 16
    const px = x0 + g.x * k,
      py = y0 + g.y * ky
    const warp = this.reduced ? 0 : g.clock < 1 ? (1 - g.clock) * (g.wave === 0 ? 1 : 0.52) : 0
    const n = Math.min(this.stars.length, Math.floor(this.width / 4) + 110)
    for (let i = 0; i < n; i++) {
      const s = this.stars[i]
      const depth = s.speed * 6
      const x = s.x * this.width - (g.x - 500) * k * depth * 0.14,
        y = ((s.y + g.travel * (1.35 + depth * 10) * (this.reduced ? 0.4 : 1)) % 1) * this.height
      const a = 0.38 + Math.sin(s.phase + t * 2.7) * 0.23
      p.fx(BLOCK, x, y, s.size, s.size * (1 + depth * depth * 12 + warp * 28), s.color, a)
      if (i % 19 === 0) {
        p.fx(BLOCK, x, y, 1, 9, s.color, a * 0.85)
        p.fx(BLOCK, x, y, 9, 1, s.color, a * 0.85)
        p.fx(HALO, x, y, 25, 25, s.color, a * 0.65)
      }
    }
    fields(g, p, x0, y0, k, ky)
    if (this.echo) {
      const x = x0 + this.echo.x * k,
        y = y0 + this.echo.y * ky
      const color = 0xbc9bff,
        alpha = Math.min(0.76, Math.hypot(x - px, y - py) / (150 * u))
      for (const d of [-1, 1]) {
        ray(p, x, y - 28 * u, d * 26 * u, 44 * u, 2.4 * u, color, alpha)
        ray(p, x + d * 26 * u, y + 16 * u, -d * 26 * u, -12 * u, 2.4 * u, color, alpha)
        for (let i = 0; i < 5; i++)
          p.fx(BLOCK, x + d * 9 * u, y + (19 + i * 11) * u, 3 * u, 7 * u, color, alpha * (1 - i * 0.2))
      }
      p.fx(HALO, x, y, 68 * u, 61 * u, color, alpha * 0.62)
    }
    for (const beam of g.beams) {
      const x = x0 + beam.x * k,
        y = this.height / 2,
        fire = beam.time < 0.4
      p.fx(BLOCK, x, y, 62 * k, this.height, 0xff1e55, fire ? 0.75 : 0.11 + 0.065 * Math.sin(t * 44))
      if (fire) {
        p.fx(BLOCK, x, y, 32 * k, this.height, 0xffbab2, 0.98)
        p.fx(BLOCK, x, y, 12 * k, this.height, 0xfffcde, 1)
      } else {
        p.fx(BLOCK, x - 31 * k, y, 1.5, this.height, 0xff4664, 0.8)
        p.fx(BLOCK, x + 31 * k, y, 1.5, this.height, 0xff4664, 0.8)
        for (let i = 0; i < 18; i++)
          p.fx(BLOCK, x, (((i + t * 7) % 18) * this.height) / 18, 2, 10, 0xff6381, 0.8)
      }
    }
    for (const e of g.enemies) {
      if (e.y < -100) continue
      const boss = isBoss(e.kind)
      const x = x0 + e.x * k,
        y = y0 + e.y * ky
      const phase = e.col * 0.78 + t * 3.2
      const width = boss
        ? g.round
          ? 167
          : 218 + g.stage * 2
        : e.kind === K.Hunter
          ? 85
          : e.kind === K.Child
            ? 26
            : e.kind === K.Segment
              ? 34
              : e.kind === K.Turret
                ? 64
                : e.kind === K.Mother
                  ? 70
                  : 50
      const w = width * u * (e.elite ? 1.12 : 1)
      if (e.hidden) {
        p.fx(RING, x, y, w, w, 0x928ade, 0.22)
        continue
      }
      if (e.kind === K.Core) {
        const b = g.boss
        if (b) ray(p, x, y, x0 + b.x * k - x, y0 + b.y * ky - y, 3, 0x50faff, 0.7)
        p.fx(RING, x, y, w * 1.52, w * 1.52, 0xffdc54, 0.95)
      }
      if (boss && e.transformed && g.cores) p.fx(RING, x, y, w * 1.36, w * 0.95, 0x77edff, 0.48)
      if (e.elite) {
        p.fx(RING, x, y, w * 1.35, w * 1.35, 0xffd839, 0.62)
        p.fx(BLOCK, x, y - w * 0.63, w * 0.15, w * 0.15, 0xffe754, 1, 0.785)
      }
      if (e.kind === K.Guard || e.guard > 0) {
        const diameter = e.kind === K.Guard ? 230 * k : w * 1.3
        p.fx(RING, x, y, diameter, diameter, 0x52d3ff, 0.5)
      }
      if (e.channel > 0) {
        ray(p, x, y, (e.aimX - e.x) * k, (e.aimY - e.y) * ky, 2, 0xff4a5e, 0.9)
        p.fx(RING, x0 + e.aimX * k, y0 + e.aimY * ky, 35 * u, 35 * u, 0xff4f4f, 0.9)
      }
      if (e.kind === K.Hunter) {
        const bar = (w * e.hp) / e.max
        p.fx(BLOCK, x + (bar - w) / 2, y - w * 0.65, bar, 5, 0xff52bb, 1)
      }
      if (e.cargo) p.model(drops[e.cargo.kind], x, y + w * 0.51, w * 0.5, 0, 0, 0)
      if (e.kind === K.Kamikaze && e.dive) p.fx(RING, x, y, 124 * k, 124 * ky, 0xff4c27, 0.54)

      const rot = e.dive ? clamp(e.vx / 360, -0.68, 0.68) : Math.sin(phase) * 0.07
      const color = foeColor(e.kind)
      const flex = boss ? 0.04 * Math.sin(t * 4.4) : 0
      const hit = e.flash * (boss ? 2.45 : 8)
      p.model(
        e.kind === K.Hunter ? vessel(0, 0, 6) : (e.elite ? elites : enemies)[e.kind],
        x,
        y,
        w,
        0.16 + Math.sin(phase) * 0.12,
        0.24 * Math.cos(phase * 0.66),
        e.kind === K.Hunter ? Math.PI + rot : e.kind === K.Rock ? e.time * 1.3 : rot,
        hit,
        flex,
      )
      if (boss) {
        p.fx(HALO, x, y, w * 1.52, w * 0.9, color, 0.13)
        p.fx(HALO, x, y, 62 * u, 62 * u, color, 0.27 + 0.14 * Math.sin(t * 9))
        for (const d of [-1, 1]) {
          const hotX = x + d * w * 0.32,
            hotY = y + w * (0.13 - flex * 0.4 - d * rot * 0.32)
          p.fx(HALO, hotX, hotY, 40 * u, 40 * u, 0xff554b, 0.85)
          p.fx(BALL, hotX, hotY, 6 * u, 6 * u, 0xffdc5d)
          if (e.kind === 9 || e.kind === 19) {
            // A pair of independently orbiting energy rings surrounds Némesis.
            const a = t * 2.35 * d
            for (let j = 0; j < 7; j++) {
              const q = a - d * j * 0.08,
                rx = x + d * Math.cos(q) * w * 0.6,
                ry = y + d * Math.sin(q) * w * 0.27
              p.fx(BLOCK, rx, ry, (8 - j) * u, (8 - j) * u, color, 1 - j * 0.1, q)
            }
          }
        }
      } else if (e.dive && e.kind !== K.Rock) {
        p.fx(FLAME, x, y - w * 0.62, w * 0.32, w * 0.75, 0xff4645, 0.9, Math.PI + rot)
      }
    }
    for (const d of g.drops) {
      const x = x0 + d.x * k,
        y = y0 + d.y * ky
      const col = [0xffcf48, 0x5beaff, 0xff4578][d.kind]
      p.fx(HALO, x, y, 84 * u, 84 * u, col, 0.72)
      p.model(drops[d.kind], x, y, 33 * u, 0, 0.32 * Math.sin(t * 6), 0)
      const tier = d.tier ?? 0
      const rim = [col, 0x29caff, 0xd453ff, 0xffda23][tier]
      p.fx(RING, x, y, 51 * u, 51 * u, rim, 0.8)
      if (tier > 1) p.fx(RING, x, y, 65 * u, 65 * u, rim, 0.65)
    }
    if (g.phase !== 'lost') {
      const bank = clamp(g.vx / 1120, -0.55, 0.55)
      const width = (68 + Math.min(g.stage, 5) * 3) * (g.portrait ? 1.09 : 1) * u
      const hull = vessel(g.stage, this.paint, g.craft)
      const scale = width / hull.rows[0].length
      const f = g.flight
      const distress = f.distress === 'active'
      if (distress || f.distress === 'rescued') {
        const pilot = pilots[f.pilot],
          x = x0 + (distress ? f.beaconX : f.wingX) * k,
          y = y0 + (distress ? f.beaconY : f.wingY) * ky
        const hue = distress ? 0x4effbb : pilot.color
        p.model(
          vessel(0, 0, pilot.craft),
          x,
          y,
          (distress ? 48 : 38) * u,
          -0.28,
          distress ? Math.sin(t * 5) * 0.54 : bank,
          distress ? -0.21 : 0,
          0,
          0,
          -12,
        )
        p.fx(HALO, x, y, 108 * u, 108 * u, hue, 0.67)
        if (distress) {
          const a = this.reduced ? 0.42 : t % 1
          p.fx(RING, x, y, 94 * u, 94 * u, hue, 0.94)
          p.fx(RING, x, y, (100 + a * 43) * u, (100 + a * 43) * u, hue, 1 - a)
          for (let j = 0; j < 4; j++) {
            const angle = (j * Math.PI) / 2 + (this.reduced ? 0 : t * 1.6)
            p.fx(
              BLOCK,
              x + Math.cos(angle) * 49 * u,
              y + Math.sin(angle) * 49 * u,
              8 * u,
              8 * u,
              0xc0ffdf,
              0.94,
              angle,
            )
          }
        } else p.fx(FLAME, x, y + 22 * u, 8 * u, 21 * u, hue, 0.82)
      }
      if (f.jumps > 0 && f.cooldown > g.jumpDelay - 0.39) {
        const x = x0 + f.fromX * k,
          y = y0 + f.fromY * ky,
          dx = px - x,
          dy = py - y
        const a = 1 - (g.jumpDelay - f.cooldown) / 0.39
        ray(p, x, y, dx, dy, 27 * u, 0x2d99ff, a * 0.3)
        ray(p, x, y, dx, dy, 5 * u, 0x85ffff, a)
        p.fx(RING, px, py, 102 * u, 102 * u, 0x84fffc, a)
        if (!this.reduced)
          for (let j = 0; j < 13; j++) {
            const d = j / 13
            p.fx(
              BLOCK,
              x + dx * d + Math.sin(j * 13) * 15 * u,
              y + dy * d + Math.cos(j * 11) * 15 * u,
              5 * u,
              5 * u,
              0x62ffff,
              a * d,
              0.78,
            )
          }
      }
      for (let j = 0; j < f.stolen; j++) {
        const angle = t * 10 + (Math.PI * 2 * j) / f.stolen
        const x = px + Math.cos(angle) * 47 * u,
          y = py + Math.sin(angle) * 41 * u
        p.fx(BALL, x, y, 11 * u, 11 * u, 0xdfffff)
        p.fx(HALO, x, y, 37 * u, 37 * u, 0x03ebff, 0.97)
      }
      if (g.upgrades.has(18)) {
        const gx = x0 + g.ghostX * k,
          gy = y0 + g.ghostY * ky
        p.model(hull, gx, gy, width * 0.67, -0.23, -bank, 0, 0.26, 0, -80)
        p.fx(HALO, gx, gy, width, width, 0x895aff, 0.8)
      }
      for (const d of [-1, 1]) {
        const x = px + d * scale * 4.3,
          y = py + scale * (hull.rows.length * 0.37)
        const l =
          (g.turbo > 0 ? 51 : 31) *
          clamp(1 - g.vy / 1300, 0.56, 1.55) *
          u *
          (0.86 + 0.17 * Math.sin(t * 78 + d))
        p.fx(FLAME, x, y + l * 0.5, 11 * u, l, g.turbo > 0 ? 0xff880e : 0x00bfff, 0.98)
        p.fx(FLAME, x, y + l * 0.33, 5 * u, l * 0.7, 0xf3ffff)
        p.fx(HALO, x, y + l * 0.32, 41 * u, 49 * u, g.turbo > 0 ? 0xff7700 : 0x00ccff, 0.68)
        if (g.upgrades.has(29)) {
          const ax = px + d * Math.cos(t * 4) * 74 * k,
            ay = py + d * Math.sin(t * 4) * 57 * ky
          p.fx(BALL, ax, ay, 16 * u, 16 * u, 0x66faff, 0.95)
          p.fx(HALO, ax, ay, 58 * u, 58 * u, 0x339cff, 0.85)
        }
        if (g.upgrades.has(11) || g.upgrades.has(1))
          p.model(
            pods[g.upgrades.has(11) ? 0 : 1],
            px + d * width * 0.32,
            py - width * 0.01,
            width * 0.21,
            -0.18,
            bank,
            0,
            0,
            0,
            32,
          )
        if (g.upgrades.has(12) || g.upgrades.has(13))
          p.model(
            pods[g.upgrades.has(12) ? 2 : 3],
            px + d * width * 0.46,
            py + width * 0.16,
            width * 0.19,
            -0.18,
            bank,
            0,
            0,
            0,
            32,
          )
        if (g.upgrades.has(15) || g.upgrades.has(24))
          p.fx(BLOCK, px + d * width * 0.39, py + width * 0.24, width * 0.19, 3, 0x69f3ff, 1)
        if (g.upgrades.has(0))
          p.model(satellite, px + d * 47 * k, py + Math.sin(t * 4) * 4 * u, 22 * u, -0.15, bank, 0)
      }
      if (g.invisible) {
        p.fx(RING, px, py, width, width, 0xca94ff, 0.74)
        p.fx(HALO, px, py, width * 1.6, width * 1.6, 0xb064ff, 0.65)
      }
      if (!g.invisible || Math.sin(t * 12) > 0.6)
        p.model(
          hull,
          px,
          py,
          width,
          -0.14 + clamp(g.vy * 0.00044, -0.28, 0.28),
          bank,
          -bank * 0.19,
          g.invuln > 0 && !this.reduced && Math.sin(t * 25) > 0.18 ? 0.32 : 0,
          0,
          18,
        )
      p.fx(BALL, px, py, 6 * u, 6 * u, 0xffffff, 0.91)
      if (g.shield || g.invuln > 0) {
        const color = g.shield ? 0x52e6f4 : 0xff9f65
        const size = width * 1.39
        p.fx(RING, px, py, size, size, color, 0.64 + 0.16 * Math.sin(t * 10))
        p.fx(BALL, px, py, size * 0.88, size * 0.88, color, 0.095)
      }
    }
    for (let i = 0; i < g.shots.count; i++) {
      const b = g.shots.list[i],
        x = x0 + b.x * k,
        y = y0 + b.y * ky
      if (b.kind >= 5) {
        const r = b.radius * u * (g.portrait ? 1.24 : 1)
        const c = b.kind === 5 ? 0xff264d : 0xff6a00
        p.fx(HALO, x, y, 8 * r, 8 * r, c, 0.85)
        p.fx(BALL, x, y, 2.4 * r, 2.4 * r, c, 1)
        p.fx(BALL, x, y, 1.24 * r, 1.24 * r, 0xffefb2)
      } else if (b.kind === 2) {
        const r = b.radius * u * (g.portrait ? 1.24 : 1)
        p.fx(HALO, x, y, r * 5, r * 6, 0xbf4aff)
        p.fx(BALL, x, y, r * 1.55, r * 1.75, 0xcc69ff, 0.95)
        p.fx(RING, x, y, r * 2.1, r * 2.7, 0xee8aff)
        p.fx(BALL, x, y, r * 0.76, r * 1.06, 0xfff0ff)
      } else {
        const c = b.parried
          ? 0x34efff
          : b.power >= 3
            ? 0xff912b
            : b.kind === 4
              ? 0x66ff9e
              : b.kind === 3
                ? 0xff5500
                : weapons[b.kind].color
        const a = Math.atan2(b.vx * k, -b.vy * ky)
        const r = (b.kind === 3 ? 9 : 5) * u * (g.portrait ? 1.2 : 1)
        p.fx(HALO, x, y, r * 4, 42 * u, c, 0.94, a)
        p.fx(BLOCK, x, y, r, (g.portrait ? 24 : 17) * u, c, 0.95, a)
        p.fx(BLOCK, x, y, r * 0.46, (g.portrait ? 20 : 14) * u, 0xfcffff, 1, a)
      }
    }
    for (let i = 0; i < g.sparks.count; i++) {
      const b = g.sparks.list[i],
        x = x0 + b.x * k,
        y = y0 + b.y * ky,
        a = b.life / b.ttl
      const size = b.size * u
      if (b.kind === 0) p.fx(BLOCK, x, y, size * a, size * a, b.color, 0.97)
      else if (b.kind === 1) p.fx(RING, x, y, size * (1.55 - a), size * (1.55 - a), b.color, a * 0.95)
      else p.fx(HALO, x, y, size * 2, size * 2, b.color, a * 0.68)
    }
    if (g.shock > 0) {
      const a = g.shock / 0.74,
        r = (1 - a) * Math.hypot(this.width, this.height) * 2.1
      const x = x0 + g.shockX * k,
        y = y0 + g.shockY * ky
      p.fx(RING, x, y, r, r, 0x9dffff, a * 0.95)
      p.fx(RING, x, y, r * 0.8, r * 0.8, 0x677dff, a * 0.93)
      p.fx(HALO, x, y, r * 1.14, r * 1.14, 0x60baff, a * 0.82)
    }
    p.end()
  }
}
