import * as T from 'three'
import { engines } from './model.ts'

const key = new T.Vector3(0.24, 0.91, -0.6).normalize()
const byte = (n: number) => Math.max(0, Math.min(255, Math.round(n * 255)))

// An average-depth sort fails at overlapping fuselage plates and wing roots.
// A small depth buffer keeps the same triangles visible on machines without WebGL.
export class RasterHull {
  private pixels!: ImageData
  private depth!: Float32Array
  private clip = new T.Matrix4()
  private a = new T.Vector3()
  private b = new T.Vector3()
  private c = new T.Vector3()
  private n = new T.Vector3()
  private eye = new T.Vector3()
  private ctx: CanvasRenderingContext2D
  private mesh: T.BufferGeometry
  constructor(ctx: CanvasRenderingContext2D, mesh: T.BufferGeometry) {
    this.ctx = ctx
    this.mesh = mesh
  }
  resize(w: number, h: number) {
    const scale = Math.min(1, Math.sqrt(1500000 / (w * h)))
    const canvas = this.ctx.canvas
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(h * scale)
    this.pixels = this.ctx.createImageData(canvas.width, canvas.height)
    this.depth = new Float32Array(canvas.width * canvas.height)
  }
  private project(v: T.Vector3) {
    v.applyMatrix4(this.clip)
    v.x = (1 + v.x) * this.pixels.width * 0.5
    v.y = (1 - v.y) * this.pixels.height * 0.5
  }
  draw(hero: T.Group, camera: T.PerspectiveCamera, paint: T.Vector3, thrust: number) {
    this.clip
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(hero.matrixWorld)
    const { position, normal, ink, finish } = this.mesh.attributes
    const { a, b, c, n, eye } = this
    this.depth.fill(1)
    this.pixels.data.fill(0)
    for (let i = 0; i < position.count; i += 3) {
      a.fromBufferAttribute(position, i)
      b.fromBufferAttribute(position, i + 1)
      c.fromBufferAttribute(position, i + 2)
      eye.copy(a).applyMatrix4(hero.matrixWorld).sub(camera.position).normalize()
      this.project(a)
      this.project(b)
      this.project(c)
      n.fromBufferAttribute(normal, i).transformDirection(hero.matrixWorld)
      if (n.dot(eye) > 0) n.negate()
      const light = Math.max(0, n.dot(key)),
        rim = Math.pow(1 + eye.dot(n), 3)
      let r = ink.getX(i),
        g = ink.getY(i),
        blue = ink.getZ(i)
      const kind = finish.getX(i)
      if (kind === 1) {
        const h = T.MathUtils.clamp(eye.reflect(n).y + 0.13, 0, 1)
        this.triangle(0.01 + 0.14 * h, 0.16 + 0.67 * h, 0.35 + 0.72 * h)
      } else if (kind === 2) this.triangle(1.25 * r, 1.25 * g, 1.25 * blue)
      else {
        const tint =
          r > 0.97 && g < 0.42 && blue < 0.22 ? 1 : r > 0.68 && r < 0.88 && g < 0.25 ? 0.78 : 0
        if (tint) {
          r = paint.x * tint
          g = paint.y * tint
          blue = paint.z * tint
        }
        this.triangle(
          r * (0.43 + 0.86 * light) + rim * 0.12,
          g * (0.55 + 0.6 * light) + rim * 0.31,
          blue * (0.81 + 0.38 * light) + rim * 0.47,
        )
      }
    }
    const ctx = this.ctx
    ctx.putImageData(this.pixels, 0, 0)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const port of engines) {
      a.copy(port)
      b.copy(port)
      c.copy(port)
      b.z += Math.min(10, thrust * 5.8)
      c.x += 0.47
      this.project(a)
      this.project(b)
      this.project(c)
      const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y)
      grad.addColorStop(0, '#e3ffff')
      grad.addColorStop(0.21, '#12eeff')
      grad.addColorStop(0.48, '#1685ff99')
      grad.addColorStop(1, '#0647dc00')
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      if (!d) continue
      const w = Math.max(3, Math.hypot(a.x - c.x, a.y - c.y))
      const dx = (b.y - a.y) / d,
        dy = (a.x - b.x) / d
      ctx.fillStyle = grad
      ctx.shadowColor = '#07bcff'
      ctx.shadowBlur = w * 0.9
      for (const size of [w, w * 0.46]) {
        ctx.beginPath()
        ctx.moveTo(a.x + dx * size, a.y + dy * size)
        ctx.lineTo(b.x, b.y)
        ctx.lineTo(a.x - dx * size, a.y - dy * size)
        ctx.closePath()
        ctx.fill()
      }
    }
    ctx.restore()
  }
  private triangle(red: number, green: number, blue: number) {
    const { a, b, c, depth, pixels } = this
    const dx = b.x - a.x,
      dy = b.y - a.y,
      ex = c.x - a.x,
      ey = c.y - a.y
    const det = dx * ey - dy * ex
    if (Math.abs(det) < 0.01) return
    const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))),
      x1 = Math.min(pixels.width - 1, Math.ceil(Math.max(a.x, b.x, c.x)))
    const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))),
      y1 = Math.min(pixels.height - 1, Math.ceil(Math.max(a.y, b.y, c.y)))
    const du = ey / det,
      dv = -dy / det,
      dz = b.z - a.z,
      ez = c.z - a.z
    const r = byte(red),
      g = byte(green),
      bl = byte(blue),
      out = pixels.data
    for (let y = y0; y <= y1; y++) {
      let i = y * pixels.width + x0
      let u = ((x0 + 0.5 - a.x) * ey - (y + 0.5 - a.y) * ex) / det
      let v = ((y + 0.5 - a.y) * dx - (x0 + 0.5 - a.x) * dy) / det
      for (let x = x0; x <= x1; x++, i++, u += du, v += dv) {
        if (u < 0 || v < 0 || u + v > 1) continue
        const z = a.z + u * dz + v * ez
        if (z >= depth[i]) continue
        depth[i] = z
        const p = i * 4
        out[p] = r
        out[p + 1] = g
        out[p + 2] = bl
        out[p + 3] = 255
      }
    }
  }
}
