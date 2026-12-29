import { type Campaign } from './campaign.ts'
import { cruiser } from './models.ts'
import { BALL, BLOCK, FLAME, HALO, RING, type Painter } from './painter.ts'

export function ray(
  p: Painter,
  x: number,
  y: number,
  dx: number,
  dy: number,
  w: number,
  color: number,
  alpha: number,
) {
  p.fx(BLOCK, x + dx / 2, y + dy / 2, Math.hypot(dx, dy), w, color, alpha, Math.atan2(dy, dx))
}
export function fields(g: Campaign, p: Painter, x0: number, y0: number, k: number, ky: number) {
  const t = g.elapsed,
    h = 720 * ky
  for (const z of g.zones) {
    const x = x0 + z.x * k,
      y = y0 + z.y * ky,
      r = z.size * k
    if (z.kind === 'capital') {
      p.model(cruiser, x, y, r, 0.08, 0, 0, 0, 0, -330)
    } else if (z.kind === 'gate') {
      const width = g.wallWidth(z) * k
      for (const d of [-1, 1]) {
        const edge = x + d * (500 * k - width)
        p.fx(BLOCK, edge + (d * width) / 2, h / 2, width, h, 0xfa3a2a, 0.17)
        p.fx(BLOCK, edge, h / 2, 3, h, 0xff433b, 0.9)
        for (let i = 0; i < 17; i++) {
          const cy = (((i + t * 3) % 17) * h) / 17
          p.fx(BLOCK, edge + d * 10, cy, 14, 4, 0xffc845, 0.85, -d * 0.6)
          p.fx(BLOCK, edge + d * 10, cy + 8, 14, 4, 0xffc845, 0.85, d * 0.6)
        }
      }
    } else if (z.kind === 'lightning') {
      const fire = z.time < 0.38
      p.fx(BLOCK, x, h / 2, r * 2, h, fire ? 0xad65ff : 0xff3461, fire ? 0.58 : 0.19)
      let lastX = x
      for (let j = 1; j <= 24; j++) {
        const next = x + Math.sin(j * 12.7 + t * 36) * r * 0.69
        ray(
          p,
          lastX,
          ((j - 1) * h) / 24,
          next - lastX,
          h / 24,
          fire ? 6 : 1,
          fire ? 0xe9f9ff : 0xff6881,
          fire ? 1 : 0.72,
        )
        lastX = next
      }
    } else if (z.kind === 'gravity' || z.kind === 'vortex') {
      const enemy = z.kind === 'vortex',
        col = enemy ? 0xff4076 : 0x9e70ff
      p.fx(HALO, x, y, r * 3, r * 2, col, 0.4)
      for (let j = 0; j < 3; j++) {
        const a = t * 2.7 + j * 2.1
        p.fx(RING, x, y, r * 1.3, r * 0.55, col, 0.45, a)
        p.fx(BALL, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, 6, 6, col, 0.9)
      }
      p.fx(RING, x, y, 69 * k, 69 * ky, enemy ? 0xff483a : 0x81d0ff, 0.92)
    } else if (z.kind === 'fire') {
      p.fx(HALO, x, y, r * 2.5, r * 2.5, 0xff5322, 0.61)
      for (let j = -2; j <= 2; j++) {
        p.fx(
          FLAME,
          x + j * r * 0.32,
          y + Math.sin(t * 16 + j) * 8,
          r * 0.34,
          r * 0.76,
          0xff7923,
          0.55,
          Math.PI,
        )
      }
    } else if (z.kind === 'mine' || z.kind === 'danger') {
      const col = z.kind === 'mine' ? 0x22edff : 0xff364f
      p.fx(RING, x, y, 30 * k, 30 * k, col, 0.85)
      p.fx(BLOCK, x, y, 11 * k, 11 * k, col, 0.91, t * 3)
      p.fx(HALO, x, y, 64 * k, 64 * k, col, 0.65 + 0.32 * Math.sin(t * 8))
    } else if (z.kind === 'rockfall' || z.kind === 'meteor') {
      const col = z.kind === 'rockfall' ? 0xff5348 : 0xffdd42
      p.fx(RING, x, y, r * 2.23, z.size * ky * 2.23, col, 0.65)
      p.fx(BLOCK, x, y, r * 0.54, 2, col, 0.9)
      p.fx(BLOCK, x, y, 2, r * 0.54, col, 0.9)
      const dx = x + z.time * 282 * k,
        dy = y - z.time * 765 * ky
      p.fx(FLAME, dx + 8 * k, dy - 22 * ky, 19 * k, 56 * ky, col, 0.86, 3.52)
      p.fx(BALL, dx, dy, 23 * k, 23 * k, col, 0.9)
      p.fx(HALO, dx, dy, 75 * k, 75 * k, 0xffd058, 0.92)
    }
  }
  for (const l of g.links) {
    const dx = (l.x2 - l.x) * k,
      dy = (l.y2 - l.y) * ky
    let x = x0 + l.x * k,
      y = y0 + l.y * ky
    for (let i = 1; i <= 7; i++) {
      const tx = x0 + l.x * k + (dx * i) / 7 + (i === 7 ? 0 : Math.sin(i * 9.3 + t * 89) * 5)
      const ty = y0 + l.y * ky + (dy * i) / 7
      ray(p, x, y, tx - x, ty - y, 3, l.color, l.life * 5.7)
      x = tx
      y = ty
    }
  }
}
