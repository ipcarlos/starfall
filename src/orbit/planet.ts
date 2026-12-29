import * as T from 'three'
import dayURL from '../assets/orbit/earth.webp'
import lightsURL from '../assets/orbit/cities.webp'
import cloudsURL from '../assets/orbit/clouds.webp'

import type { Orbit } from './sky.ts'

// Periodic multiscale noise for the stellar nursery, lunar relief and cloud wisps.
// Generate it once, then let texture hardware interpolate it across the sky.
function turbulence() {
  const n = 512,
    values = new Float32Array(n * n)
  let seed = 837
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  let amplitude = 0.46
  for (let size = 4; size <= n; size *= 2) {
    const mask = size - 1
    const lattice = Float32Array.from({ length: size * size }, random)
    for (let i = 0; i < n; i++) {
      const v = (i * size) / n,
        row = v | 0,
        next = ((row + 1) & mask) * size
      const ry = v - row,
        dy = ry * ry * (3 - 2 * ry)
      for (let j = 0; j < n; j++) {
        const u = (j * size) / n,
          col = u | 0,
          s = (col + 1) & mask
        const rx = u - col,
          dx = rx * rx * (3 - 2 * rx)
        const top = lattice[row * size + col] * (1 - dx) + lattice[row * size + s] * dx
        const low = lattice[next + col] * (1 - dx) + lattice[next + s] * dx
        values[i * n + j] += (top + (low - top) * dy - 0.5) * amplitude
      }
    }
    amplitude *= 0.61
  }
  const bytes = Uint8Array.from(values, (v) => Math.max(0, Math.min(255, 128 + v * 310)))
  const texture = new T.DataTexture(bytes, n, n, T.RedFormat)
  texture.wrapT = texture.wrapS = T.RepeatWrapping
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

const fragment = `
  varying vec2 uv0;
  uniform sampler2D dayMap,nightMap,clouds,fog;
  uniform vec3 globe, sun, moon, turns;
  uniform float ratio, time, roll, wind, strength, portrait, pixel, eclipse;
  uniform vec2 look;
  const float TAU=6.28318530718;
  float sat(float x){return clamp(x,0.,1.);}
  float sq(float x){return x*x;}
  vec2 rot(vec2 xy,float a){return mat2(cos(a),sin(a),-sin(a),cos(a))*xy;}
  float noise2(vec2 p){return texture2D(fog,p).r;}
  vec2 mapUV(vec3 n){
    n.xy=rot(n.xy,roll);
    n.yz=rot(n.yz,.327);
    return vec2(atan(n.x,n.z)/TAU+.5,asin(clamp(n.y,-1.,1.))*2./TAU+.5);
  }
  vec2 hash22(vec2 p){
    vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.xx+v.yz)*v.zy);
  }
  vec3 stars(vec2 p,float scale,float size,float intensity){
    vec2 g=p*scale;
    vec2 id=floor(g);
    vec2 rnd=hash22(vec2(mod(id.x,scale>20.?24.:18.),id.y));
    vec2 r=(fract(g)-.18-.64*rnd)/scale;
    float r2=dot(r,r);
    float v=.58+.42*sin(TAU*(rnd.x+time*(1.+floor(rnd.y*6.))));
    float hot=step(.921,rnd.x);
    float sz=max(pixel*.60,size*(.58+1.6*hot));
    float l=exp(-r2/(sz*sz))+.08*hot*exp(-r2/(sz*sz*22.));
    if(hot>.5)l+=.48*exp(-min(abs(r.y),abs(r.x))/max(pixel*.48,.00038)-length(r)/(sz*1.65));
    return mix(vec3(.4,.69,1.),vec3(1.,.88,.78),rnd.y)*l*(.25+v)*intensity;
  }
  vec3 cosmos(vec2 p){
    vec2 sky=p+look*.016;
    float billow=noise2(sky*.86+vec2(wind*.5,0.));
    float haze=noise2(sky*1.84+vec2(wind,0.)+billow*.18);
    float fine=noise2(sky*5.7+vec2(wind*1.5,0.)+haze*.19);
    float gas=billow*.47+haze*.36+fine*.17;
    float lane=exp(-sq((p.y-p.x*.32-.21-billow*.17)*5.));
    vec3 col=vec3(.004,.012,.048)+vec3(.015,.056,.127)*gas;
    col+=mix(vec3(.085,.04,.3),vec3(.01,.22,.47),haze)*lane*pow(max(0.,gas-.18),2.3)*2.6;
    col+=stars(p+look*.023+vec2(4.*wind,0.)/29.,29.,.00098,.52);
    col+=stars(p+look*.037+vec2(3.*wind,0.)/13.,13.,.00124,.87);
    vec2 m=(p-moon.xy)/moon.z;
    float md=length(m);
    col+=vec3(.056,.136,.38)*.33*exp(-abs(md-1.)*3.);
    if(md<1.){
      vec3 mn=vec3(m,sqrt(max(0.,1.-md*md)));
      vec2 uv=mapUV(mn)+vec2(turns.x,0.);
      float alpine=noise2(uv*4.5)*.49+noise2(uv*17.)*.35+noise2(uv*46.)*.16;
      float diff=sat(dot(mn,normalize(vec3((sun.xy-moon.xy)/max(.001,length(sun.xy-moon.xy)),-.46-4.*eclipse))));
      vec3 rock=mix(vec3(.12,.21,.4),vec3(1.25,1.35,1.46),alpine);
      vec3 orb=rock*(.042+pow(diff,.69))+vec3(.18,.37,.73)*pow(1.-mn.z,4.)*(.24+diff);
      col=mix(orb,col,smoothstep(1.-1.4*pixel/moon.z,1.,md));
    }
    return col;
  }
  vec3 earth(vec2 p,vec2 g,float d,float edge,float proximity){
    vec3 n=vec3(g,sqrt(max(0.,1.-d*d)));
    vec3 l=normalize(vec3((sun.xy-globe.xy)/globe.z+vec2(.57,0.),-.89));
    float nl=dot(n,l);
    float daylight=smoothstep(-.24,.39,nl)*(1.-eclipse*.91);
    float twilight=exp(-sq((nl-.055)*4.3));
    vec2 uv=mapUV(n);
    vec2 terrain=uv+vec2(turns.x,0.);
    vec3 albedo=texture2D(dayMap,terrain).rgb;
    float ocean=1.-smoothstep(.072,.24,albedo.r+albedo.g*.72);
    vec3 land=mix(albedo*vec3(.68,.77,.91)+vec3(.02,.047,.061),
      vec3(.005,.063,.17)+albedo*vec3(.23,.82,1.35),ocean);
    float city=texture2D(nightMap,terrain).r;
    vec3 lit=land*mix(vec3(.08,.14,.29),vec3(.88,.96,1.04),daylight);
    lit*=vec3(.78,.89,1.)-.18*smoothstep(.15,.55,-edge);
    lit+=vec3(.09,.26,.4)*sat((albedo.g-albedo.r)*3.)*daylight;
    lit+=vec3(1.5,.75,.19)*(1.-daylight*.96)*smoothstep(.015,.35,city);
    lit+=vec3(.014,.029,.094)*twilight;
    float path=exp(-sq((p.x-sun.x)*4.7/(.52+abs(edge)*1.24)));
    float shine=pow(sat(dot(normalize(l+vec3(0.,0.,1.)),n)),14.);
    lit+=vec3(1.,.51,.19)*ocean*(shine*.68+path*.64*exp(edge*4.));
    // Intersect another sphere for the cloud deck. Sample the offset shadow on the ground.
    vec2 c=g*.994;
    vec2 air=mapUV(vec3(c,sqrt(max(0.,1.-dot(c,c)))));
    float drift=sin(air.y*39.+TAU*wind)*.003;
    vec2 windUV=air+vec2(turns.y+drift,0.);
    float cloud=texture2D(clouds,windUV).r;
    float shadow=texture2D(clouds,uv+vec2(turns.y+drift-.002,.002)).r;
    float cirrus=texture2D(clouds,air*vec2(2.,1.)+vec2(turns.z,drift)).r;
    float detail=noise2(air*27.+vec2(turns.z*3.,0.))*.61+noise2(air*83.+vec2(turns.z*7.,0.))*.39;
    float density=smoothstep(.03,.94,cloud*(.41+detail*1.33)+cirrus*.29);
    float crest=clamp(.65+(cloud-shadow)*1.25,.25,1.);
    vec3 vapor=mix(vec3(.087,.157,.29),vec3(.69,.85,.98),daylight);
    vapor=mix(vapor,vec3(1.,.47,.24),.83*twilight);
    vapor=mix(vapor,vec3(1.38,.965,.625),proximity*.79+path*.31);
    lit=mix(lit*(1.-shadow*.53),vapor*crest,density);
    // Solar wind above the dark limb. The folds advance independently of the surface.
    float fold=noise2(vec2(p.x*3.1+wind,.33));
    float curtain=exp(-abs(edge+.105-(fold-.5)*.084-.018*cos(19.*p.x+TAU*wind))*35.);
    lit+=vec3(.016,.68,.61)*(1.-daylight)*curtain*(.26+noise2(vec2(p.x*35.+2.*wind,.5+edge))*.73);
    vec3 rim=mix(vec3(.045,.5,.98),vec3(1.,.476,.165),proximity);
    lit+=rim*(.12+.32*daylight)*exp(edge*10.);
    return lit;
  }
  void main(){
    vec2 p=uv0*vec2(ratio,1.);
    vec2 g=(p-globe.xy)/globe.z;
    float d=length(g);
    float edge=(d-1.)*globe.z;
    vec2 delta=p-sun.xy;
    float dist=length(delta);
    float hot=exp(-dist*2.9);
    float lit=smoothstep(-.024,.033,length(sun.xy-globe.xy)-globe.z);
    vec3 col=edge<0.?earth(p,g,d,edge,hot*(1.-eclipse)):cosmos(p);
    col*=mix(vec3(1.),vec3(.43,.64,.91),eclipse);
    vec3 rim=mix(vec3(.025,.51,1.1),vec3(1.28,.51,.19),min(1.,hot*1.7)*(1.-eclipse));
    float altitude=abs(edge);
    col+=rim*(.43*exp(-altitude*38.)+.8*exp(-altitude*142.));
    col+=mix(vec3(.47,.96,1.),vec3(1.,.91,.54),hot)*exp(-altitude*540.);
    float a=atan(delta.y,delta.x);
    float shafts=pow(abs(sin(a*11.+TAU*time)*sin(a*7.-TAU*time*2.)),4.);
    float disc=1.-smoothstep(sun.z-pixel*1.7,sun.z+pixel*1.7,dist);
    float arc=exp(-abs(dist-sun.z)*57.)*(.65+.35*sin(a*22.+time*TAU*5.));
    vec3 amber=vec3(1.,.45,.125);
    float flux=(.42+.50*lit)*(.83+strength*.29)*(1.-.78*eclipse);
    float beams=shafts*exp(-dist*10.)+.65*exp(-abs(delta.y)*360.-dist*2.1);
    col+=(vec3(1.,.35,.067)*exp(-dist*7.7)+amber*hot*hot*.22+amber*beams)*flux;
    col+=(vec3(1.,.88,.46)*exp(-dist*16.)*1.72+amber*arc*.44)*flux;
    col+=disc*vec3(1.,.98,.93)*smoothstep(-.004,.003,edge);
    vec2 axis=p-sun.xy-(vec2(ratio*.5,.5)-sun.xy)*.54;
    col+=vec3(.93,.22,.08)*exp(-dot(axis,axis)*240.)*.14*flux;
    float distanceToMoon=length(p-moon.xy)-moon.z;
    if(distanceToMoon<.11){
       float aligned=1.-smoothstep(.0,.175,length(moon.xy-sun.xy));
       float outline=abs(distanceToMoon);
       vec3 corona=mix(amber,vec3(.53,.85,1.),eclipse);
       float flicker=.65+.35*sin(a*22.+TAU*time*4.);
       col+=corona*(exp(-outline*355.)*1.28+exp(-outline*64.)*flicker*.7)*aligned;
       float occ=(1.-smoothstep(-pixel*1.5,pixel*.5,distanceToMoon))*aligned;
       col=mix(col,vec3(.005,.012,.042)+vec3(.09,.13,.22)*exp(-outline*220.),occ);
    }
    float shade=mix(smoothstep(-.17,.73,uv0.x)*.58+.42,smoothstep(.41,.70,uv0.y),step(.0,portrait));
    gl_FragColor=vec4(mix(vec3(.005,.015,.065),col,mix(1.,shade,abs(portrait))),1.);
  }
`

export class Planet {
  maps = [new T.Texture(), new T.Texture(), new T.Texture()]
  private uniforms = {
    dayMap: { value: this.maps[0] },
    nightMap: { value: this.maps[1] },
    clouds: { value: this.maps[2] },
    fog: { value: turbulence() },
    sun: { value: new T.Vector3() },
    moon: { value: new T.Vector3() },
    globe: { value: new T.Vector3() },
    turns: { value: new T.Vector3() },
    look: { value: new T.Vector2() },
    ratio: { value: 1 },
    pixel: { value: 0.001 },
    time: { value: 0 },
    eclipse: { value: 0 },
    wind: { value: 0 },
    strength: { value: 0 },
    roll: { value: 0 },
    portrait: { value: -1 },
  }
  private field = new T.Scene()
  private camera = new T.Camera()
  private last = -1
  private layer = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, stencilBuffer: false })
  private background = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: this.uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: `varying vec2 uv0; void main(){uv0=uv; gl_Position=vec4(position.xy,1.,1.);}`,
      fragmentShader: fragment,
    }),
  )
  mesh = new T.Mesh(
    this.background.geometry,
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { picture: { value: this.layer.texture } },
      vertexShader: this.background.material.vertexShader,
      fragmentShader:
        'varying vec2 uv0; uniform sampler2D picture; void main(){gl_FragColor=texture2D(picture,uv0);}',
    }),
  )
  constructor(ready: () => void) {
    this.background.frustumCulled = false
    this.field.add(this.background)
    this.mesh.renderOrder = -100
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    let loaded = 0
    const loader = new T.ImageLoader()
    const sources = [dayURL, lightsURL, cloudsURL]
    this.maps.forEach((tex, i) => {
      tex.wrapS = T.RepeatWrapping
      loader.load(sources[i], (image) => {
        tex.image = image
        tex.needsUpdate = true
        if (++loaded === 3) {
          this.mesh.visible = true
          ready()
        }
      })
    })
  }
  release() {
    this.layer.setSize(1, 1)
    this.last = -1
  }
  // The slow-moving sky needs fewer samples than the dogfight and the interceptor.
  draw(
    renderer: T.WebGLRenderer,
    o: Orbit,
    seconds: number,
    aspect: number,
    height: number,
    cinema: number,
    px: number,
    py: number,
  ) {
    if (!this.mesh.visible) return
    const scale = Math.min(1, Math.sqrt(1180000 / (height * height * aspect)))
    const w = Math.round(aspect * height * scale),
      h = Math.round(height * scale)
    if (
      this.layer.width === w &&
      this.layer.height === h &&
      this.last >= 0 &&
      seconds > this.last &&
      seconds - this.last < 0.032
    )
      return
    this.layer.setSize(w, h)
    this.last = seconds
    const u = this.uniforms
    u.ratio.value = aspect
    u.pixel.value = 1 / h
    u.globe.value.set(o.cx, o.cy, o.radius)
    u.sun.value.set(o.sx, o.sy, o.sunSize)
    u.moon.value.set(o.moonX, o.moonY, o.moonSize)
    u.turns.value.set(o.land, o.cloud, o.cirrus)
    u.look.value.set(px, py)
    u.eclipse.value = o.eclipse
    u.wind.value = o.wind
    u.strength.value = o.rays
    u.roll.value = o.roll
    u.time.value = seconds / 24
    u.portrait.value = (aspect <= 1 ? 1 : -1) * (1 - cinema)
    renderer.setRenderTarget(this.layer)
    renderer.render(this.field, this.camera)
    renderer.setRenderTarget(null)
  }
}
