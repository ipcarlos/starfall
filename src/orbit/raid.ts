// Screen-space choreography is evaluated from absolute simulation time. A slow
// frame cannot leave a bolt hanging in space or a destroyed raider alive.
export const PASS = 8
export const impacts = [3.04, 5.08] as const
const tau = 2 * Math.PI
const saturate = (x: number) => Math.max(0, Math.min(1, x))
export function engagement(time: number) {
  const n = (time + 1.23) / PASS
  const pass = Math.floor(n) % 3
  return { pass, t: (n % 1) * PASS }
}

export function route(
  t: number,
  pass: number,
  hostile: boolean,
  i: number,
  w: number,
  h: number,
  cinema: number,
) {
  const phone = w <= h
  const a = pass * 1.72 + i * 2.7
  // Two flybys, then a pincer against a single shielded command ship.
  const siege = pass === 2
  const d = hostile
    ? 0.26 + 0.093 * t + i * 0.048
    : -0.04 + 0.12 * t - 0.082 * i + 0.041 * Math.max(0, t - 5) ** 2
  const reverse = pass === 1
  const approach = h < 655 && !phone ? 0.13 * Math.sin(Math.min(Math.PI, t * 0.71)) : 0
  const advance = -0.055 + 0.078 * t + approach + 0.056 * Math.max(0, t - 4.45) ** 2
  const x = siege
    ? hostile
      ? 0.49 + 0.045 * Math.sin(t * 0.84)
      : i
        ? 1 - advance
        : advance
    : reverse
      ? 1 - d
      : d
  const center = phone ? 0.14 : 0.139
  const dy = hostile ? 0.026 * Math.sin(t * 1.77 + a) : 0.014 * Math.cos(t * 1.36 + a)
  const drift = 0.016 * (i ? 1 : -1) + dy
  const arc = siege
    ? hostile
      ? 0.136 + 0.017 * Math.cos(t)
      : 0.125 + 0.027 * Math.sin(t * 1.6 + i * Math.PI)
    : center + drift * (phone ? 0.47 : 0.88) + 0.013 * Math.cos(x * 5.4)
  const edge = saturate((Math.abs(x - 0.5) - 0.27) / 0.12)
  const right = saturate((x - 0.6) / 0.206)
  const compact = 0.092 + (arc - 0.14) * 0.64 + 0.092 * right * right * (3 - 2 * right)
  const y = phone
    ? 0.151 + (arc - 0.14) * 0.46
    : h < 655
      ? compact
      : arc + (Math.max(0.153, arc) - arc) * edge * edge * (3 - 2 * edge)
  const shift = siege ? 0.66 * cinema : 0
  return { x: x * w, y: (y + shift) * h }
}
export type Actor = {
  x: number
  y: number
  angle: number
  bank: number
  span: number
  enemy: boolean
  alive: boolean
}

export function participant(
  t: number,
  pass: number,
  enemy: boolean,
  i: number,
  w: number,
  h: number,
  cinema: number,
): Actor {
  const c = route(t, pass, enemy, i, w, h, cinema)
  const v = route(t + 0.015, pass, enemy, i, w, h, cinema)
  const angle =
    enemy && pass === 2 ? Math.PI / 2 + 0.24 * Math.cos(t * 2) : Math.atan2(v.y - c.y, v.x - c.x)
  const bank = 0.42 * Math.sin(t * 2.3 + pass + i * 2.1)
  const maxSize = Math.min(w * 0.081, h * 0.118)
  const scale = w <= h ? Math.min(w * 0.099, h * 0.081) : maxSize
  const clearance = w > h && h < 655 ? 0.68 * saturate((c.x / w - 0.162) / 0.09) : 1
  const reach = clearance * (enemy ? saturate(t / 0.68) : saturate((8 - t) / 0.55))
  const span =
    scale *
    (enemy ? (pass === 2 ? 1.12 : 0.68) : i === 1 ? 0.79 : 0.95) *
    (0.91 + 0.14 * Math.cos(t * 0.64 + i)) *
    reach
  return {
    ...c,
    angle,
    bank,
    span,
    enemy,
    alive: span > 1 && (!enemy || (t < impacts[i] && (pass !== 2 || i === 1))),
  }
}

export function shotPath(
  t: number,
  pass: number,
  i: number,
  volley: number,
  w: number,
  h: number,
  cinema: number,
) {
  const end = impacts[i] - 0.16 * (2 - volley),
    start = end - 0.43
  if (t < start || t > end) return null
  const source = participant(start, pass, false, i, w, h, cinema)
  const target = route(end, pass, true, i, w, h, cinema)
  if (volley < 2) target.y += (volley ? 1 : -1) * source.span * 0.41
  const angle = Math.atan2(target.y - source.y, target.x - source.x)
  const x = source.x + Math.cos(angle) * source.span * 0.48
  const y = source.y + Math.sin(angle) * source.span * 0.48
  const u = (t - start) / (end - start)
  return { x: x + (target.x - x) * u, y: y + (target.y - y) * u, angle, life: u, source }
}

// A stable spread of fragments for each impact, identical across frame rates.
export function debris(j: number, pass: number) {
  const angle = j * 2.39996323 + pass * 1.2
  const length = 0.32 + (((j * 37) % 29) / 29) * 1.24
  return { angle, length, spin: (j % 2 ? 1 : -1) * tau * ((j % 3) + 1) }
}
