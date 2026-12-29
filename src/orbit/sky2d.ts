import type { Planet } from './planet.ts'
import type { Orbit } from './sky.ts'
import type { Battle } from './battle.ts'

// Canvas mode uses the same globe and battle clocks, with a smaller, periodically
// refreshed globe buffer. The ship and bolts retain their own resolution.
function sampleMap(source: HTMLImageElement) {
  const tile = document.createElement('canvas')
  tile.width = 1536
  tile.height = 768
  const ctx = tile.getContext('2d')!
  ctx.drawImage(source, 0, 0, tile.width, tile.height)
  return ctx.getImageData(0, 0, tile.width, tile.height).data
}

const index = (u: number, v: number) => ((v | 0) * 1536 + (((u | 0) + 15360) % 1536)) * 4
export class Sky2D {
  private canvas = document.createElement('canvas')
  private ctx = this.canvas.getContext('2d')!
  private buffer = document.createElement('canvas')
  private image!: ImageData
  private last = -1
  private maps: Uint8ClampedArray[] = []
  constructor() {
    this.canvas.id = 'sky-cpu'
    this.canvas.setAttribute('aria-hidden', 'true')
    document.getElementById('cover')!.after(this.canvas)
  }
  resize(w: number, h: number) {
    const scale = Math.min(1, Math.sqrt(1050000 / (w * h)))
    this.canvas.width = Math.round(w * scale)
    this.canvas.height = Math.round(h * scale)
    const coarse = Math.min(1, Math.sqrt(207000 / (w * h)))
    this.buffer.width = Math.round(w * coarse)
    this.buffer.height = Math.round(h * coarse)
    this.image = this.ctx.createImageData(this.buffer.width, this.buffer.height)
    this.last = -1
  }
  private rotate(o: Orbit) {
    const { width: w, height: h, data } = this.image
    const [day, night, cloud] = this.maps
    const ca = Math.cos(o.roll),
      sa = Math.sin(o.roll)
    const rad = o.radius * h,
      midx = o.cx * h,
      midy = (1 - o.cy) * h
    data.fill(0)
    for (let x = 0; x < w; x++) {
      const u = (x - midx) / rad
      if (Math.abs(u) > 1) continue
      const top = midy - rad * Math.sqrt(1 - u * u)
      for (let y = Math.max(0, Math.ceil(top)); y < h; y++) {
        const v = (midy - y) / rad,
          z = Math.sqrt(Math.max(0, 1 - u * u - v * v))
        const px = u * ca - v * sa,
          py = v * ca + u * sa
        const lon = Math.atan2(px, py * 0.321 + z * 0.947) * 244.46 + 768
        const lat = Math.max(0, Math.min(767, 384 - Math.asin(py * 0.947 - z * 0.321) * 244.46))
        const k = index(lon + o.land * 1536, lat)
        const cloudiness = cloud[index(lon + o.cloud * 1536, lat)] / 255
        const light =
          Math.max(0.08, Math.min(1, 0.5 + (0.57 * u + v - 0.89 * z) * 1.6)) * (1 - o.eclipse * 0.91)
        const lights = night[k] * (1 - light) * 1.9
        const rim = Math.exp((-(y - top) * 45) / h)
        const at = (y * w + x) * 4
        data[at] = day[k] * light * 0.82 + lights + cloudiness * (190 * light + 24) + rim * 49
        data[at + 1] =
          day[k + 1] * light + lights * 0.54 + cloudiness * (160 * light + 47) + rim * 155 + 17
        data[at + 2] = day[k + 2] * light + cloudiness * (114 * light + 78) + rim * 189 + 50
        data[at + 3] = 255
      }
    }
    const ctx = this.buffer.getContext('2d')!
    ctx.putImageData(this.image, 0, 0)
  }
  draw(planet: Planet, o: Orbit, time: number, w: number, h: number, cinema: number, battle: Battle) {
    if (!planet.mesh.visible) return
    if (!this.maps.length) this.maps = planet.maps.map((tex) => sampleMap(tex.image as HTMLImageElement))
    if (this.last < 0 || time <= this.last || time - this.last > 0.078) {
      this.rotate(o)
      this.last = time
    }
    const ctx = this.ctx
    ctx.setTransform(this.canvas.width / w, 0, 0, this.canvas.height / h, 0, 0)
    ctx.fillStyle = '#020719'
    ctx.fillRect(0, 0, w, h)
    const halo = (x: number, y: number, r: number, color: string) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, color)
      g.addColorStop(1, 'transparent')
      ctx.fillStyle = g
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
    }
    halo(w * 0.78, h * 0.32, h * 0.65, '#14347b')
    for (let i = 0; i < 280; i++) {
      const x = ((((i * 0.618033988 + 1 - (o.wind * (1 + (i % 3))) / 6) % 1) + 1) % 1) * w
      const y = ((i * i * 0.337 + i * 0.34) % 1) * h
      ctx.fillStyle = ['#86cbff', '#ffe4bd', '#fff'][i % 3]
      ctx.globalAlpha = 0.5 + 0.36 * Math.sin(i + time * 1.571)
      ctx.fillRect(x, y, i % 6 === 0 ? 2 : 1, 1.4)
    }
    ctx.globalAlpha = 1
    const mx = o.moonX * h,
      my = (1 - o.moonY) * h,
      r = o.moonSize * h
    halo(mx, my, r * 1.8, '#4476c9')
    ctx.fillStyle = '#98ccff'
    ctx.beginPath()
    ctx.arc(mx, my, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#060e26'
    ctx.beginPath()
    ctx.arc(mx - r * 0.38, my - r * 0.17, r * 0.98, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#7ed6ff'
    ctx.shadowBlur = 13
    ctx.shadowColor = '#228bff'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(o.cx * h, (1 - o.cy) * h, o.radius * h, Math.PI, Math.PI * 2)
    ctx.stroke()
    ctx.shadowBlur = 0
    const sx = o.sx * h,
      sy = (1 - o.sy) * h
    ctx.fillStyle = '#fff9d8'
    ctx.beginPath()
    ctx.arc(sx, sy, h * o.sunSize, 0, Math.PI * 2)
    ctx.fill()
    ctx.drawImage(this.buffer, 0, 0, w, h)
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 1 - o.eclipse * 0.78
    halo(sx, sy, h * (0.35 + 0.06 * o.rays), '#ff641c')
    halo(sx, sy, h * 0.126, '#ffb52e')
    ctx.save()
    ctx.translate(sx, sy)
    ctx.scale(1, 0.017)
    halo(0, 0, h * 0.53, '#ffb77a')
    ctx.restore()
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    if (o.eclipse > 0) {
      ctx.fillStyle = '#04071e'
      ctx.strokeStyle = '#c2fbff'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(mx, my, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    const mobile = w <= h
    const shade = mobile
      ? ctx.createLinearGradient(0, 0.35 * h, 0, 0.64 * h)
      : ctx.createLinearGradient(0.65 * w, 0, 0, 0)
    shade.addColorStop(0, 'transparent')
    shade.addColorStop(1, mobile ? '#020619' : '#0207199c')
    ctx.globalAlpha = 1 - cinema
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, w, h)
    ctx.globalAlpha = 1
    battle.draw(ctx)
  }
}
