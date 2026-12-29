import { Sky2D } from './sky2d.ts'
import { Battle } from './battle.ts'
import { Planet } from './planet.ts'
import { CYCLE, orbitAt } from './sky.ts'
import { RasterHull } from './raster.ts'
import * as T from 'three'
import { engines, interceptor, span } from './model.ts'

const tau = Math.PI * 2
const vertexShader = `
varying vec3 wc;
varying vec3 n;
varying vec3 pos;
varying float kind;
attribute float finish;
attribute vec3 ink;
void main(){
 vec4 world=modelMatrix*vec4(position,1.);
 pos=world.xyz; wc=ink;kind=finish;
 n=normalize(mat3(modelMatrix)*normal);
 gl_Position=projectionMatrix*viewMatrix*world;
}`
const fragmentShader = `
varying vec3 wc;
varying vec3 n;
varying vec3 pos;
varying float kind;
uniform float time;
uniform vec3 paint;
uniform float eclipse;
void main(){
 vec3 V=normalize(cameraPosition-pos);
 vec3 N=dot(n,V)<0.?-n:n;
 vec3 L=normalize(vec3(.24,.91,-.6));
 vec3 sun=normalize(vec3(-.2,.43,-1.));
 vec3 R=reflect(-V,N);
 float key=max(0.,dot(N,L));
 float rim=pow(max(0.,1.-abs(dot(N,V))),3.);
 float edge=pow(max(0.,dot(N,sun)),5.);
 float spec=pow(max(0.,dot(N,normalize(L+V))),80.);
 vec3 col=wc;
 if(col.r>.97 && col.g<.42 && col.b<.22) col=paint;
 if(col.r>.68 && col.r<.88 && col.g<.25)col=paint*.78;
 vec3 ambient=vec3(.39,.5,.75)+vec3(.10,.12,.19)*max(0.,N.x);
 vec3 lit=col*(ambient+key*vec3(.84,.59,.37)) +vec3(.07,.105,.2)*max(0.,-N.y);
 lit+=vec3(.85,.38,.12)*edge*.64+vec3(.24,.63,1.)*rim*.69+spec*.6;
 if(kind>.5 && kind<1.5){
   float band=1.-smoothstep(.0,.13,abs(R.y-.33));
   float ref=pow(max(0.,dot(R,normalize(vec3(-.48,.67,-.5)))),11.);
   lit=mix(vec3(.005,.062,.18),vec3(.015,.74,1.),smoothstep(-.25,.84,R.y))+
       vec3(.1,.35,.42)*band+ref*vec3(.8,1.,1.)+rim*vec3(.33,.9,1.);
 }
 float flash=sin(time*6.2831853/6.)*11.;
 float glint=1.-smoothstep(.0,.68,abs(pos.z+pos.x*.35-flash));
 lit+=vec3(.78,.93,1.)*glint*(kind>.5?.41:.10)*max(0.,N.y);
 lit=mix(lit,lit*vec3(.38,.54,.79)+rim*vec3(.07,.28,.54),eclipse*.77);
 if(kind>1.5)lit=wc*1.35;
 gl_FragColor=vec4(lit,1.);
}`

function plasma() {
  const geo = new T.CylinderGeometry(0.055, 0.502, 1, 24, 48, true)
  geo.rotateX(Math.PI / 2)
  geo.translate(0, 0, 0.5)
  return geo
}
function hazeTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(0.12, '#b3dfffdb')
  g.addColorStop(0.33, '#58bdff7b')
  g.addColorStop(0.65, '#097aff24')
  g.addColorStop(1, '#297bff00')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(canvas)
}
function trailMaterial() {
  return new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    depthWrite: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `
    varying vec2 uv0; varying float facing; uniform float time;
    void main(){
      uv0=uv;facing=abs(dot(normalize(normalMatrix*vec3(position.xy,0.)),normalize((modelViewMatrix*vec4(position,1.)).xyz)));
      vec3 v=position;
      v.xy*=1.+.127*sin(v.z*32.-time*3.)+.046*cos(v.z*51.+time*4.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
    }`,
    fragmentShader: `
    varying vec2 uv0; varying float facing; uniform float time;
    void main(){
     float d=uv0.y;
     float a=pow(1.-d,1.78)*smoothstep(0.,.67,facing)*(.86+.14*sin(uv0.x*75.398+d*4.));
     vec3 tone=mix(vec3(.32,.93,1.),vec3(.015,.19,1.),smoothstep(0.,.75,d));
     float shock=.5+.5*cos(d*34.-time*3.);
     tone+=vec3(.45,.24,.0)*smoothstep(.32,.75,facing)*(.4+shock*.6)*(1.-d);
     gl_FragColor=vec4(tone,a);
    }`,
  })
}
// Local-space fragments start just behind both exhaust ports.
function ions() {
  const positions: number[] = [],
    params: number[] = []
  for (const port of engines)
    for (let i = 0; i < 53; i++)
      for (let end = 0; end < 2; end++) {
        positions.push(port.x, port.y, port.z)
        params.push(i / 53, i * 2.39996, 1 + (i % 3), end)
      }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('params', new T.Float32BufferAttribute(params, 4))
  const mat = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    uniforms: { phase: { value: 0 }, thrust: { value: 1 } },
    vertexShader: `
    attribute vec4 params;uniform float phase;uniform float thrust;varying float energy;
    void main(){
      float f=fract(params.x+phase*params.z*27.);
      float offset=0.47+f*(.67+.27*params.z);
      vec3 p=position+vec3(cos(params.y)*offset,sin(params.y)*offset,thrust*(f*6.8+params.w*.29));
      energy=clamp(thrust*.7,0.,1.)*(1.-f)*(1.-params.w);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader: `varying float energy;void main(){gl_FragColor=vec4(.42,.88,1.,energy);}`,
  })
  const streaks = new T.LineSegments(geo, mat)
  streaks.frustumCulled = false
  return streaks
}
function dust() {
  const geo = new T.BufferGeometry(),
    pts = [],
    props = []
  for (let i = 0; i < 190; i++) {
    const x = (i * 0.61803398875) % 1,
      y = (i * 0.33317 + i * i * 0.137) % 1
    const speed = 1 + (i % 7)
    for (let end = 0; end < 2; end++) {
      pts.push(x, y, end)
      props.push(speed, i % 21 === 0 ? 1 : 0)
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  geo.setAttribute('param', new T.Float32BufferAttribute(props, 2))
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { phase: { value: 0 }, ratio: { value: 1 }, boost: { value: 0 } },
    vertexShader: `
   attribute vec2 param;uniform float phase;uniform float boost;uniform float ratio;varying float glow;
   void main(){
     vec2 v=vec2(fract(position.x-phase*param.x),fract(position.y-phase*floor(.5+param.x*.85)));
     vec2 p=(v-.5)*2.25;
     float len=.004+.003*param.x+param.y*.092+.063*boost;
     p+=vec2(1.,.44*ratio)*len*position.z;
     gl_Position=vec4(p,.99,1.);
     glow=(.088+.052*param.x+.43*param.y)*position.z*smoothstep(-.5,.4,p.x);
   }`,
    fragmentShader: `varying float glow;void main(){gl_FragColor=vec4(.55,.82,1.,glow);}`,
  })
  const streaks = new T.LineSegments(geo, mat)
  streaks.frustumCulled = false
  return streaks
}
export class Flyby {
  private scene = new T.Scene()
  private planet = new Planet(() => {
    if (this.running && this.reduce.matches) this.animate(performance.now())
  })
  private camera = new T.PerspectiveCamera(33, 1, 0.1, 140)
  private frame = 0
  private running = false
  private time = 0
  private previous = 0
  private px = 0
  private py = 0
  private mx = 0
  private my = 0
  private boost = 0
  private hero = new T.Group()
  private renderer?: T.WebGLRenderer
  private fallback?: RasterHull
  private softwareSky?: Sky2D
  private surface = interceptor()
  private ink = new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    side: T.DoubleSide,
    uniforms: {
      time: { value: 0 },
      eclipse: { value: 0 },
      paint: { value: new T.Vector3(1, 0.24, 0.055) },
    },
  })
  private exhaust = trailMaterial()
  private plumes: T.Mesh[] = []
  private lights: T.Sprite[] = []
  private drift = dust()
  private sparks = ions()
  private closeup = 0
  private bankTime = 0
  private entry = 1
  private menuEdge = 0.46
  private screenPoint = new T.Vector3()
  private landmarks = [
    [0, 0, -6.9],
    [-5.52, 0, 3.21],
    [5.52, 0, 3.21],
    [-5.52, -0.22, 2.52],
    [5.52, -0.22, 2.52],
    [-2.49, 2.47, 3.44],
    [2.49, 2.47, 3.44],
    [-1.9, -0.6, 4.2],
    [1.9, -0.6, 4.2],
    [0, 1.52, -1.45],
    [-2.63, 0.24, -0.52],
    [2.63, 0.24, -0.52],
  ]
  private battle: Battle
  private reduce = matchMedia('(prefers-reduced-motion: reduce)')
  private sky = document.getElementById('cover')!
  private minDelay = 1000 / 60
  private pixels = 1
  private width = 0
  private height = 0
  private portrait = false
  private cinema = false
  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    })
    if (gl) this.renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
    else {
      this.fallback = new RasterHull(canvas.getContext('2d')!, this.surface)
      this.softwareSky = new Sky2D()
      this.minDelay = 1000 / 24
    }
    this.scene.add(this.planet.mesh, this.hero, this.drift)
    this.hero.add(new T.Mesh(this.surface, this.ink))
    const geo = plasma(),
      map = hazeTexture()
    const light = new T.SpriteMaterial({
      map,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    })
    const jet = (anchor: T.Vector3) => {
      const port = new T.Group()
      port.position.copy(anchor)
      const plume = new T.Mesh(geo, this.exhaust)
      this.plumes.push(plume)
      port.add(plume)
      const bloom = new T.Sprite(light)
      bloom.position.z = 0.19
      port.add(bloom)
      this.lights.push(bloom)
      const glare = new T.Sprite(light)
      glare.position.z = 0.14
      glare.scale.set(3.75, 0.14, 1)
      port.add(glare)
      this.hero.add(port)
    }
    for (const anchor of engines) jet(anchor)
    const nav = new T.SpriteMaterial({
      map,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      color: 0xff9966,
    })
    for (const d of [-1, 1]) {
      const lamp = new T.Sprite(nav)
      lamp.position.set(d * span, 0.13, 2.78)
      lamp.scale.setScalar(0.68)
      this.hero.add(lamp)
    }
    this.battle = new Battle(this.scene, this.surface, this.ink)
    this.hero.add(this.sparks)
    document.fonts.ready.then(() => {
      if (this.running) this.fitMenu()
    })
    window.addEventListener('pointermove', (e) => {
      if (!this.running || e.pointerType === 'touch') return
      this.mx = e.clientX / window.innerWidth - 0.5
      this.my = e.clientY / window.innerHeight - 0.5
    })
    window.addEventListener('resize', () => {
      if (this.running) {
        this.resize()
        if (this.reduce.matches) this.animate(performance.now())
      }
    })
    this.reduce.addEventListener('change', () => {
      if (this.running) {
        this.previous = 0
        this.animate(performance.now())
      }
    })
    document.addEventListener('visibilitychange', () => {
      if (this.running && !document.hidden) {
        this.previous = 0
        this.animate(performance.now())
      }
    })
  }
  start(paint: number) {
    this.ink.uniforms.paint.value.set(
      ...([
        [1, 0.245, 0.052],
        [0.05, 0.51, 1],
        [0.63, 0.22, 1],
      ][paint] as [number, number, number]),
    )
    this.running = true
    this.previous = 0
    this.resize()
    this.animate(performance.now())
  }
  stop() {
    this.running = false
    cancelAnimationFrame(this.frame)
    this.planet.release()
    this.renderer?.setSize(1, 1, false)
    this.width = 0
  }
  focus(value: boolean) {
    this.cinema = value
    this.fitMenu()
    if (!value) this.bankTime = 0
    this.boost = value ? 0.75 : 0
    this.animate(performance.now())
  }
  accelerate() {
    this.boost = 1.35
    if (!this.reduce.matches && !this.bankTime) this.bankTime = 1.4
  }
  private fitMenu() {
    if (!this.cinema)
      this.menuEdge = Math.max(
        0.31,
        document.getElementById('menu')!.getBoundingClientRect().top / innerHeight - 0.025,
      )
  }
  private resize() {
    this.width = innerWidth
    this.height = innerHeight
    this.portrait = this.width / this.height <= 1
    this.fitMenu()
    this.pixels = Math.min(devicePixelRatio, 1.65, Math.sqrt(2350000 / (innerWidth * innerHeight)))
    if (this.renderer)
      this.renderer.setSize(
        Math.round(innerWidth * this.pixels),
        Math.round(innerHeight * this.pixels),
        false,
      )
    else {
      this.fallback?.resize(innerWidth, innerHeight)
      this.softwareSky?.resize(innerWidth, innerHeight)
    }
    this.drift.material.uniforms.ratio.value = this.width / this.height
  }
  // Keep the entire airframe inside the safe area, including at the peak of a turn.
  private frameShip() {
    const c = this.camera,
      h = this.height
    this.hero.updateMatrixWorld()
    let x1 = 1,
      x2 = -1,
      y1 = 1,
      y2 = -1
    for (const [x, y, z] of this.landmarks) {
      const p = this.screenPoint.set(x, y, z).applyMatrix4(this.hero.matrixWorld).project(c)
      x1 = Math.min(x1, p.x)
      x2 = Math.max(x2, p.x)
      y1 = Math.min(y1, -p.y)
      y2 = Math.max(y2, -p.y)
    }
    const mix = (a: number, b: number) => a + (b - a) * this.closeup
    const left = mix(this.portrait ? 0.045 : 0.486, 0.044)
    const right = mix(0.962, 0.956)
    const top = mix(this.portrait ? Math.max(0.115, 63 / h) : 0.111, 0.055)
    const bottom = mix(this.portrait ? this.menuEdge : 0.88, 0.922)
    const fit = Math.min(0.5, (right - left) / (x2 - x1), (bottom - top) / (y2 - y1))
    const centerX = T.MathUtils.clamp(
      mix(this.portrait ? 0.505 : 0.722, 0.51),
      left - x1 * fit,
      right - x2 * fit,
    )
    const centerY = T.MathUtils.clamp(
      mix(this.portrait ? 0.255 : 0.464, 0.48),
      top - y1 * fit,
      bottom - y2 * fit,
    )
    const m = c.projectionMatrix.elements
    m[0] *= fit * 2
    m[5] *= fit * 2
    m[8] = 1 - centerX * 2
    m[9] = centerY * 2 - 1
  }
  private animate = (now: number) => {
    cancelAnimationFrame(this.frame)
    if (!this.running || document.hidden) return
    if (!this.reduce.matches) this.frame = requestAnimationFrame(this.animate)
    const ms = this.previous ? now - this.previous : 0
    if (ms > 0 && ms < this.minDelay - 1 && !this.reduce.matches) return
    this.previous = now
    const dt = Math.max(0, Math.min(0.09, ms / 1000))
    const reduced = this.reduce.matches
    this.boost = Math.max(0, this.boost - dt * 0.96)
    this.time = reduced ? 0 : (this.time + dt) % CYCLE
    const f = (this.time % 24) / 24,
      t = f * tau
    this.closeup = reduced ? +this.cinema : T.MathUtils.damp(this.closeup, +this.cinema, 6, dt)
    this.bankTime = Math.max(0, this.bankTime - dt)
    this.entry = reduced ? 0 : Math.max(0, this.entry - dt * 0.72)
    const dive = this.entry * this.entry
    const roll = 1 - this.bankTime / 1.4
    const spin = reduced || !this.bankTime ? 0 : tau * T.MathUtils.smoothstep(roll, 0, 1)
    const chase = reduced ? 0 : Math.pow(Math.max(0, Math.sin(t * 2 - 0.48)), 6)
    const kick = reduced ? 0 : Math.max(this.boost, chase * 0.72, dive * 0.9)
    this.px += ((reduced ? 0 : this.mx) - this.px) * Math.min(1, dt * 4)
    this.py += ((reduced ? 0 : this.my) - this.py) * Math.min(1, dt * 4)
    this.sky.style.transform =
      'translate3d(' +
      (-this.px * 13 + Math.sin(t) * 3) +
      'px,' +
      (-this.py * 9 + Math.sin(t * 2) * 4) +
      'px,0)'
    this.hero.rotation.set(
      0.018 + 0.055 * Math.sin(t * 2) + this.py * 0.088,
      0.04 * Math.sin(t * 2.0) - this.px * 0.2,
      -0.133 + Math.sin(t * 3) * 0.153 + this.px * 0.14 + spin - dive * 0.45,
    )
    this.hero.position.y = 0.24 * Math.sin(t * 3) + 0.08 * Math.sin(t * 5)
    this.hero.position.x = 0.12 * Math.sin(t * 2)
    const yaw = 0.84 + (0.115 + 0.53 * this.closeup) * Math.cos(t) + 0.1 * this.px - 0.42 * dive
    const pitch = 0.53 + 0.045 * Math.sin(t * 2) + 0.08 * this.py
    const c = this.camera
    c.aspect = this.width / this.height
    const size = T.MathUtils.lerp(
      this.portrait
        ? Math.min(0.83 * this.width, 0.56 * this.height)
        : Math.min(0.481 * this.width, 1.01 * this.height),
      Math.min(0.74 * this.width, 1.045 * this.height),
      this.closeup,
    )
    const distance = 23 + 1.1 * Math.sin(t * 2) - kick * 0.6 + 6 * dive
    c.fov = (360 / Math.PI) * Math.atan((this.height * 5.25) / (size * 23))
    c.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(distance)
    c.lookAt(0, 0, 0)
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
    this.frameShip()
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
    const orbit = orbitAt(this.time, c.aspect, this.closeup, this.px, this.py)
    if (this.renderer)
      this.planet.draw(
        this.renderer,
        orbit,
        this.time,
        c.aspect,
        this.pixels * this.height,
        this.closeup,
        this.px,
        this.py,
      )
    this.ink.uniforms.time.value = this.time % 24
    this.ink.uniforms.eclipse.value = orbit.eclipse
    this.exhaust.uniforms.time.value = t * 9
    this.drift.material.uniforms.phase.value = f
    this.drift.material.uniforms.boost.value = kick
    const fire = 1 + kick * 0.78 + 0.11 * Math.sin(t * 86)
    this.sparks.material.uniforms.phase.value = f
    this.sparks.material.uniforms.thrust.value = fire
    for (const p of this.plumes) p.scale.set(1, 1, 5.75 * fire)
    for (const p of this.lights) p.scale.setScalar(3.15 + 0.7 * fire)
    this.battle.update(this.time, this.width, this.height, this.closeup, c, reduced, !this.renderer)
    if (this.renderer) this.renderer.render(this.scene, c)
    else {
      this.softwareSky?.draw(
        this.planet,
        orbit,
        this.time,
        this.width,
        this.height,
        this.closeup,
        this.battle,
      )
      this.fallback?.draw(this.hero, c, this.ink.uniforms.paint.value, fire)
    }
  }
}
