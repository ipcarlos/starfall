import {
  K,
  isBoss,
  specialists,
  rarity,
  tiers,
  prices,
  sectors,
  modules,
  foeColor,
  ships,
  fusions,
} from './catalog.ts'
import { flightState, LIMIT, PHASE_TIME, PHASE_COOLDOWN, sortie, roll as routeRoll } from './flight.ts'
export * from './catalog.ts'
export type Phase = 'wave' | 'boss' | 'clear' | 'upgrade' | 'lost' | 'won'
export type Cue =
  | 'drift'
  | 'uplink'
  | 'returnfire'
  | 'shot'
  | 'tesla'
  | 'unlock'
  | 'ui'
  | 'warning'
  | 'boom'
  | 'hit'
  | 'collect'
  | 'warp'
  | 'nova'
  | 'boss'
  | 'laser'
  | 'hurt'
  | 'shield'
  | 'clear'
  | 'tick'
  | 'change'
  | 'lost'
  | 'won'
export type Foe = {
  id: number
  kind: number
  x: number
  y: number
  hp: number
  max: number
  time: number
  col: number
  row: number
  dive: number
  vx: number
  vy: number
  flash: number
  path: number
  elite: boolean
  ability: number
  guard: number
  attack: number
  offset: number
  cargo?: Drop
  transformed?: boolean
  hidden: boolean
  aimX: number
  aimY: number
  channel: number
  pullX: number
  pullY: number
}
export type Particle = {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  ttl: number
  color: number
  size: number
  kind: number
}
type Shot = {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  kind: number
  damage: number
  hit: number
  radius: number
  parried?: boolean
  grazed?: boolean
  close?: boolean
  power: number
  bounce: number
  pierce: number
  targets?: number[]
}
export type Drop = { x: number; y: number; kind: number; tier?: number }
export type AreaKind =
  | 'fire'
  | 'mine'
  | 'meteor'
  | 'gravity'
  | 'vortex'
  | 'danger'
  | 'blast'
  | 'lightning'
  | 'rockfall'
  | 'gate'
  | 'capital'
export type Zone = {
  x: number
  y: number
  kind: AreaKind
  time: number
  duration: number
  size: number
  tick: number
}
export type Link = { x: number; y: number; x2: number; y2: number; color: number; life: number }
type Beam = { x: number; time: number }
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export const fmt = (n: number, len = 2) => String(n).padStart(len, '0')
export const HP = 5,
  WAVES = 3
export const SECOND_ACT = 5
export const bounds = { left: 35, right: 965, top: 107, bottom: 597 }
const PI = Math.PI

// Dense, bounded storage. Removal swaps the final live slot into the hole.
class Pool<T extends object> {
  list: T[]
  count = 0
  constructor(size: number, create: () => T) {
    this.list = Array.from({ length: size }, create)
  }
  take() {
    if (this.count === this.list.length) return this.list[this.count - 1]
    return this.list[this.count++]
  }
  remove(i: number) {
    const t = this.list[i]
    this.list[i] = this.list[--this.count]
    this.list[this.count] = t
  }
  clear() {
    this.count = 0
  }
}

export class Campaign {
  flight = flightState()
  get daily() {
    return this.flight.daily
  }
  get opening() {
    return !this.daily && !this.round && !this.sector
  }
  extras = 0
  contract = 0
  progress = 0
  paid = false
  nearMiss = 0
  completed = 0
  get contractGoal() {
    return [190, 11, 5, 4, 36][this.contract]
  }
  get contractName() {
    return ['Bajas', 'Cápsulas', 'Novas', 'Roces', 'Racha'][this.contract]
  }
  get contractLabel() {
    return this.contractName + ' ' + Math.min(this.progress, this.contractGoal) + '/' + this.contractGoal
  }
  get contractTask() {
    return [
      'Destruye 190 naves',
      'Recoge 11 cápsulas',
      'Activa 5 novas',
      'Esquiva 4 balas por muy poco',
      'Encadena 36 bajas',
    ][this.contract]
  }
  get cores() {
    return this.enemies.filter((e) => e.kind === K.Core).length
  }
  private tally(id: number) {
    if (this.daily || this.paid || this.contract !== id) return
    if (id === 4) this.progress = Math.max(this.progress, this.chain)
    else this.progress++
    if (this.progress >= this.contractGoal) {
      this.completed++
      this.paid = true
      this.credits += 180
      this.note('Contrato · +180 créditos')
      this.cue('unlock')
    }
  }
  craft = 0
  unlocked = 1
  credits = 0
  stock = -1
  rerolls = 0
  round = 0
  runSeed = 0
  elites = 0
  hunterVisits = 0
  hunterCleared = false
  hunterDue = -1
  hunterWave = 0
  sectorTime = 0
  zoneTime = 0
  hazard = 0
  ghostX = 500
  ghostY = 590
  revive = true
  cloak = 0
  reflector = 0
  reflectTime = 0
  barrier = 0
  arcTime = 0
  burnTime = 0
  gravityTime = 0
  mineTime = 0
  orbitTime = 0
  meteorTime = 0
  fireTime = 0
  bossTotal = 0
  shotsFired = 0
  zones: Zone[] = []
  links: Link[] = []
  get stage() {
    return this.daily ? 5 : this.round ? 14 : this.sector
  }
  get speed() {
    return (this.craft === 1 ? 1.3 : this.craft === 2 ? 0.88 : 1) * (this.upgrades.has(25) ? 1.2 : 1)
  }
  get invisible() {
    return this.cloak > 0 || (this.craft === 3 && this.sectorTime % 9 >= 7)
  }
  get slowdown() {
    return this.upgrades.has(19) && this.hp <= 2 ? 0.5 : 1
  }
  get fusionNames() {
    return fusions
      .filter(
        (f) => f.ids.every((id) => this.upgrades.has(id)) && (f.weapon < 0 || this.weapon === f.weapon),
      )
      .map((f) => f.name)
  }
  get rerollPrice() {
    return 90 + 70 * this.rerolls
  }
  get stockPrice() {
    return (prices[tiers[this.stock]] ?? 0) + 120 * this.extras ** 2
  }
  get lives() {
    return (
      HP + (this.upgrades.has(2) ? 2 : 0) + (this.upgrades.has(24) ? 2 : 0) + (this.craft === 2 ? 2 : 0)
    )
  }
  get guardianHealth() {
    let hp = 0
    for (const e of this.enemies) if (isBoss(e.kind)) hp += e.hp
    return this.bossTotal ? hp / this.bossTotal : 0
  }
  phase: Phase = 'wave'
  sector = 0
  wave = 0
  score = 0
  kills = 0
  chain = 0
  comboTime = 0
  weapon = 0
  x = 500
  y = 598
  vx = 0
  vy = 0
  travel = 0
  startSector = 0
  spawned = 0
  rearTime = 0
  hp = HP
  shield = false
  charge = 0
  turbo = 0
  invuln = 0
  shock = 0
  shockX = 0
  shockY = 0
  shake = 0
  flash = 0
  clock = 0
  elapsed = 0
  timer = 0
  weaponTime = 0
  missileTime = 0
  droneTime = 0
  enemyTime = 0
  attack = 0
  formationTime = 0
  formation = 0
  get waveDuration() {
    return this.daily ? 18 : this.round ? 11 + this.wave * 2 : 15 + this.wave * 2 + this.sector * 0.35
  }
  get waveProgress() {
    return this.wave === WAVES ? 1 : clamp(this.clock / this.waveDuration, 0, 1)
  }
  nextDrop = 6
  dropIndex = 0
  uid = 0
  toast = ''
  toastTime = 0
  intro = 0
  portrait = false
  enemies: Foe[] = []
  shots = new Pool<Shot>(448, () => ({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    kind: 0,
    damage: 0,
    hit: 0,
    radius: 0,
    power: 0,
    bounce: 0,
    pierce: 0,
  }))
  sparks = new Pool<Particle>(960, () => ({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    ttl: 0,
    color: 0,
    size: 0,
    kind: 0,
  }))
  drops: Drop[] = []
  beams: Beam[] = []
  upgrades = new Set<number>()
  choices: number[] = []
  private checkpoint = {
    score: 0,
    kills: 0,
    charge: 0,
    hp: HP,
    credits: 0,
    elites: 0,
    hunterCleared: false,
    hunterVisits: 0,
    spawned: 0,
    elapsed: 0,
    completed: 0,
  }
  private seed = 0
  cue: (id: Cue, v?: number, x?: number) => void = () => {}
  get multiplier() {
    return Math.min(5, 1 + Math.floor(this.chain / 5))
  }
  get boss() {
    return this.wave === WAVES ? this.enemies.find((e) => isBoss(e.kind)) : undefined
  }
  get live() {
    return this.phase === 'wave' || this.phase === 'boss'
  }
  get scale() {
    return this.portrait ? 1.4 : 1
  }
  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  startDaily(day: number) {
    const route = sortie(day)
    this.start(route.weapon, route.sector, route.craft, day, true)
  }
  start(weapon = 0, secondAct: boolean | number = false, craft = 0, seed = 1, daily = false) {
    this.flight = flightState(daily)
    const from =
      typeof secondAct === 'boolean'
        ? secondAct
          ? SECOND_ACT
          : 0
        : clamp(Math.trunc(secondAct), 0, sectors.length - 1)
    this.craft = craft
    this.runSeed = seed >>> 0
    this.startSector = this.sector = from
    this.extras =
      this.completed =
      this.credits =
      this.elites =
      this.hunterVisits =
      this.round =
      this.spawned =
      this.score =
      this.kills =
      this.elapsed =
        0
    this.charge = craft === 0 ? 25 : 0
    this.hunterCleared = false
    this.weapon = weapon
    this.upgrades.clear()
    const preset = [0, 1, 2, 3, 4, 11, 15, 7, 9, 13, 16, 19, 23, 21]
    for (const id of daily ? sortie(seed).modules : preset.slice(0, from)) this.upgrades.add(id)
    this.hp = this.lives
    this.beginSector()
  }
  serialize() {
    // Capture simulation state only, including the RNG and the current shop offer.
    const { shots, sparks, upgrades, cue, portrait, ...state } = this
    return JSON.stringify({
      version: 3,
      state,
      upgrades: [...upgrades],
      shots: shots.list.slice(0, shots.count),
    })
  }
  static restore(raw: string) {
    try {
      const data = JSON.parse(raw)
      const g = new Campaign()
      const s = data.state
      if (
        data.version !== 3 ||
        !s ||
        !sectors[s.sector] ||
        !ships[s.craft] ||
        !Number.isInteger(s.wave) ||
        s.wave < 0 ||
        s.wave > 3 ||
        !['wave', 'boss', 'clear', 'upgrade', 'won', 'lost'].includes(s.phase) ||
        !Number.isInteger(s.weapon) ||
        s.weapon < 0 ||
        s.weapon > 2 ||
        !Array.isArray(data.upgrades) ||
        !data.upgrades.every((id: number) => Number.isInteger(id) && modules[id]) ||
        !Array.isArray(data.shots) ||
        data.shots.length > g.shots.list.length ||
        !Array.isArray(s.enemies) ||
        s.enemies.some((e: Foe) => !Number.isInteger(e.kind) || e.kind < 0 || e.kind > K.Core)
      )
        return null
      // Version 3 saves from before the Aurora update have no wing or phase state.
      if (s.flight === undefined)
        s.flight = { ...flightState(), peakChain: s.chain, pilot: (s.runSeed + s.sector + s.round) % 3 }
      if (
        !s.flight ||
        !Number.isInteger(s.flight.pilot) ||
        s.flight.pilot < 0 ||
        s.flight.pilot > 2 ||
        !['waiting', 'active', 'rescued', 'missed'].includes(s.flight.distress) ||
        Object.entries(flightState()).some(([k, v]) => typeof s.flight[k] !== typeof v) ||
        !Number.isInteger(s.flight.stolen) ||
        s.flight.stolen < 0 ||
        s.flight.stolen > 12
      )
        return null
      for (const field of Object.keys(g)) {
        if (['cue', 'portrait', 'shots', 'sparks', 'upgrades'].includes(field)) continue
        const current = g[field as keyof Campaign],
          value = s[field]
        if (typeof current !== typeof value || Array.isArray(current) !== Array.isArray(value))
          return null
        Reflect.set(g, field, value)
      }
      g.upgrades = new Set(data.upgrades)
      for (const shot of data.shots) Object.assign(g.shots.take(), shot)
      return g
    } catch {
      return null
    }
  }
  retry() {
    if (this.phase !== 'lost') return
    Object.assign(this, this.checkpoint)
    this.beginSector()
  }
  private offer(previous: number[] = []) {
    const available = modules.map((_, i) => i).filter((i) => !this.upgrades.has(i) && i !== this.stock)
    const fresh = available.filter((id) => !previous.includes(id))
    const pool = fresh.length >= 3 ? fresh : available
    this.choices = []
    while (this.choices.length < 3 && pool.length) {
      const weights = pool.map((id) => [10, 8, 5, 3][tiers[id]])
      let value = this.random() * weights.reduce((a, b) => a + b, 0)
      let n = 0
      while (n < pool.length - 1 && (value -= weights[n]) > 0) n++
      this.choices.push(pool.splice(n, 1)[0])
    }
  }
  private shop() {
    this.phase = 'upgrade'
    this.rerolls = 0
    this.stock = -1
    this.offer()
    const stock = modules
      .map((_, i) => i)
      .filter((id) => !this.upgrades.has(id) && !this.choices.includes(id))
    if (stock.length) this.stock = stock[Math.floor(this.random() * stock.length)]
    this.hp = Math.min(this.lives, this.hp + 2)
    this.cue('clear')
  }
  private install(id: number) {
    const old = this.lives
    this.upgrades.add(id)
    this.hp += this.lives - old
    this.cue('collect')
  }
  buy(action: 'repair' | 'reroll' | 'extra') {
    if (this.phase !== 'upgrade') return false
    if (action === 'repair' && this.credits >= 65 && this.hp < this.lives) {
      this.credits -= 65
      this.hp++
    } else if (
      action === 'reroll' &&
      this.credits >= this.rerollPrice &&
      this.upgrades.size + this.choices.length + Number(this.stock !== -1) < modules.length
    ) {
      this.credits -= this.rerollPrice
      this.rerolls++
      this.offer(this.choices)
    } else if (action === 'extra' && this.stock >= 0 && this.credits >= this.stockPrice) {
      this.credits -= this.stockPrice
      this.extras++
      this.install(this.stock)
      this.stock = -1
    } else return false
    this.cue('tick')
    return true
  }
  choose(index: number) {
    const id = this.choices[index]
    if (this.phase !== 'upgrade' || id === undefined) return
    this.install(id)
    this.sector++
    this.beginSector()
  }
  hyperspace() {
    if (this.daily) return false
    if (this.phase !== 'won' && !(this.round && this.phase === 'clear')) return false
    this.round++
    this.sector = Math.floor(this.random() * sectors.length)
    this.hp = Math.min(this.lives, this.hp + 2)
    this.beginSector()
    return true
  }
  private beginSector() {
    this.flight = flightState(this.daily)
    this.flight.pilot = this.daily
      ? sortie(this.runSeed).pilot
      : (this.runSeed + this.sector + this.round) % 3
    const {
      score,
      kills,
      charge,
      hp,
      credits,
      elites,
      hunterCleared,
      hunterVisits,
      spawned,
      elapsed,
      completed,
    } = this
    this.checkpoint = {
      score,
      kills,
      charge,
      hp,
      credits,
      elites,
      hunterCleared,
      hunterVisits,
      spawned,
      elapsed,
      completed,
    }
    this.seed = (0x9fe5 + this.sector * 263 + this.runSeed + this.round * 137) >>> 0
    this.contract = (this.runSeed + this.sector + this.round) % 5
    this.progress = this.nearMiss = 0
    this.paid = false
    this.phase = 'wave'
    this.travel = this.vy = this.formation = this.rearTime = this.sectorTime = 0
    this.cloak =
      this.reflector =
      this.reflectTime =
      this.barrier =
      this.arcTime =
      this.burnTime =
      this.gravityTime =
      this.mineTime =
      this.orbitTime =
      this.fireTime =
      this.bossTotal =
      this.shotsFired =
        0
    this.meteorTime = 2.8
    this.revive = true
    this.wave = 0
    this.ghostX = this.x = 500
    this.ghostY = this.y = 594
    this.shield = false
    this.clock = this.shake = this.flash = this.vx = this.invuln = this.turbo = this.toastTime = 0
    this.missileTime = 1.3
    this.shock = this.comboTime = this.chain = this.droneTime = this.weaponTime = 0
    this.nextDrop = 6
    this.dropIndex = 0
    this.zones.length = this.links.length = 0
    this.sparks.clear()
    this.drops.length = this.enemies.length = this.beams.length = 0
    this.shots.clear()
    this.enemyTime = this.opening ? 3.25 : 1.45
    this.formationTime = 0.75
    if (
      !this.daily &&
      !this.round &&
      !this.hunterCleared &&
      this.sector > 0 &&
      this.sector >= this.hunterVisits * 2 &&
      (this.random() < 0.54 ||
        this.sector - this.startSector >= this.hunterVisits * 3 + 2 ||
        this.sector >= 12)
    ) {
      this.hunterDue = 4 + this.random() * 4
      this.hunterWave = Math.floor(this.random() * 2)
    } else this.hunterDue = -1
    this.nextWave()
    for (const lead of [3.25, 2.18, 1.1]) this.squadron(lead)
    this.cue('warp')
  }
  private unlock(ship: number) {
    if (this.daily || this.unlocked & (1 << ship)) return
    this.unlocked |= 1 << ship
    this.note(ships[ship].name + ' desbloqueada')
    this.cue('unlock')
  }
  private enemy(kind: number, col: number, row: number, hp: number, path: number, age = 0) {
    const e: Foe = {
      id: ++this.uid,
      kind,
      col,
      row,
      x: 500,
      y: -65,
      hp,
      max: hp,
      time: age,
      flash: 0,
      path,
      elite: false,
      ability: 1.55,
      guard: 0,
      attack: 0,
      offset: 0,
      hidden: false,
      aimX: 0,
      aimY: 0,
      channel: 0,
      pullX: 0,
      pullY: 0,
      dive: 0,
      vx: 0,
      vy: 0,
    }
    if (isBoss(kind)) this.enemies.unshift(e)
    else this.enemies.push(e)
    this.spawned++
    this.moveFoe(e, 0)
    return e
  }
  // The next squadron is launched on a timer even if the previous one is still alive.
  private squadron(lead = 0) {
    const r = this.formation++
    const escort = this.phase === 'boss'
    const path = escort
      ? 5
      : this.round
        ? Math.floor(this.random() * 5)
        : (this.sector * 2 + this.wave + Math.floor(r / 3)) % 5
    const n = escort ? 4 : 8 + ((r + this.sector) % 3)
    const special =
      r < (this.opening ? 6 : 2) || escort
        ? -1
        : Math.floor((this.daily ? routeRoll(this.runSeed, 110 + r) : this.random()) * n)
    const pool = this.round ? specialists.length : Math.min(specialists.length, 5 + this.sector * 2)
    const roll = this.round
      ? Math.floor(this.random() * pool)
      : (r + this.sector * 2 + this.wave * 3) % pool
    for (let i = 0; i < n; i++) {
      const col = i - (n - 1) / 2
      const kind =
        i === special
          ? specialists[roll]
          : (r + this.sector + this.wave + (path === 3 && i % 2 ? 2 : 0)) % 5
      const base = (kind === 2 ? 3 : kind === 0 ? 1 : 2) + Math.floor(this.stage * 0.87)
      const elite =
        (this.daily ? routeRoll(this.runSeed, 1200 + r * 12 + i) : this.random()) <
        (this.round ? 0.045 : 0.012 + this.stage * 0.0014)
      let health = (base + (kind >= 20 ? 2 : 0)) * (elite ? 2.7 : 1) * (1 + this.round * 0.11)
      if (kind === K.Tank || kind === K.Mother) health *= 2
      const e = this.enemy(kind, col, r, Math.ceil(health), path, lead)
      e.elite = elite
      if (kind === K.Worm) {
        for (let seg = 1; seg <= 5; seg++) {
          const part = this.enemy(K.Segment, col, r, base, path, lead)
          part.offset = seg
        }
      }
    }
  }
  private nextWave() {
    this.clock = 0
    if (this.upgrades.has(2) || (!this.round && this.sector === 0)) this.shield = true
    const boss = this.wave === WAVES
    this.phase = boss ? 'boss' : 'wave'
    this.intro = boss ? 1.5 : 1.04
    this.hazard = this.daily
      ? sortie(this.runSeed).hazards[Math.min(2, this.wave)]
      : this.round
        ? Math.floor(this.random() * 6)
        : [
            [0, 0, 1],
            [5, 1, 3],
            [3, 0, 5],
            [0, 5, 4],
            [1, 3, 2],
            [2, 4, 1],
            [1, 5, 0],
            [5, 0, 3],
            [3, 1, 4],
            [0, 5, 1],
            [2, 4, 2],
            [1, 3, 5],
            [3, 2, 1],
            [4, 2, 4],
            [3, 5, 4],
          ][this.sector][Math.min(this.wave, WAVES - 1)]
    this.zoneTime = this.opening && !this.wave ? 6 : 3.2
    if (boss) {
      if (this.flight.distress === 'rescued' && this.flight.pilot === 2) {
        this.shield = true
        this.invuln = Math.max(this.invuln, 2)
        this.cue('uplink')
      }
      this.zones = this.zones.filter((z) => ['fire', 'mine', 'meteor', 'gravity'].includes(z.kind))
      this.attack = 0
      this.formationTime = 4.2
      const count = this.round ? (this.round % 3 === 0 ? 3 : 2) : 1
      for (let index = 0; index < count; index++) {
        const s = (this.sector + index * 5) % sectors.length
        const hp = this.daily
          ? 940
          : this.round
            ? Math.round((1240 + sectors[s].hp * 0.24) * (1 + this.round * 0.17))
            : sectors[s].hp
        const e = this.enemy(5 + s, 0, index, hp, 0)
        e.offset = count
        e.ability = 1.95 + index * 0.47
        this.bossTotal += hp
      }
      this.cue('boss')
    }
  }
  select(w: number) {
    if (w < 0 || w > 2 || w === this.weapon) return
    this.weapon = w
    this.cue('change', w)
  }
  private note(message: string) {
    this.toast = message
    this.toastTime = 1.3
  }
  private spark(
    x: number,
    y: number,
    vx: number,
    vy: number,
    color: number,
    size: number,
    life: number,
    kind = 0,
  ) {
    // Reserve room for hit flashes and rings when a nova clears a large formation.
    if (this.sparks.count >= this.sparks.list.length - (kind === 0 ? 160 : 1)) return
    const p = this.sparks.take()
    p.x = x
    p.y = y
    p.vx = vx
    p.vy = vy
    p.color = color
    p.size = size
    p.life = p.ttl = life
    p.kind = kind
  }
  private burst(x: number, y: number, color: number, n: number) {
    this.spark(x, y, 0, 0, color, n * 4, 0.26, 1)
    this.spark(x, y, 0, 0, 0xfffbcd, n * 2.7, 0.12, 2)
    for (let i = 0; i < n; i++) {
      const a = this.random() * PI * 2,
        s = 32 + this.random() * (n > 25 ? 290 : 160)
      this.spark(
        x,
        y,
        Math.cos(a) * s,
        Math.sin(a) * s,
        i % 4 ? color : 0xffffcf,
        2 + this.random() * 6,
        0.22 + this.random() * 0.37,
      )
    }
  }
  private bolt(x: number, y: number, vx: number, vy: number, kind: number, damage = 1, radius = 5) {
    const b = this.shots.take()
    b.x = x
    b.y = y
    const slow = kind >= 5 && this.upgrades.has(8) ? 0.8 : 1
    b.vx = vx * slow
    b.vy = vy * slow
    b.kind = kind
    b.damage = damage
    b.radius = radius
    b.life = 5
    b.hit = -1
    b.targets = undefined
    b.parried = false
    b.grazed = false
    b.close = false
    b.bounce = kind < 3 && this.upgrades.has(14) ? 1 : 0
    b.pierce = kind < 2 && this.upgrades.has(21) ? 1 : 0
    b.power = kind === 2 && this.upgrades.has(21) ? 1.35 : 1
    if (kind < 3 && this.upgrades.has(22) && ++this.shotsFired % 5 === 0) b.power *= 3
    return b
  }
  private shoot() {
    const s = this.stage
    const multi = (this.upgrades.has(3) ? 1.3 : 1) * (this.turbo > 0 ? 1.65 : 1) * (1 + s * 0.052)
    const strength = (1 + s * 0.32) * (this.upgrades.has(9) ? 1.25 : 1) * (this.craft === 2 ? 1.2 : 1)
    this.weaponTime = [0.147, 0.255, 0.352][this.weapon] / multi
    const volley = (x: number, y: number, power: number) => {
      if (this.weapon === 0) {
        for (const d of [-1, 1]) this.bolt(x + d * 10, y, 0, -810, 0, power)
        if (s >= 2) this.bolt(x, y - 8, 0, -840, 0, 0.72 * power)
      } else if (this.weapon === 1) {
        const spread = s >= 3 ? 3 : 2
        for (let j = -spread; j <= spread; j++)
          this.bolt(x + j * 5, y, 132 * j, -660 + Math.abs(j) * 22, 1, power * 0.93)
      } else this.bolt(x, y, 0, -515, 2, power * (3.8 + s * 0.26), 16 + s * 1.6)
    }
    volley(this.x, this.y - 18, strength)
    if (this.upgrades.has(18)) volley(this.ghostX, this.ghostY - 12, strength * 0.45)
    if (this.craft === 4)
      for (const d of [-1, 1]) this.bolt(this.x + d * 21, this.y - 5, 165 * d, -720, 4, strength * 0.65)
    this.cue('shot', this.weapon, this.x)
  }
  get jumpDelay() {
    return this.flight.distress === 'rescued' && this.flight.pilot === 0
      ? PHASE_COOLDOWN / 2
      : PHASE_COOLDOWN
  }
  dash(dx = 0, dy = 0) {
    const f = this.flight
    if (!this.live || f.cooldown > 1e-8 || f.phase > 0) return false
    if (!dx && !dy && Math.hypot(this.vx, this.vy) > 60) {
      dx = this.vx
      dy = this.vy
    }
    const len = Math.hypot(dx, dy) || 1
    f.fromX = this.x
    f.fromY = this.y
    f.toX = clamp(this.x + (174 * dx) / len, bounds.left, bounds.right)
    f.toY = clamp(this.y + (174 * dy) / len, bounds.top, bounds.bottom)
    if (Math.hypot(f.toX - this.x, f.toY - this.y) < 24) {
      f.toX = this.x + (this.x > 500 ? -174 : 174)
      f.toY = this.y
    }
    f.jumps++
    f.cooldown = this.jumpDelay
    f.phase = PHASE_TIME
    this.vx = this.vy = 0
    this.invuln = Math.max(this.invuln, 0.37)
    this.cue('drift', 0, this.x)
    return true
  }
  private crew(dt: number) {
    const f = this.flight
    if (f.stolen && (f.orbit -= dt) <= 0) {
      const count = f.stolen
      for (let j = 0; j < count; j++) {
        const a = (j * Math.PI * 2) / count
        const dx = Math.cos(a),
          dy = Math.sin(a)
        this.bolt(
          this.x + dx * 38,
          this.y + dy * 34,
          dx * 290,
          -410 + dy * 120,
          3,
          10 + this.stage * 1.6,
          9,
        ).parried = true
      }
      f.stolen = 0
      f.returned += count
      f.lastCapture = this.sectorTime
      this.cue('returnfire', 0, this.x)
    }
    if (
      f.distress === 'waiting' &&
      this.phase === 'wave' &&
      (this.opening ? this.sectorTime > 9 : this.wave === 1 && this.clock > 1.3)
    ) {
      f.distress = 'active'
      f.beaconLeft = 9
      f.side = this.x > 500 ? -1 : 1
      f.beaconX = 500 + f.side * 245
      f.beaconY = 243
      f.lastCall = this.sectorTime
      this.cue('uplink', 0, f.beaconX)
    }
    if (f.distress === 'active') {
      f.beaconLeft -= dt
      f.beaconY += dt * 25
      f.beaconX = 500 + f.side * (245 + 43 * Math.sin((9 - f.beaconLeft) * 1.13))
      if (Math.hypot(this.x - f.beaconX, this.y - f.beaconY) < 57 * this.scale) {
        f.distress = 'rescued'
        f.lastCall = this.sectorTime
        f.wingX = f.beaconX
        f.wingY = f.beaconY
        if (!this.daily) this.credits += 100
        this.score += 2500
        if (f.pilot === 0) f.cooldown = Math.min(f.cooldown, this.jumpDelay)
        if (f.pilot === 2) this.hp = Math.min(this.lives, this.hp + 2)
        this.invuln = Math.max(this.invuln, 1)
        this.cue('uplink', 0, this.x)
        this.burst(this.x, this.y, 0x68ffcf, 16)
      } else if (f.beaconLeft <= 0 || this.phase !== 'wave') f.distress = 'missed'
    }
    if (f.distress === 'rescued') {
      if (this.x > 887) f.side = -1
      if (this.x < 113) f.side = 1
      f.wingX += (this.x + f.side * 78 - f.wingX) * Math.min(1, dt * 6)
      f.wingY += (this.y + 13 + Math.sin(this.sectorTime * 3) * 8 - f.wingY) * Math.min(1, dt * 6)
      if (f.pilot === 1 && (f.wingClock -= dt) <= 0) {
        f.wingClock = 1.18
        for (const d of [-1, 1])
          this.bolt(f.wingX + d * 8, f.wingY, d * 165, -390, 3, 6 + this.stage * 0.63, 7)
      }
    }
  }
  get canNova() {
    return this.live && this.charge >= 100 && (this.phase === 'wave' || this.clock > 0.55)
  }
  nova() {
    if (!this.canNova) return false
    this.flight.novas++
    this.charge = 0
    this.tally(2)
    this.shock = 0.74
    this.shockX = this.x
    this.shockY = this.y
    this.shake = 0.24
    this.cue('nova')
    this.invuln = Math.max(this.invuln, 1.15)
    if (this.craft === 6) this.cloak = 2.4
    if (this.upgrades.has(15)) {
      this.reflectTime = 2.1
      for (let i = 0; i < this.shots.count; i++)
        if (this.shots.list[i].kind >= 5) this.reflect(this.shots.list[i])
      this.note('Supernova reflectante')
    } else this.shots.clear()
    this.beams.length = 0
    this.zones = this.zones.filter((z) => z.kind !== 'danger' && z.kind !== 'lightning')
    const boost = this.upgrades.has(5)
    if (boost) this.turbo = 6
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i]
      if (e.y < 0) continue
      this.damage(i, (isBoss(e.kind) ? 22 + this.stage * 10 : 4 + this.stage) * (boost ? 2 : 1), true)
    }
    return true
  }
  private damage(index: number, damage: number, nova = false) {
    const e = this.enemies[index]
    if (!e || !this.live) return
    const boss = isBoss(e.kind)
    if (e.hidden && !nova) return
    if (e.guard > 0 && !nova) damage *= 0.26
    if (this.upgrades.has(28)) damage *= boss ? 1.2 : e.elite ? 1.5 : 1
    if (boss && !this.round) {
      // A shield generator on each wing absorbs most damage to the centre.
      if (e.transformed && this.cores > 0) damage *= 0.11
      if (!e.transformed && e.hp - damage <= e.max * 0.5) {
        damage = e.hp - e.max * 0.5
        e.transformed = true
        e.ability = 0.48
        for (const d of [-1, 1]) {
          const core = this.enemy(K.Core, d, 0, Math.ceil(e.max * 0.04 + 2), 0)
          core.x = e.x + d * 118
          core.y = e.y + 53
        }
        this.cue('warning')
        this.note('¡Destruye los núcleos!')
      }
    }
    e.hp -= damage
    if (e.kind === K.Hunter && this.hunterVisits < 3 && e.hp < e.max * 0.22) {
      this.burst(e.x, e.y, 0xaa68ff, 22)
      this.enemies.splice(index, 1)
      this.note('Nox ha escapado')
      this.cue('warp')
      return
    }
    e.flash = 0.07
    if (!nova)
      this.charge = Math.min(
        100,
        this.charge + (boss ? damage * 0.073 : 0.27) * (this.upgrades.has(4) ? 2 : 1),
      )
    if (e.hp > 0) {
      if (!nova) this.cue('hit')
      return
    }
    this.enemies.splice(index, 1)
    this.burst(e.x, e.y, foeColor(e.kind), boss ? 68 : 13)
    this.shake = Math.max(this.shake, boss ? 0.45 : 0.035)
    this.cue('boom', boss ? 2 : 1, e.x)
    this.kills++
    this.credits += (boss ? 120 : e.elite ? 14 : 1) + (this.upgrades.has(26) ? 1 : 0)
    if (this.kills >= 500) this.unlock(2)
    if (e.elite && ++this.elites >= 8) this.unlock(3)
    if (e.kind === K.Hunter) {
      this.hunterCleared = true
      this.credits += 350
      this.unlock(6)
    }
    if (e.kind === K.Thief && e.cargo) this.drops.push({ ...e.cargo, x: e.x, y: e.y })
    if (e.kind === K.Split && e.y < 610)
      for (const sign of [-1, 1])
        for (const tilt of [-1, 1]) this.spawnChild(e, sign * 118, tilt * 97 + 65)
    if (this.upgrades.has(16) && this.kills % 32 === 0) this.hp = Math.min(this.lives, this.hp + 1)
    if (
      this.upgrades.has(7) &&
      (this.kills - this.checkpoint.kills) % 45 === 0 &&
      this.hp < this.lives
    ) {
      this.hp++
      this.note('+1 vida')
    }
    this.chain++
    this.flight.peakChain = Math.max(this.flight.peakChain, this.chain)
    this.tally(0)
    this.tally(4)
    this.comboTime = 2.8
    this.score += boss ? 5000 * (this.stage + 1) : (e.elite ? 500 : 100) * this.multiplier
    if (!boss) {
      if (!nova) this.charge = Math.min(100, this.charge + 1.4 * (this.upgrades.has(4) ? 2 : 1))
      if (--this.nextDrop <= 0 || (e.elite && this.random() < 0.42)) {
        this.nextDrop = 12 + Math.floor(this.random() * 5)
        const kind = [0, 1, 2, 0, 2, 1][this.dropIndex++ % 6]
        const roll = this.random()
        const tier = roll < 0.035 ? 3 : e.elite || roll < 0.16 ? 2 : roll < 0.45 ? 1 : 0
        this.drops.push({ x: e.x, y: e.y, kind: kind === 2 && this.hp === this.lives ? 0 : kind, tier })
      }
    }
    if (boss && !this.boss) {
      if (this.daily) {
        this.flight.finishTime = this.elapsed
        this.flight.timeBonus = Math.floor(Math.max(0, LIMIT - this.elapsed) * 1000)
        this.score += this.flight.timeBonus
        this.drops.length = 0
      }
      this.unlock(1)
      if (this.sector - this.startSector >= 3) this.unlock(4)
      if (this.sector === sectors.length - 1 && !this.round) this.unlock(5)
      this.zones.length = 0
      this.phase = 'clear'
      this.timer = 1.9
      this.beams.length = 0
      this.shots.clear()
      this.enemies.length = 0
      for (let i = 0; i < 6; i++)
        this.burst(
          e.x + (this.random() - 0.5) * 190,
          e.y + (this.random() - 0.5) * 75,
          sectors[this.sector].color,
          33,
        )
    }
  }
  private hurt() {
    if (this.invuln > 0 || this.invisible || !this.live) return
    this.burst(this.x, this.y, this.shield ? 0x71fff9 : 0xff6863, 23)
    this.shake = 0.23
    this.invuln = 1.8
    if (this.upgrades.has(10)) this.charge = Math.min(100, this.charge + 40)
    if (this.shield) {
      this.cue('shield')
      this.shield = false
      return
    }
    this.hp--
    this.chain = 0
    this.flash = 0.33
    if (this.hp === 0 && this.craft === 5 && this.revive) {
      this.revive = false
      this.hp = 3
      this.charge = 100
      this.invuln = 3
      this.cue('collect')
      this.note('¡Fénix renace!')
    } else if (this.hp === 0) {
      this.phase = 'lost'
      this.cue('lost')
    } else this.cue('hurt')
  }
  private collect(i: number) {
    const d = this.drops[i]
    this.drops.splice(i, 1)
    this.tally(1)
    this.score += 250
    this.burst(this.x, this.y, 0xffee87, 12)
    if (d.kind === 0) {
      this.turbo = 7
      this.note('¡Turbo!')
    }
    if (d.kind === 1) {
      this.shield = true
      this.note('Escudo activo')
    }
    if (d.kind === 2) {
      this.hp = Math.min(this.hp + 1, this.lives)
      this.note('+1 vida')
    }
    const tier = d.tier ?? 0
    if (tier) {
      this.credits += tier * 12
      this.charge = Math.min(100, this.charge + tier * 12)
      if (tier >= 2) {
        this.shield = true
        this.turbo = 9
      }
      if (tier === 3) {
        this.hp = Math.min(this.hp + 2, this.lives)
        this.charge = 100
      }
      this.note(['Turbo', 'Escudo', 'Vida'][d.kind] + ' · ' + rarity[tier])
    }
    this.cue('collect')
  }
  private moveFoe(e: Foe, dt: number) {
    const t = (e.time += dt)
    e.flash = Math.max(e.flash - dt, 0)
    if (isBoss(e.kind)) {
      const s = e.kind - 5
      const extra = s >= SECOND_ACT
      const center = extra ? 216 : 196
      const sway = extra ? Math.sin(t * 1.94) * 42 : Math.sin(t * 1.57) * 24
      const phase = t * (0.66 + Math.min(s, 5) * 0.084) + (extra ? 0.44 * Math.sin(t * 0.86) : 0)
      e.x = 500 + Math.sin(phase) * (250 + 24 * Math.sin(t * 1.7))
      e.y = center + sway - 340 * Math.pow(Math.max(0, 1 - t / 1.35), 3)
      if (this.round && e.offset) {
        e.x = ((e.row + 0.5) * 1000) / e.offset + Math.sin(phase) * 82
        e.y += Math.sin(t * 2 + e.row * 3) * 38 + e.row * 20
      }
      return
    }
    if (e.kind === K.Core) {
      const b = this.boss
      if (!b) {
        e.y = 900
        return
      }
      // Wings fold inward periodically so all three weapons can break the shield.
      e.x = b.x + e.col * (73 + 60 * Math.cos(t * 2.7))
      e.y = b.y + 68 + Math.sin(t * 4) * 12
      return
    }
    if (e.kind === K.Hunter) {
      const base = 500 + 315 * Math.sin(t * (0.8 + this.hunterVisits * 0.09))
      let dodge = 0
      for (let i = 0; i < this.shots.count; i++) {
        const b = this.shots.list[i]
        if (b.kind < 5 && b.y > e.y && b.y < e.y + 112 && Math.abs(e.x - b.x) < 32) {
          dodge = e.x > b.x ? 110 : -110
          break
        }
      }
      e.x = clamp(e.x + clamp((base + dodge - e.x) * 3.1, -375, 375) * dt, 56, 944)
      e.y = 185 + Math.sin(t * 2.7) * 67 - 245 * Math.max(0, 1 - t)
      return
    }
    if (e.kind === K.Worm || e.kind === K.Segment) {
      const q = t - e.offset * 0.22
      e.x = 500 + 340 * Math.sin(q * 1.35 + e.row)
      e.y = -45 + q * 93 + Math.sin(q * 3.2) * 24
      return
    }
    if (e.kind === K.Turret) {
      e.y = -145 + e.time * 91
      return
    }
    if (e.dive) {
      e.dive += dt
      if (e.kind === K.Kamikaze) {
        const a = Math.atan2(this.x - e.x, this.y - e.y)
        if (e.dive < 1.38) {
          e.vx = 254 * Math.sin(a)
          e.vy = 254 * Math.cos(a)
        }
        if (e.dive > 1.88 || Math.hypot(e.x - this.x, e.y - this.y) < 39) {
          this.burst(e.x, e.y, 0xff641a, 17)
          if (Math.hypot(e.x - this.x, e.y - this.y) < 61) this.hurt()
          e.y = 820
          return
        }
      }
      e.x += e.vx * dt
      e.y += e.vy * dt
      return
    }
    const c = e.col
    const direction = e.row % 2 ? 1 : -1
    const approach = Math.min(1, t / 1.45)
    let x = 500 + c * 93,
      y = -42 + t * (74 + this.sector * 2.35)
    switch (e.path) {
      case 0:
        x += Math.sin(t * 1.25) * 43 * direction
        y += Math.cos(c * 0.76 + t) * 7
        break
      case 1:
        x += Math.sin(t * 1.4) * 34 * direction
        y += 16 - Math.abs(c) * 10
        break
      case 2:
        x += Math.sin(t * 1.45 + c * 0.66) * 38
        y += Math.cos(t * 1.95 + c * 0.9) * 18
        break
      case 3:
        x += Math.sign(c) * 30 * Math.cos(t * 1.5)
        y += c * 6 * direction
        break
      case 4:
        x += (1 - approach) * direction * 275 + Math.sin(t * 1.1) * 39
        y += Math.abs(c) * 9 - 45
        break
      case 5: // Flanking escorts during boss combat.
        x = 500 + Math.sign(c) * (345 + Math.sin(t * 2.2) * 26) + (Math.abs(c) - 1) * 86
        y += Math.abs(c) * 22
        break
    }
    if (e.kind === K.Scythe) x = 500 + Math.sin(t * 1.27 + e.col) * 408
    if (e.kind === K.Tracker) e.pullX += clamp(this.x - x - e.pullX, -110, 110) * dt * 1.25
    if (e.kind === K.Mother) y *= 0.78
    if (e.kind === K.Ghost) e.hidden = t % 2.25 > 1.3
    if (e.kind === K.Thief) {
      if (e.cargo) {
        e.y -= dt * 240
        return
      }
      const loot = this.drops[0]
      if (loot && t > 0.6) {
        const d = Math.hypot(loot.x - e.x, loot.y - e.y)
        if (d < 34) {
          e.cargo = this.drops.shift()
          this.note('¡Cápsula robada!')
        } else {
          e.x += ((loot.x - e.x) * dt * 285) / d
          e.y += ((loot.y - e.y) * dt * 285) / d
        }
        return
      }
    }
    e.x = x + e.pullX
    e.y = y + e.pullY
    if (e.kind === K.Kamikaze && y > 147) {
      e.dive = 0.01
      return
    }
    if (y > 335 + Math.cos(c) * 17) {
      const strike = (Math.round(c + 5) + e.row * 3) % (this.sector < 4 ? 6 : 5) === 0
      e.dive = 0.01
      if (strike) {
        e.vy = 175 + this.sector * 9
        e.vx = clamp(((this.x - x) * e.vy) / Math.max(150, this.y - y), -180, 180)
      } else {
        // The wing peels away from the centre, leaving corridors to dodge in.
        e.vy = 86 + this.sector * 3
        e.vx = (x < 500 ? -1 : 1) * (320 + Math.abs(c) * 17)
      }
    }
  }
  private spawnChild(e: Foe, vx: number, vy: number) {
    if (this.enemies.length >= 96) return
    const child = this.enemy(K.Child, 0, 0, 1 + Math.floor(this.stage / 3), 0)
    child.x = e.x
    child.y = e.y
    child.dive = 1
    child.vx = vx
    child.vy = vy
  }
  private link(a: { x: number; y: number }, b: { x: number; y: number }, color: number) {
    if (this.links.length < 44) this.links.push({ x: a.x, y: a.y, x2: b.x, y2: b.y, color, life: 0.17 })
  }
  private special(e: Foe, dt: number) {
    if (e.y < 56 || e.y > 650 || e.hidden) return
    if (e.channel > 0) {
      e.channel -= dt
      if (e.channel <= 0) {
        const a = Math.atan2(e.aimX - e.x, e.aimY - e.y)
        this.bolt(e.x, e.y, Math.sin(a) * 545, Math.cos(a) * 545, 5, 1, 10)
        this.cue('laser')
      }
    }
    if ((e.ability -= dt) > 0) return
    e.ability = 1.45
    const aim = Math.atan2(this.x - e.x, this.y - e.y)
    const fire = (a: number, speed: number) =>
      this.bolt(e.x, e.y, Math.sin(a) * speed, Math.cos(a) * speed, 5, 1, 7)
    switch (e.kind) {
      case K.Guard:
        e.ability = 0.28
        for (const v of this.enemies)
          if (v !== e && !isBoss(v.kind) && v.kind !== K.Guard && Math.hypot(e.x - v.x, e.y - v.y) < 110)
            v.guard = 0.34
        break
      case K.Medic: {
        e.ability = 0.42
        const other = this.enemies.find(
          (v) => v !== e && v.hp < v.max && Math.hypot(e.x - v.x, e.y - v.y) < 265,
        )
        if (other) {
          other.hp = Math.min(other.max, other.hp + other.max * 0.17)
          this.link(e, other, 0x68ff86)
        }
        break
      }
      case K.Sniper:
        e.aimX = this.x
        e.aimY = this.y
        e.channel = 0.86
        e.ability = 2.2
        break
      case K.Layer:
        this.zone('danger', e.x, e.y, 5, 35)
        break
      case K.Mother:
        this.spawnChild(e, -80, 175)
        this.spawnChild(e, 80, 175)
        break
      case K.Orb:
        for (let i = 0; i < 8; i++) fire(i * PI * 0.25, 139)
        e.ability = 3
        break
      case K.Twin:
        fire(aim - 0.17, 207)
        fire(aim + 0.17, 207)
        break
      case K.Tank:
        fire(0, 265)
        break
      case K.Turret:
        fire(aim, 198)
        e.ability = 1.9
        break
      case K.Hunter:
        e.ability = 1.58 - this.hunterVisits * 0.21
        for (let i = -this.hunterVisits; i <= this.hunterVisits; i++)
          fire(aim + 0.24 * i, 198 + this.hunterVisits * 18)
        if (this.hunterVisits === 3 && ++e.attack % 3 === 0) this.beams.push({ x: this.x, time: 1.35 })
        break
    }
  }
  private foes(dt: number) {
    const s = this.stage
    if (this.phase === 'wave' && this.clock >= this.waveDuration) {
      this.wave++
      this.nextWave()
    }
    if (
      this.phase === 'wave' &&
      this.hunterDue > 0 &&
      this.wave === this.hunterWave &&
      this.clock > this.hunterDue
    ) {
      this.hunterVisits = Math.min(3, this.hunterVisits + 1)
      this.hunterDue = -1
      const rival = this.enemy(K.Hunter, 0, 0, (31 + 7 * s) * this.hunterVisits, 0)
      rival.ability = 1.6
      this.cue('warning')
      this.note('Nox · Duelo ' + this.hunterVisits + '/3')
    }
    this.formationTime -= dt
    if (this.formationTime <= 0 || !this.enemies.length) {
      this.squadron(this.enemies.length === 0 ? 1.36 : 0)
      this.formationTime =
        this.phase === 'boss'
          ? Math.max(2.5, 5.4 - s * 0.24)
          : Math.max(0.69, 1.19 - s * 0.024 - this.wave * 0.064 - this.round * 0.012)
    }
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i],
        boss = isBoss(e.kind)
      this.moveFoe(e, dt)
      if (!this.live) return
      e.guard = Math.max(0, e.guard - dt)
      if (e.y > 760 || e.x < -60 || e.x > 1060 || (e.y < -70 && (e.kind === K.Child || e.cargo))) {
        this.enemies.splice(i, 1)
        continue
      }
      if (boss) {
        if ((e.ability -= dt) <= 0) this.bossAttack(e)
      } else if (e.kind >= 20) this.special(e, dt)
      if (
        !e.hidden &&
        Math.abs(e.x - this.x) < (boss ? 87 : e.kind === K.Child ? 18 : 30) * this.scale &&
        Math.abs(e.y - this.y) < (boss ? 52 : 23)
      ) {
        this.hurt()
        if (!this.live) return
      }
    }
    this.enemyTime -= dt
    if (this.phase === 'boss') return
    if (this.enemyTime > 0 || this.enemies.length === 0) return
    this.enemyTime =
      Math.max(0.39, 1.03 - s * 0.036 - this.wave * 0.057 - this.round * 0.025) *
      (0.86 + this.random() * 0.3)
    const start = Math.floor(this.random() * this.enemies.length)
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[(start + i) % this.enemies.length]
      if (
        e.dive ||
        e.kind >= 20 ||
        e.y < 76 ||
        e.x < 20 ||
        e.x > 980 ||
        Math.hypot(this.x - e.x, this.y - e.y) < 115
      )
        continue
      const speed = 164 + 13 * s
      const a = Math.atan2(this.x - e.x, this.y - e.y)
      this.bolt(e.x, e.y, Math.sin(a) * speed, Math.cos(a) * speed, 5, 1, 7)
      if (e.kind === 2 || (s >= 5 && this.wave > 0)) {
        for (const d of [-1, 1])
          this.bolt(
            e.x,
            e.y,
            Math.sin(a + d * 0.42) * speed * 0.88,
            Math.cos(a + d * 0.42) * speed * 0.88,
            6,
            1,
            6,
          )
      }
      return
    }
  }
  private bossAttack(b: Foe) {
    const s = b.kind - 5,
      n = b.attack++,
      rage = b.transformed || b.hp < b.max * 0.5
    const speed = 182 + 8 * s + (rage ? 20 : 0) + Math.min(this.round * 8, 115)
    const aim = Math.atan2(this.x - b.x, this.y - b.y)
    b.ability = ((rage ? 0.99 : 1.24) - Math.min(s, 6) * 0.061) * (this.round ? 1.7 : 1)
    const volley = (x: number, count: number, angle: number, spread: number, v: number, kind = 5) => {
      for (let i = 0; i < count; i++) {
        const a = angle + (i - (count - 1) * 0.5) * spread
        this.bolt(x, b.y + 30, v * Math.sin(a), v * Math.cos(a), kind, 1, kind === 5 ? 8 : 6)
      }
    }
    if (b.transformed && n % 3 === 1) {
      volley(b.x, 9, n * 0.47, (2 * PI) / 9, speed * 0.62, 6)
    }
    if (n % 4 === 3 || (s === 3 && n % 2 === 1)) {
      this.beams.push({ x: this.x, time: 1.25 })
      if (s >= 2 || rage) {
        for (const d of [-1, 1])
          this.beams.push({ x: clamp(this.x + d * (s === 4 ? 175 : 240), 30, 970), time: 1.25 })
      }
      this.cue('laser')
      b.ability = 1.58
    } else if (s === 0) {
      volley(b.x, n % 2 ? 7 : 3, n % 2 ? 0 : aim, 0.31, speed)
    } else if (s === 1) {
      for (const d of [-1, 1]) volley(b.x + d * 66, 3, aim - d * 0.2, 0.265, speed)
    } else if (s === 2) {
      volley(b.x, 11, Math.sin(n * 2) * 0.19, 0.225, speed * 0.75, 6)
      volley(b.x, 1, aim, 0, speed * 1.23)
    } else if (s === 3) {
      volley(b.x, 5, aim, 0.28, speed)
      for (const d of [-1, 1]) volley(b.x + d * 92, 3, 0.3 * d, 0.32, speed * 0.76, 6)
    } else if (s === 4) {
      volley(b.x, 9, Math.sin(n) * 0.32, 0.245, speed * 0.8, 6)
      volley(b.x, rage ? 3 : 1, aim, 0.4, speed * 1.16)
    } else if (s === 5) {
      // Alternating gaps in a falling wall, plus fire aimed at the player's last position.
      const gap = (n * 3 + 2) % 10
      for (let lane = 0; lane < 11; lane++)
        if (lane !== gap && lane !== gap + 1) this.bolt(50 + lane * 90, 64, 0, speed * 0.73, 6, 1, 7)
      volley(b.x, rage ? 3 : 1, aim, 0.28, speed)
    } else if (s === 6) {
      for (const d of [-1, 1])
        volley(b.x + d * 93, 5, -d * (0.66 + 0.36 * Math.sin(n)), 0.19, speed * 0.91, 6)
      if (rage || n % 2) volley(b.x, 3, aim, 0.3, speed * 1.1)
    } else if (s === 7) {
      volley(b.x, rage ? 20 : 16, n * 0.53, (2 * PI) / (rage ? 20 : 16), speed * 0.72, 6)
      volley(b.x, 3, aim, 0.22, speed * 1.12)
    } else if (s === 8) {
      for (const d of [-1, 1]) {
        for (let j = 0; j < 4; j++)
          this.bolt(500 - d * 480, 140 + j * 104, d * speed * 0.79, 58 + Math.sin(n + j) * 58, 6, 1, 7)
      }
      volley(b.x, rage ? 5 : 3, aim, 0.23, speed)
    } else if (s === 9) {
      for (const d of [-1, 1])
        volley(b.x + 58 * d, 6, d * 0.48 + Math.sin(n) * 0.32, 0.16, speed * 0.87, 6)
      this.zone('rockfall', this.x, this.y, 1.45, 69)
    } else if (s === 10) {
      for (const d of [-1, 1]) volley(b.x + 92 * d, 4, aim - d * 0.45, 0.195, speed)
      if (n % 2 === 0) this.zone('lightning', this.x, 0, 1.4, 29)
    } else if (s === 11) {
      volley(b.x, 16, n * 0.31, (2 * PI) / 16, speed * 0.78, 6)
      volley(b.x, 9, -n * 0.41, (2 * PI) / 9, speed)
    } else if (s === 12) {
      this.zone('vortex', n % 2 ? 744 : 256, 390, 2.4, 105)
      volley(b.x, 8, aim, 0.16, speed * 0.89)
    } else if (s === 13) {
      for (const d of [-1, 1]) {
        volley(b.x + 88 * d, 6, aim + d * 0.55, 0.21, speed * 0.78, 6)
        this.bolt(b.x + 88 * d, b.y, d * 78, speed, 5, 1, 11)
      }
    } else {
      const angle = Math.sin(n * 0.93) * 0.4
      volley(b.x, 13, angle, 0.21, speed * 0.68, 6)
      for (const d of [-1, 1])
        volley(b.x + d * 78, rage ? 3 : 2, aim - d * 0.2, 0.27, speed * (n % 2 ? 1.12 : 0.9))
    }
  }
  private zone(kind: AreaKind, x: number, y: number, duration: number, size: number) {
    if (this.zones.length >= 60) return
    this.zones.push({ kind, x, y, time: duration, duration, size, tick: 0 })
  }
  private environmentalEvent() {
    const x = 135 + this.random() * 730
    if (this.hazard === 0) {
      for (let j = 0; j < 4; j++) {
        const e = this.enemy(K.Rock, 0, 0, 3 + this.stage, 0)
        e.x = 55 + this.random() * 890
        e.y = -32 - j * 53
        e.dive = 1
        e.vx = (this.random() - 0.5) * 95
        e.vy = 125 + this.random() * 77
      }
    } else if (this.hazard === 1) {
      for (const pos of [x, this.x]) this.zone('lightning', pos, 0, 1.65, 32)
      this.cue('laser')
    } else if (this.hazard === 2) {
      this.zone('gate', 500, 0, 5.6, 210)
      this.cue('laser')
      this.note('¡Al centro!')
    } else if (this.hazard === 3) {
      this.zone('vortex', x, 270 + this.random() * 190, 4.6, 182)
    } else if (this.hazard === 4) {
      this.zone('capital', 500, -145, 10, 510)
      for (const px of [310, 500, 690]) {
        const gun = this.enemy(K.Turret, 0, 0, 14 + this.stage * 2, 0)
        gun.x = px
        gun.ability = 0.35
      }
    } else {
      for (let i = 0; i < 5; i++)
        this.zone(
          'rockfall',
          i ? 85 + this.random() * 830 : this.x,
          i ? 148 + this.random() * 437 : this.y,
          1.45 + i * 0.31,
          64,
        )
      this.cue('laser')
    }
    this.zoneTime = [6.5, 6.6, 9, 8, 14, 7][this.hazard]
  }
  private areaDamage(x: number, y: number, r: number, power: number) {
    for (let i = this.enemies.length - 1; i >= 0 && this.live; i--) {
      const e = this.enemies[i]
      if (e.y >= 35 && Math.hypot(e.x - x, e.y - y) < r + (isBoss(e.kind) ? 64 : 16))
        this.damage(i, power, true)
    }
  }
  private fields(dt: number) {
    if (this.phase === 'wave' && (this.zoneTime -= dt) <= 0 && this.waveDuration - this.clock > 2)
      this.environmentalEvent()
    for (let i = this.links.length - 1; i >= 0; i--)
      if ((this.links[i].life -= dt) <= 0) this.links.splice(i, 1)
    for (let i = this.zones.length - 1; i >= 0 && this.live; i--) {
      const a = this.zones[i]
      a.time -= dt
      const d = Math.hypot(a.x - this.x, a.y - this.y)
      const age = a.duration - a.time
      if (a.kind === 'capital') a.y = -145 + age * 91
      if (a.kind === 'gate') {
        const edge = this.wallWidth(a)
        if (age > 1.1 && (this.x < edge || this.x > 1000 - edge)) this.hurt()
      }
      if (a.kind === 'vortex') {
        const force = (clamp(1 - d / (a.size * 1.7), 0, 1) * 200 * dt) / Math.max(1, d)
        this.x = clamp(this.x + (a.x - this.x) * force, bounds.left, bounds.right)
        this.y = clamp(this.y + (a.y - this.y) * force, bounds.top, bounds.bottom)
        if (d < 32 && age > 0.72) this.hurt()
      }
      if (a.kind === 'lightning' && a.time < 0.38 && Math.abs(this.x - a.x) < a.size) this.hurt()
      if (a.kind === 'danger') {
        a.y += dt * 43
        if (d < 34 && age > 0.45) {
          this.hurt()
          a.time = 0
        }
      }
      if (
        a.kind === 'mine' &&
        age > 0.35 &&
        this.enemies.some((e) => Math.hypot(e.x - a.x, e.y - a.y) < 88)
      )
        a.time = 0
      if (a.kind === 'gravity') {
        for (const e of this.enemies) {
          const dx = a.x - e.x,
            dy = a.y - e.y
          if (isBoss(e.kind) || e.dive || e.y < 45 || dx * dx + dy * dy > a.size * a.size * 2.7) continue
          e.pullX += dx * dt * 3
          e.pullY += dy * dt * 3
        }
      }
      if ((a.kind === 'fire' || a.kind === 'gravity') && (a.tick -= dt) <= 0) {
        this.areaDamage(a.x, a.y, a.size, (a.kind === 'fire' ? 1.35 : 2.6) * (1 + this.stage * 0.2))
        a.tick = 0.22
      }
      if (a.time <= 0) {
        this.zones.splice(i, 1)
        if (a.kind === 'rockfall' || a.kind === 'mine' || a.kind === 'meteor') {
          this.burst(a.x, a.y, a.kind === 'rockfall' ? 0xff6633 : 0x74deff, 21)
          if (a.kind === 'rockfall') {
            if (d < a.size) this.hurt()
          } else this.areaDamage(a.x, a.y, a.size, 11 + this.stage * 2)
        }
      }
    }
  }
  wallWidth(z: Zone) {
    return z.size * clamp(Math.min(z.duration - z.time, z.time) / 1.1, 0, 1)
  }
  private reflect(b: Shot) {
    b.kind = 3
    b.vy = -495
    b.vx *= -1
    b.damage = 3 + this.stage
    b.life = 2
    b.radius = 7
    this.cue('shield')
  }
  private afterHit(x: number, y: number, id: number, kind: number) {
    const u = this.upgrades
    if (u.has(11) && this.arcTime <= 0) {
      this.arcTime = 0.23
      const visited = [id]
      const jumps = kind === 0 ? 4 : 1
      for (let i = 0; i < jumps && this.live; i++) {
        const idx = this.enemies.findIndex(
          (v) => v.y > 46 && !visited.includes(v.id) && !v.hidden && Math.hypot(x - v.x, y - v.y) < 175,
        )
        if (idx < 0) break
        const v = this.enemies[idx]
        this.link({ x, y }, v, 0x68faff)
        x = v.x
        y = v.y
        visited.push(v.id)
        this.damage(idx, 1.8 + this.stage * 0.41, true)
        this.cue('tesla', 0, x)
      }
    }
  }
  private passives(dt: number) {
    const u = this.upgrades
    this.reflector -= dt
    this.reflectTime -= dt
    this.arcTime -= dt
    this.burnTime -= dt
    this.cloak -= dt
    this.gravityTime -= dt
    this.mineTime -= dt
    this.fireTime -= dt
    if (u.has(23)) this.charge = Math.min(100, this.charge + dt * 4)
    if (u.has(27)) {
      this.barrier = this.shield ? 0 : this.barrier + dt
      if (this.barrier >= 14) {
        this.shield = true
        this.barrier = 0
        this.cue('shield')
      }
    }
    this.ghostX += (this.x - this.ghostX) * dt * 4
    this.ghostY += (this.y + 34 - this.ghostY) * dt * 4
    if (u.has(17) && this.mineTime <= 0 && Math.hypot(this.vx, this.vy) > 55) {
      this.zone('mine', this.x, this.y + 23, 2.1, 105)
      this.mineTime = 1.44
    }
    if (this.craft === 5 && this.fireTime <= 0) {
      this.zone('fire', this.x, this.y + 24, 1.15, 45)
      this.fireTime = 0.32
    }
    if (u.has(12) && this.gravityTime <= 0 && this.weapon !== 2) {
      this.zone('gravity', this.x, clamp(this.y - 210, 125, 420), 2.1, 105)
      this.gravityTime = 5.1
    }
    if (u.has(20) && (this.meteorTime -= dt) <= 0 && this.enemies.length) {
      this.meteorTime = 6
      for (let i = 0; i < 3; i++) {
        const e = this.enemies[Math.floor(this.random() * this.enemies.length)]
        this.zone('meteor', e.x, clamp(e.y + 46, 100, 514), 0.46 + i * 0.18, 122)
      }
    }
    if (u.has(29) && (this.orbitTime -= dt) <= 0) {
      this.orbitTime = 0.13
      for (const d of [-1, 1])
        this.areaDamage(
          this.x + d * Math.cos(this.elapsed * 4) * 74,
          this.y + d * Math.sin(this.elapsed * 4) * 57,
          32,
          3 + this.stage * 0.43,
        )
    }
  }
  private track(b: Shot, dt: number) {
    let target: Foe | undefined,
      near = Infinity
    for (const e of this.enemies) {
      const d = (e.x - b.x) ** 2 + (e.y - b.y) ** 2
      if (d < near) {
        target = e
        near = d
      }
    }
    if (!target) return
    const ratio = 580 / Math.max(1, Math.sqrt(near))
    b.vx += ((target.x - b.x) * ratio - b.vx) * dt * 9
    b.vy += ((target.y - b.y) * ratio - b.vy) * dt * 9
    if (this.random() < 0.54) this.spark(b.x, b.y, 0, 55, b.parried ? 0x51efff : 0xffac37, 6, 0.22)
  }
  private projectiles(dt: number) {
    const shots = this.shots
    for (let i = shots.count - 1; i >= 0; i--) {
      const b = shots.list[i]
      if (b.kind === 3) this.track(b, dt)
      const step = b.kind >= 5 ? dt * this.slowdown : dt
      b.x += b.vx * step
      b.y += b.vy * step
      if (b.bounce && (b.y < 46 || b.x < 0 || b.x > 1000)) {
        b.bounce = 0
        if (b.y < 46) {
          b.y = 46
          b.vy *= -1
        }
        if (b.x < 0 || b.x > 1000) {
          b.x = clamp(b.x, 0, 1000)
          b.vx *= -1
        }
      }
      b.life -= dt
      if (b.y < 46 || b.x < 0 || b.x > 1000 || b.y > 730 || b.life <= 0) {
        shots.remove(i)
        continue
      }
      if (b.kind >= 5) {
        const f = this.flight
        if (
          f.phase > 0 &&
          f.stolen < 12 &&
          (b.x - this.x) ** 2 + (b.y - this.y) ** 2 < (47 * this.scale + b.radius) ** 2
        ) {
          shots.remove(i)
          f.stolen++
          f.captured++
          this.score += 150
          f.orbit = 0.64
          this.spark(b.x, b.y, 0, -12, 0x86fff9, 26, 0.17, 1)
          continue
        }
        if (
          this.reflectTime > 0 ||
          (this.upgrades.has(15) &&
            this.reflector <= 0 &&
            Math.hypot(b.x - this.x, b.y - this.y) < 62 * this.scale)
        ) {
          this.reflect(b)
          this.reflector = 1
          continue
        }
        const dist = (b.x - this.x) ** 2 + (b.y - this.y) ** 2
        const outer = (39 * this.scale) ** 2
        if (!b.grazed && dist < outer) b.close = true
        if (b.close && !b.grazed && dist >= outer && !this.invuln && !this.invisible) {
          b.grazed = true
          this.nearMiss++
          this.tally(3)
          this.charge = Math.min(100, this.charge + 3)
          this.spark(b.x, b.y, 0, -18, 0x71fff8, 24, 0.24, 1)
        }
        if (
          Math.abs(b.x - this.x) < ((this.craft === 1 ? 10 : 14) + b.radius) * this.scale &&
          Math.abs(b.y - this.y) < (10 + b.radius) * this.scale
        ) {
          shots.remove(i)
          this.hurt()
          if (!this.live) return
        }
        continue
      }
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j]
        if (e.hidden || b.targets?.includes(e.id) || e.id === b.hit || e.y < 55) continue
        const boss = isBoss(e.kind)
        if (Math.abs(b.x - e.x) > (boss ? 92 : 24) * this.scale + b.radius) continue
        if (Math.abs(b.y - e.y) > (boss ? 42 : 19) + b.radius) continue
        b.hit = e.id
        const kind = b.kind,
          x = b.x,
          y = b.y
        if (kind !== 2 && b.pierce <= 0) shots.remove(i)
        else {
          b.pierce--
          ;(b.targets ??= []).push(e.id)
        }
        this.spark(x, y, 0, 0, b.power >= 3 ? 0xffb837 : 0xfffade, 32, 0.12, 2)
        this.damage(j, b.damage * b.power)
        if (!this.live) return
        if (kind < 3) {
          if (this.upgrades.has(13) && this.burnTime <= 0) {
            this.zone('fire', x, y, 1.45, 51)
            this.burnTime = 0.38
          }
          if (this.upgrades.has(12) && kind === 2 && this.gravityTime <= 0) {
            this.zone('gravity', x, y, 2, 130)
            this.gravityTime = 2.15
          }
          this.afterHit(x, y, e.id, kind)
        }
        if (!this.live) return
        break
      }
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const beam = this.beams[i]
      beam.time -= dt
      if (beam.time <= 0) this.beams.splice(i, 1)
      else if (beam.time < 0.4 && Math.abs(this.x - beam.x) < 38) this.hurt()
    }
  }
  // All positions use a logical 1000 x 720 arena. Inputs are independent of pixel density.
  tick(dt: number, axis: number, target: number | null, axisY = 0, targetY: number | null = null) {
    if (!this.live && this.phase !== 'clear') return
    if (this.daily && this.live && this.elapsed + 1e-8 >= LIMIT) {
      this.flight.timedOut = true
      this.phase = 'lost'
      this.cue('lost')
      return
    }
    if (!this.daily || this.live)
      this.elapsed = this.daily ? Math.min(LIMIT, this.elapsed + dt) : this.elapsed + dt
    this.clock += dt
    this.sectorTime += dt
    this.shake = Math.max(0, this.shake - dt)
    this.flash = Math.max(0, this.flash - dt)
    this.shock = Math.max(0, this.shock - dt)
    this.intro = Math.max(0, this.intro - dt)
    this.toastTime = Math.max(0, this.toastTime - dt)
    this.invuln = Math.max(0, this.invuln - dt)
    this.turbo = Math.max(0, this.turbo - dt)
    if ((this.comboTime -= dt) <= 0) this.chain = 0
    for (let i = this.sparks.count - 1; i >= 0; i--) {
      const p = this.sparks.list[i]
      if ((p.life -= dt) <= 0) {
        this.sparks.remove(i)
        continue
      }
      p.x += p.vx * dt
      p.y += p.vy * dt
    }
    const f = this.flight
    f.cooldown = Math.max(0, f.cooldown - dt)
    if (f.phase > 0) {
      const u = Math.min(1, 1 - (f.phase - dt) / PHASE_TIME)
      const curve = u * u * (3 - 2 * u)
      this.x = f.fromX + (f.toX - f.fromX) * curve
      this.y = f.fromY + (f.toY - f.fromY) * curve
    } else {
      const diagonal = axis && axisY ? Math.SQRT1_2 : 1
      const desired =
        target === null
          ? axis * 545 * diagonal * this.speed
          : clamp((target - this.x) * 23 * this.speed, -1050 * this.speed, 1050 * this.speed)
      const vertical =
        targetY === null
          ? axisY * 545 * diagonal * this.speed
          : clamp((targetY - this.y) * 23 * this.speed, -1050 * this.speed, 1050 * this.speed)
      this.vx += (desired - this.vx) * Math.min(1, dt * 22)
      this.vy += (vertical - this.vy) * Math.min(1, dt * 22)
      this.x = clamp(this.x + this.vx * dt, bounds.left, bounds.right)
      this.y = clamp(this.y + this.vy * dt, bounds.top, bounds.bottom)
    }
    if (this.live) this.crew(dt)
    // Integrate distance so parallax never jumps on a wave or speed change.
    this.travel += dt * (0.056 + this.sector * 0.002 + (this.turbo > 0 ? 0.014 : 0) - this.vy * 0.000036)
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i]
      const delta = this.x - d.x
      if (this.upgrades.has(4)) {
        const pull = Math.min(1, (dt * 420) / Math.max(1, Math.hypot(delta, this.y - d.y)))
        d.x += delta * pull
        d.y += (this.y - d.y) * pull
      } else {
        d.y += dt * 142
        if (Math.abs(delta) < 98) d.x += delta * dt * (Math.abs(d.y - this.y) < 145 ? 7 : 1)
      }
      if (Math.abs(delta) < 46 * this.scale && Math.abs(d.y - this.y) < 32) this.collect(i)
      else if (d.y > 680) this.drops.splice(i, 1)
    }
    if (this.phase === 'clear') {
      if ((this.timer -= dt) > 0) return

      if (this.round) {
        this.hyperspace()
        return
      }
      if (this.daily || this.sector === sectors.length - 1) {
        this.phase = 'won'
        this.cue('won')
        return
      }
      this.shop()
      return
    }
    this.passives(dt)
    if (!this.live) return
    this.foes(dt * this.slowdown)
    if (!this.live) return
    this.fields(dt)
    if (!this.live) return
    if ((this.weaponTime -= dt) <= 0 && this.clock > 0.38) this.shoot()
    if (this.upgrades.has(0) && (this.droneTime -= dt) <= 0) {
      this.droneTime = 0.32
      for (const d of [-1, 1]) this.bolt(this.x + d * 47, this.y, 0, -680, 4, 1.25)
    }
    if ((this.upgrades.has(1) || this.craft === 6) && (this.missileTime -= dt) <= 0) {
      const fusion = this.upgrades.has(0) && this.upgrades.has(1)
      this.missileTime = fusion ? 1.45 : 2
      for (const d of [-1, 1]) {
        this.bolt(this.x + d * 23, this.y, d * 320, -255, 3, 6 + this.stage * 0.58, 9)
        if (fusion) this.bolt(this.x + d * 47, this.y, d * 110, -420, 3, 7 + this.stage * 0.58, 8)
      }
    }
    if (this.upgrades.has(6) && (this.rearTime -= dt) <= 0) {
      this.rearTime = 0.22
      this.bolt(this.x, this.y + 22, 0, 710, 4, 2 + this.sector * 0.5)
    }
    this.projectiles(dt)
    f.phase = Math.max(0, f.phase - dt)
  }
}
