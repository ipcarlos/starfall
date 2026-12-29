import * as T from 'three'
import type { Model } from './models.ts'

export const BLOCK = 0,
  HALO = 1,
  RING = 2,
  BALL = 3,
  FLAME = 4
export interface Painter {
  resize(w: number, h: number, ratio: number): void
  begin(): void
  model(
    model: Model,
    x: number,
    y: number,
    width: number,
    rx: number,
    ry: number,
    rz: number,
    flash?: number,
    flex?: number,
    depth?: number,
  ): void
  fx(
    kind: number,
    x: number,
    y: number,
    w: number,
    h: number,
    color: number,
    alpha?: number,
    angle?: number,
  ): void
  end(): void
}

// Generate exposed faces only. Geometry, normals and color are shared by every
// instance of the same model. Geometry units are fractions of the ship's span.
export function geometry(m: Model) {
  const pos: number[] = [],
    colors: number[] = [],
    normal: number[] = []
  const rows = m.rows,
    w = rows[0].length,
    h = rows.length
  const get = (x: number, y: number) => m.palette[rows[y]?.[x]]?.[1] ?? 0
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const v = m.palette[rows[j][i]]
      if (!v) continue
      const [c, z] = v,
        x = i - w / 2,
        y = h / 2 - j
      function face(
        ax: number,
        ay: number,
        az: number,
        bx: number,
        by: number,
        bz: number,
        cx: number,
        cy: number,
        cz: number,
        dx: number,
        dy: number,
        dz: number,
        nx: number,
        ny: number,
        nz: number,
      ) {
        pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, ax, ay, az, cx, cy, cz, dx, dy, dz)
        for (let f = 0; f < 6; f++) {
          colors.push(c >> 16, (c >> 8) & 255, c & 255)
          normal.push(nx, ny, nz)
        }
      }
      const l = get(i - 1, j),
        r = get(i + 1, j),
        t = get(i, j - 1),
        b = get(i, j + 1)
      face(x, y, z, x, y - 1, z, x + 1, y - 1, z, x + 1, y, z, 0, 0, 1)
      if (l < z) face(x, y, l, x, y - 1, l, x, y - 1, z, x, y, z, -1, 0, 0)
      if (r < z) face(x + 1, y, z, x + 1, y - 1, z, x + 1, y - 1, r, x + 1, y, r, 1, 0, 0)
      if (t < z) face(x, y, t, x, y, z, x + 1, y, z, x + 1, y, t, 0, 1, 0)
      if (b < z) face(x, y - 1, z, x, y - 1, b, x + 1, y - 1, b, x + 1, y - 1, z, 0, -1, 0)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('pigment', new T.Uint8BufferAttribute(colors, 3, true))
  geo.translate(0, 0, -2.1).scale(1 / w, 1 / w, 1 / w)
  // The scale is uniform. Set the exact signed axes after the transform:
  // normalising into an integer buffer at width 13 can truncate 0.999... to zero.
  geo.setAttribute('normal', new T.Int8BufferAttribute(normal, 3))
  return geo
}

function shipShader() {
  return new T.ShaderMaterial({
    vertexShader: `
    attribute vec3 pigment;
    attribute vec2 response;
    varying vec3 vPaint;
    void main(){
      vec3 n=normalize(mat3(instanceMatrix)*normal);
      float light=.6+.48*max(0.,dot(n,normalize(vec3(-.5,.4,1.))));
      vec3 rim=max(0.,1.-n.z)*vec3(.09,.08,.19);
      vPaint=mix(pigment*light+rim,vec3(1.,.98,.91),response.x);
      vec3 local=position;
      float wing=smoothstep(.19,.5,abs(local.x));
      local.y+=wing*response.y;
      local.z+=wing*response.y*.68;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(local,1.);
    }`,
    fragmentShader: `
    varying vec3 vPaint;
    void main(){gl_FragColor=vec4(vPaint,1.);}
    `,
  })
}

// Glows, stars, sparks, flame, laser streaks and rings share one GPU batch.
class Effects {
  count = 0
  limit = 4096
  rect = new T.InstancedBufferAttribute(new Float32Array(this.limit * 4), 4).setUsage(T.DynamicDrawUsage)
  rgba = new T.InstancedBufferAttribute(new Uint8Array(this.limit * 4), 4, true).setUsage(
    T.DynamicDrawUsage,
  )
  params = new T.InstancedBufferAttribute(new Float32Array(this.limit * 2), 2).setUsage(
    T.DynamicDrawUsage,
  )
  geo = new T.InstancedBufferGeometry()
  constructor(scene: T.Scene) {
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      // Screen Y grows downward, reversing the winding of the unit plane.
      side: T.BackSide,
      blending: T.AdditiveBlending,
      vertexShader: `
        attribute vec4 rect;
        attribute vec4 rgba;
        attribute vec2 params;
        varying vec4 vColor;
        varying vec2 vUv;
        varying float vKind;
        void main(){
          float s=sin(params.y), c=cos(params.y);
          vec2 off=mat2(c,s,-s,c)*(position.xy*rect.zw);
          vec2 point=rect.xy+off;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(point.x,-point.y,0.,1.);
          vColor=rgba;
          vUv=position.xy*2.;
          vKind=params.x;
        }`,
      fragmentShader: `
        varying vec4 vColor;
        varying vec2 vUv;
        varying float vKind;
        void main(){
          float a=1.;
          float r=length(vUv);
          if(vKind<.5) a=1.;
          else if(vKind<1.5) a=pow(max(0.,1.-r),2.6);
          else if(vKind<2.5) a=1.-smoothstep(.014,.092,abs(r-.86));
          else if(vKind<3.5) a=1.-smoothstep(.75,1.,r);
          else {
            float t=.5-vUv.y*.5;
            a=(1.-smoothstep(.0,.2,abs(vUv.x)-t*.75))*(.36+t*.64);
          }
          gl_FragColor=vec4(vColor.rgb,vColor.a*a);
        }`,
    })
    const plane = new T.PlaneGeometry()
    this.geo.index = plane.index
    this.geo.setAttribute('position', plane.attributes.position)
    this.geo.setAttribute('rect', this.rect)
    this.geo.setAttribute('rgba', this.rgba)
    this.geo.setAttribute('params', this.params)
    const obj = new T.Mesh(this.geo, material)
    obj.frustumCulled = false
    obj.renderOrder = 2
    scene.add(obj)
  }
  put(kind: number, x: number, y: number, w: number, h: number, color: number, alpha = 1, angle = 0) {
    if (this.count === this.limit || alpha <= 0) return
    const i = this.count++
    this.rect.setXYZW(i, x, y, w, h)
    const a = this.rgba.array
    a[i * 4] = color >> 16
    a[i * 4 + 1] = (color >> 8) & 255
    a[i * 4 + 2] = color & 255
    a[i * 4 + 3] = Math.min(255, alpha * 255)
    this.params.setXY(i, kind, angle)
  }
  update() {
    this.geo.instanceCount = this.count
    for (const attr of [this.rect, this.rgba, this.params]) {
      attr.clearUpdateRanges()
      attr.addUpdateRange(0, this.count * attr.itemSize)
      attr.needsUpdate = true
    }
  }
}

class WebGLPainter implements Painter {
  private renderer: T.WebGLRenderer
  private scene = new T.Scene()
  private cam = new T.OrthographicCamera(0, 1, 0, -1, 1, 2000)
  private material = shipShader()
  private batch = new Map<Model, T.InstancedMesh>()
  private effects = new Effects(this.scene)
  private tmp = new T.Object3D()
  constructor(canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
    this.renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: false })
    this.cam.position.z = 1000
  }
  resize(w: number, h: number, ratio: number) {
    this.cam.right = w
    this.cam.bottom = -h
    this.cam.updateProjectionMatrix()
    this.renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false)
  }
  begin() {
    for (const group of this.batch.values()) group.count = 0
    this.effects.count = 0
  }
  model(
    m: Model,
    x: number,
    y: number,
    width: number,
    rx: number,
    ry: number,
    rz: number,
    flash = 0,
    flex = 0,
    depth = 0,
  ) {
    let group = this.batch.get(m)
    if (!group) {
      const geo = geometry(m)
      const capacity = m.rows[0].length > 23 ? 4 : 96
      geo.setAttribute(
        'response',
        new T.InstancedBufferAttribute(new Float32Array(capacity * 2), 2).setUsage(T.DynamicDrawUsage),
      )
      group = new T.InstancedMesh(geo, this.material, capacity)
      group.frustumCulled = false
      group.instanceMatrix.setUsage(T.DynamicDrawUsage)
      group.count = 0
      this.scene.add(group)
      this.batch.set(m, group)
    }
    if (group.count >= group.instanceMatrix.count) return
    const idx = group.count++
    this.tmp.position.set(x, -y, depth)
    this.tmp.rotation.set(rx, ry, rz)
    this.tmp.scale.setScalar(width)
    this.tmp.updateMatrix()
    group.setMatrixAt(idx, this.tmp.matrix)
    group.geometry.attributes.response.setXY(idx, flash, flex)
  }
  fx(kind: number, x: number, y: number, w: number, h: number, color: number, alpha = 1, angle = 0) {
    this.effects.put(kind, x, y, w, h, color, alpha, angle)
  }
  end() {
    for (const group of this.batch.values()) {
      group.visible = group.count > 0
      if (!group.visible) continue
      group.instanceMatrix.needsUpdate = true
      group.geometry.attributes.response.needsUpdate = true
    }
    this.effects.update()
    this.renderer.render(this.scene, this.cam)
  }
}

// When WebGL is disabled keep the same gameplay using cached silhouettes.
class FlatPainter implements Painter {
  ctx: CanvasRenderingContext2D
  cache = new Map<Model, HTMLCanvasElement>()
  shades = new Map<number, string>()
  constructor(canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!
  }
  color(n: number) {
    if (!this.shades.has(n)) this.shades.set(n, '#' + n.toString(16).padStart(6, '0'))
    return this.shades.get(n)!
  }
  resize(w: number, h: number, dpr: number) {
    const c = this.ctx
    c.canvas.width = w * dpr
    c.canvas.height = h * dpr
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.imageSmoothingEnabled = false
  }
  begin() {
    this.ctx.clearRect(0, 0, this.ctx.canvas.width * 2, this.ctx.canvas.height * 2)
  }
  model(m: Model, x: number, y: number, width: number, rx: number, ry: number, rz: number, flash = 0) {
    let img = this.cache.get(m)
    if (!img) {
      img = document.createElement('canvas')
      img.width = m.rows[0].length
      img.height = m.rows.length
      const c = img.getContext('2d')!
      m.rows.forEach((row, j) =>
        row.split('').forEach((ch, i) => {
          if (m.palette[ch]) {
            c.fillStyle = this.color(m.palette[ch][0])
            c.fillRect(i, j, 1, 1)
          }
        }),
      )
      this.cache.set(m, img)
    }
    const c = this.ctx,
      h = (width * img.height) / img.width
    c.save()
    c.translate(x, y)
    c.rotate(-rz)
    c.scale(Math.cos(ry), Math.cos(rx))
    c.globalAlpha = 1 - flash * 0.7
    c.drawImage(img, -width / 2, -h / 2, width, h)
    c.restore()
  }
  fx(kind: number, x: number, y: number, w: number, h: number, color: number, alpha = 1, angle = 0) {
    if (w < 0.1 || h < 0.1 || alpha <= 0) return
    const c = this.ctx
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.globalAlpha = Math.min(1, alpha)
    c.fillStyle = c.strokeStyle = this.color(color)
    if (kind === HALO) {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, w / 2)
      g.addColorStop(0, this.color(color))
      g.addColorStop(1, this.color(color) + '00')
      c.globalAlpha *= 0.55
      c.scale(1, h / w)
      c.fillStyle = g
      c.fillRect(-w / 2, -w / 2, w, w)
    } else if (kind === RING || kind === BALL) {
      c.beginPath()
      c.ellipse(0, 0, w * 0.44, h * 0.44, 0, 0, Math.PI * 2)
      c.lineWidth = 2
      if (kind === RING) c.stroke()
      else c.fill()
    } else if (kind === FLAME) {
      c.beginPath()
      c.moveTo(-w / 2, -h / 2)
      c.lineTo(w / 2, -h / 2)
      c.lineTo(0, h / 2)
      c.fill()
    } else c.fillRect(-w / 2, -h / 2, w, h)
    c.restore()
  }
  end() {}
}
export function createPainter(canvas: HTMLCanvasElement): Painter {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: true,
    powerPreference: 'high-performance',
  })
  if (gl) return new WebGLPainter(canvas, gl)
  return new FlatPainter(canvas)
}
