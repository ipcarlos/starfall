export const PHASE_TIME = 0.18
export const PHASE_COOLDOWN = 4
export const LIMIT = 90
export const pilots = [
  {
    name: 'Iris',
    job: 'Ingeniera',
    color: 0x56eaff,
    ability: 'Recarga el salto en dos segundos.',
    line: 'Motor en línea. ¡Salta el doble de veces!',
    craft: 1,
  },
  {
    name: 'Axel',
    job: 'Artillero',
    color: 0xff9c47,
    ability: 'Dispara misiles guiados a tu lado.',
    line: '¡Te cubro con misiles!',
    craft: 2,
  },
  {
    name: 'Mika',
    job: 'Médica',
    color: 0x62ffb5,
    ability: 'Repara dos vidas y repone el escudo ante el jefe.',
    line: '¡Casco reparado! Te protegeré ante el jefe.',
    craft: 5,
  },
] as const

// Every field is JSON-safe so a jump, rescue or counterattack can be resumed mid-frame.
export function flightState(daily = false) {
  return {
    daily,
    timedOut: false,
    finishTime: 0,
    timeBonus: 0,
    cooldown: 0,
    phase: 0,
    fromX: 0,
    fromY: 0,
    toX: 0,
    toY: 0,
    orbit: 0,
    stolen: 0,
    returned: 0,
    jumps: 0,
    novas: 0,
    captured: 0,
    pilot: 0,
    distress: 'waiting' as 'waiting' | 'active' | 'rescued' | 'missed',
    beaconX: 0,
    beaconY: 0,
    beaconLeft: 0,
    wingX: 0,
    wingY: 0,
    wingClock: 0,
    side: 1,
    lastCapture: 0,
    lastCall: 0,
    peakChain: 0,
  }
}

// Route generation is independent from the random stream for hits, drops and debris.
export function roll(seed: number, n: number) {
  let t = (seed + Math.imul(n + 1, 0x6d2b79f5)) >>> 0
  t = Math.imul(t ^ (t >>> 15), 1 | t)
  t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export function dayKey(date = new Date()) {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate()
}
export function sortie(day: number) {
  const sector = Math.floor(roll(day, 0) * 15)
  const craft = Math.floor(roll(day, 1) * 7)
  const weapon = Math.floor(roll(day, 2) * 3)
  const pilotsIndex = Math.floor(roll(day, 3) * 3)
  const mod = [11, 0, 12][weapon]
  return {
    day,
    sector,
    craft,
    weapon,
    pilot: pilotsIndex,
    modules: [1, 2, 3, 7, mod],
    hazards: [0, 1, 2].map((n) => Math.floor(roll(day, 40 + n) * 6)),
  }
}

// Only position and points are sampled. The rival never enters the collision system.
export type Trace = { day: number; score: number; win: boolean; time: number; frames: number[] }
export type Echo = { x: number; y: number; score: number }
export class Recorder {
  frames: number[] = []
  index = 0
  sample(x: number, y: number, score: number) {
    if (this.index++ % 12 === 0 && this.frames.length < LIMIT * 30) {
      this.frames.push(Math.round(x), Math.round(y), score)
    }
  }
}
export function traceAt(trace: Trace, elapsed: number, point: Echo) {
  if (elapsed > trace.time || !trace.frames.length) return false
  const a = trace.frames,
    f = Math.max(0, elapsed * 10 - 1 / 12),
    i = Math.min(Math.floor(f) * 3, a.length - 3)
  const j = Math.min(i + 3, a.length - 3),
    m = f - Math.floor(f)
  point.x = a[i] + (a[j] - a[i]) * m
  point.y = a[i + 1] + (a[j + 1] - a[i + 1]) * m
  point.score = a[i + 2]
  return true
}
export function readTrace(day: number, raw: string | null): Trace | null {
  if (!raw) return null
  try {
    const t = JSON.parse(raw)
    if (
      t?.day !== day ||
      !Number.isSafeInteger(t.score) ||
      t.score < 0 ||
      typeof t.win !== 'boolean' ||
      typeof t.time !== 'number' ||
      !(t.time >= 0 && t.time <= LIMIT + 0.02) ||
      !Array.isArray(t.frames) ||
      !t.frames.length ||
      t.frames.length % 3 ||
      t.frames.length > LIMIT * 30 ||
      !t.frames.every(
        (n: number, i: number) =>
          Number.isSafeInteger(n) && n >= 0 && n <= (i % 3 === 0 ? 1000 : i % 3 === 1 ? 720 : t.score),
      )
    )
      return null
    return t
  } catch {
    return null
  }
}
