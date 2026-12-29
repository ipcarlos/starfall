import * as T from 'three'
import { raider } from './raider.ts'
import { engagement, participant, impacts, shotPath, route, debris, type Actor } from './raid.ts'

const glow = 0,
  streak = 1,
  ring = 2,
  chip = 3
const capacity = 280
class Fireworks {
  count = 0
  private vertices = new Float32Array(capacity * 12)
  private data = new T.InstancedInterleavedBuffer(this.vertices, 12, 1)
  private geo = new T.InstancedBufferGeometry()
  private screen = new T.Vector2()
  private material = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    uniforms: { screen: { value: this.screen } },
    vertexShader: `
      attribute vec4 rect,ink,params;
      uniform vec2 screen;
      varying vec4 color;
      varying vec2 coord;
      varying float kind;
      void main(){
        vec2 shift=position.xy*rect.zw;
        vec2 world=rect.xy+mat2(params.x,params.y,-params.y,params.x)*shift;
        gl_Position=vec4((world/screen-.5)*vec2(2.,-2.),.9967,1.);
        coord=position.xy*2.;color=ink;kind=params.z;
      }`,
    fragmentShader: `
      varying vec4 color;varying vec2 coord;varying float kind;
      void main(){
        float r=length(coord);
        float a=kind<.5?exp(-6.*r*r)*(1.-smoothstep(.72,1.,r)):
          kind<1.5?(1.-smoothstep(.01,.94,abs(coord.y)))*(1.-smoothstep(.67,1.,abs(coord.x))):
          kind<2.5?1.-smoothstep(.0,.105,abs(r-.84)):1.;
        gl_FragColor=vec4(color.rgb,color.a*a);
      }`,
  })
  mesh = new T.Mesh(this.geo, this.material)
  constructor() {
    const quad = new T.PlaneGeometry(1, 1)
    this.geo.index = quad.index
    this.geo.setAttribute('position', quad.attributes.position)
    for (const [i, name] of ['rect', 'ink', 'params'].entries())
      this.geo.setAttribute(name, new T.InterleavedBufferAttribute(this.data, 4, i * 4))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = -2
    this.data.setUsage(T.DynamicDrawUsage)
  }
  add(kind: number, x: number, y: number, w: number, h: number, color: number, a = 1, angle = 0) {
    if (a <= 0 || this.count >= capacity) return
    const v = this.vertices,
      i = this.count++ * 12
    v[i] = x
    v[i + 1] = y
    v[i + 2] = w
    v[i + 3] = h
    v[i + 4] = (color >> 16) / 255
    v[i + 5] = ((color >> 8) & 255) / 255
    v[i + 6] = (color & 255) / 255
    v[i + 7] = a
    v[i + 8] = Math.cos(angle)
    v[i + 9] = Math.sin(angle)
    v[i + 10] = kind
  }
  end(w: number, h: number) {
    this.screen.set(w, h)
    this.geo.instanceCount = this.count
    this.mesh.visible = this.count > 0
    this.data.clearUpdateRanges()
    this.data.addUpdateRange(0, this.count * 12)
    this.data.needsUpdate = true
  }
  canvas(ctx: CanvasRenderingContext2D) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const a = this.vertices
    for (let i = 0; i < this.count * 12; i += 12) {
      const shape = a[i + 10]
      const color =
        'rgb(' +
        Math.round(a[i + 4] * 255) +
        ',' +
        Math.round(a[i + 5] * 255) +
        ',' +
        Math.round(a[i + 6] * 255) +
        ')'
      ctx.save()
      ctx.translate(a[i], a[i + 1])
      ctx.rotate(Math.atan2(a[i + 9], a[i + 8]))
      ctx.scale(a[i + 2], a[i + 3])
      ctx.globalAlpha = Math.min(1, a[i + 7])
      if (shape === ring) {
        ctx.strokeStyle = color
        ctx.lineWidth = 0.024
        ctx.beginPath()
        ctx.arc(0, 0, 0.42, 0, Math.PI * 2)
        ctx.stroke()
      } else {
        if (shape === glow) {
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.45)
          g.addColorStop(0, color)
          g.addColorStop(1, 'transparent')
          ctx.fillStyle = g
        } else ctx.fillStyle = color
        ctx.fillRect(-0.5, shape === streak ? -0.2 : -0.5, 1, shape === streak ? 0.4 : 1)
      }
      ctx.restore()
    }
    ctx.restore()
  }
}

export class Battle {
  private fx = new Fireworks()
  private ships: T.Mesh[] = []
  private rotation = new T.Euler(0, 0, 0, 'ZXY')
  private orientation = new T.Quaternion()
  private local = new T.Vector3()
  private flat: Actor[] = []
  constructor(scene: T.Scene, hull: T.BufferGeometry, material: T.ShaderMaterial) {
    const invader = raider()
    for (let i = 0; i < 4; i++) {
      const body = new T.Mesh(i < 2 ? hull : invader, material)
      body.frustumCulled = false
      this.ships.push(body)
      scene.add(body)
    }
    scene.add(this.fx.mesh)
  }
  private explosion(x: number, y: number, age: number, unit: number, pass: number) {
    const fx = this.fx,
      a = age,
      fade = (1 - a) ** 2
    const size = unit * (0.26 + Math.sqrt(a) * 2.1)
    fx.add(glow, x, y, size * 1.6, size * 1.55, 0xff3f45, fade * 1.35)
    fx.add(glow, x, y, unit * 1.64, unit * 1.64, 0xffbd36, fade * 1.8)
    fx.add(glow, x, y, unit, unit, 0xfff6d2, Math.max(0, 1 - a * 3) * 2.3)
    fx.add(ring, x, y, size, size, 0xffb858, fade * 0.9)
    fx.add(streak, x, y, unit * 3.1, unit * 0.087, 0xffceb7, Math.max(0, 1 - a * 2.9))
    for (let j = 0; j < 28; j++) {
      const shard = debris(j, pass)
      const distance = (1 - fade) * shard.length * unit
      const xx = x + Math.cos(shard.angle) * distance + a * unit * 0.32,
        yy = y + Math.sin(shard.angle) * distance * 0.76
      const hue = [0xffd75e, 0xff654f, 0xee47ff, 0xfff5da][j % 4]
      fx.add(glow, xx, yy, unit * 0.24, unit * 0.23, hue, fade * 0.71)
      fx.add(
        j % 4 ? streak : chip,
        xx,
        yy,
        (0.025 + 0.32 * fade) * unit,
        0.042 * unit,
        hue,
        1 - a,
        shard.angle + (j % 4 ? 0 : a * shard.spin),
      )
    }
  }
  update(
    seconds: number,
    w: number,
    h: number,
    cinema: number,
    camera: T.PerspectiveCamera,
    reduced: boolean,
    software: boolean,
  ) {
    const { pass, t } = engagement(seconds)
    const fx = this.fx
    fx.count = this.flat.length = 0
    for (let j = 0; j < this.ships.length; j++) {
      const mesh = this.ships[j],
        enemy = j >= 2,
        i = j % 2
      const a = participant(t, pass, enemy, i, w, h, cinema)
      mesh.visible = !reduced && a.alive
      if (!mesh.visible) continue
      const target = route(impacts[i], pass, true, i, w, h, cinema)
      if (!enemy) {
        const lock = 1 - T.MathUtils.smoothstep(Math.abs(t - impacts[i] + 0.37), 0.42, 1.04)
        const aim = Math.atan2(target.y - a.y, target.x - a.x)
        a.angle += Math.atan2(Math.sin(aim - a.angle), Math.cos(aim - a.angle)) * lock
      }
      if (software) this.flat.push(a)
      const depth = enemy ? 65 : 53,
        m = camera.projectionMatrix.elements
      mesh.position
        .set(
          (((a.x / w) * 2 - 1 + m[8]) * depth) / m[0],
          ((1 - (a.y / h) * 2 + m[9]) * depth) / m[5],
          -depth,
        )
        .applyMatrix4(camera.matrixWorld)
      this.rotation.set(0.927 + 0.14 * Math.cos(t * 2.9 + j), a.bank, -Math.PI / 2 - a.angle)
      mesh.quaternion.copy(camera.quaternion).multiply(this.orientation.setFromEuler(this.rotation))
      mesh.scale.setScalar((a.span * 2 * depth) / (m[0] * w * 10.94))
      mesh.updateMatrixWorld()
      const span = a.span
      const hue = enemy ? 0xff169c : 0x21c3ff
      const dx = Math.cos(a.angle),
        dy = Math.sin(a.angle)
      for (const side of [-1, 1]) {
        this.local
          .set(side * (enemy ? 2.54 : 1.31), enemy ? 0.74 : 0.04, enemy ? 3.21 : 4.22)
          .applyMatrix4(mesh.matrixWorld)
          .project(camera)
        const x = (1 + this.local.x) * w * 0.5,
          y = (1 - this.local.y) * h * 0.5
        const len = (enemy ? 0.54 : 1.07) * span * (1 + 0.11 * Math.cos(23 * t + i))
        fx.add(glow, x, y, span * 0.39, span * 0.39, hue, 0.95)
        fx.add(streak, x - len * 0.41 * dx, y - len * 0.41 * dy, len, span * 0.081, hue, 0.88, a.angle)
        fx.add(
          streak,
          x - len * 0.16 * dx,
          y - len * 0.16 * dy,
          len * 0.51,
          span * 0.045,
          0xffffff,
          0.91,
          a.angle,
        )
      }
      if (enemy) fx.add(glow, a.x, a.y, span * 0.61, span * 0.61, 0xff1178, 0.69)
      if (enemy && pass === 2 && t < impacts[0]) {
        const size = span * (1.45 + 0.07 * Math.sin(t * 6))
        fx.add(ring, a.x, a.y, size, size, 0xce72ff, 0.75)
        fx.add(glow, a.x, a.y, size * 1.4, size * 1.4, 0x861bff, 0.35)
      }
    }
    if (!reduced)
      for (let i = 0; i < 2; i++) {
        for (let volley = 0; volley < 3; volley++) {
          const shot = shotPath(t, pass, i, volley, w, h, cinema)
          if (!shot) continue
          const { x, y, angle, source, life } = shot
          const k = source.span
          if (life < 0.35)
            fx.add(
              glow,
              source.x + Math.cos(angle) * k * 0.48,
              source.y + Math.sin(angle) * k * 0.48,
              k * 0.61,
              k * 0.61,
              0x68faff,
              1 - life * 2.8,
            )
          fx.add(glow, x, y, k * 0.83, k * 0.46, 0x00dfff, 0.96, angle)
          fx.add(streak, x, y, k * 0.61, k * 0.118, 0x14eeff, 1, angle)
          fx.add(streak, x, y, k * 0.48, k * 0.057, 0xeaffff, 1, angle)
        }
        const age = t - impacts[i]
        if (age >= 0 && age < 1) {
          const hit = participant(impacts[i], pass, true, i, w, h, cinema)
          if (pass === 2 && !i) {
            const radius = hit.span * (1.42 + age)
            fx.add(ring, hit.x, hit.y, radius, radius, 0x98baff, (1 - age) ** 3)
            fx.add(glow, hit.x, hit.y, hit.span * 2, hit.span * 2, 0xa572ff, 1 - age)
            for (let j = 0; j < 20; j++) {
              const angle = j * 0.1 * Math.PI
              fx.add(
                chip,
                hit.x + Math.cos(angle) * radius * 0.48,
                hit.y + Math.sin(angle) * radius * 0.48,
                hit.span * 0.097,
                hit.span * 0.046,
                0xd398ff,
                (1 - age) ** 2,
                angle + age * 7,
              )
            }
          } else this.explosion(hit.x, hit.y, age, hit.span, pass)
        }
      }
    fx.end(w, h)
  }
  draw(ctx: CanvasRenderingContext2D) {
    const plate = (color: string, ...points: number[]) => {
      ctx.fillStyle = color
      ctx.beginPath()
      for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
      ctx.closePath()
      ctx.fill()
    }
    for (const a of this.flat) {
      ctx.save()
      ctx.translate(a.x, a.y)
      ctx.rotate(a.angle)
      ctx.scale(a.span, a.span * Math.cos(a.bank))
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.scale(1, side)
        if (a.enemy) {
          plate('#5e238e', 0.31, 0, 0, 0.24, -0.26, 0.34, -0.16, 0)
          plate('#ae69ff', 0.31, 0.45, -0.04, 0.21, -0.26, 0.37)
          plate('#ff26aa', 0.31, 0.45, 0.04, 0.33, -0.12, 0.42)
          plate('#ff466c', 0.19, 0, -0.015, 0.13, -0.09, 0)
        } else {
          plate('#536590', 0.54, 0, -0.21, 0.48, -0.29, 0.5, -0.35, 0.03)
          plate('#cde6ff', 0.54, 0, -0.21, 0.48, -0.24, 0.41, -0.1, 0.19, -0.22, 0.06, -0.34, 0.04)
          plate('#ff552d', 0.13, 0.14, -0.18, 0.41, -0.15, 0.33, 0.06, 0.15)
          plate('#ecfaff', 0.17, 0.09, -0.28, 0.17, -0.37, 0.11, -0.29, 0.05)
          plate('#2da7ec', 0.29, 0, 0.13, 0.062, 0.015, 0)
        }
        ctx.restore()
      }
      ctx.restore()
    }
    this.fx.canvas(ctx)
  }
}
