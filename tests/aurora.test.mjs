import test from 'node:test'
import assert from 'node:assert/strict'
import { Campaign, bounds } from '../src/game/campaign.ts'
import { LIMIT, Recorder, dayKey, readTrace, traceAt, sortie } from '../src/game/flight.ts'
import { interceptor, engines } from '../src/orbit/model.ts'
import { position, ready } from './pilot.mjs'
const dt = 1 / 120
function step(g, frames = 1) {
  for (let i = 0; i < frames; i++) g.tick(dt, 0, null)
}

test('Los dos motores comparten posición con los anillos emisores y son simétricos', () => {
  const geometry = interceptor()
  const { position, finish } = geometry.attributes
  assert.equal(engines.length, 2)
  assert.equal(engines[0].x, -engines[1].x)
  for (const port of engines) {
    const points = new Set()
    for (let i = 0; i < position.count; i++) {
      if (finish.getX(i) !== 2 || Math.abs(port.z - position.getZ(i)) > 0.00001) continue
      const x = position.getX(i) - port.x,
        y = position.getY(i) - port.y
      if (Math.abs(Math.hypot(x, y) - 0.515) < 0.00001) points.add(x + ',' + y)
    }
    assert.equal(points.size, 32)
  }
  geometry.dispose()
})

test('Un salto cruza la ráfaga y libera hasta doce misiles guiados, incluso tras recargar', () => {
  const g = new Campaign()
  const sounds = []
  g.cue = (cue) => sounds.push(cue)
  g.start()
  for (let i = 0; i < 13; i++) g.bolt(579, g.y, 0, 0, 5)
  assert.ok(g.dash(1, 0))
  assert.equal(g.dash(1, 0), false)
  step(g, 10)
  assert.equal(g.flight.stolen, 12)
  assert.equal(g.score, 1800)
  const copy = Campaign.restore(g.serialize())
  assert.ok(copy)
  step(g, 14)
  step(copy, 14)
  assert.equal(g.x, 674)
  assert.equal(g.shield, true)
  assert.equal(copy.serialize(), g.serialize())
  step(g, 62)
  assert.equal(g.flight.returned, 12)
  assert.equal(g.flight.stolen, 0)
  assert.equal(g.shots.list.slice(0, g.shots.count).filter((s) => s.parried).length, 12)
  assert.ok(sounds.includes('drift') && sounds.includes('returnfire'))
  assert.ok(!g.dash(0, 1))
  step(g, 394)
  assert.ok(g.dash(0, -1))
})
test('El salto no sale del área de juego ni bloquea la nave al chocar con un borde', () => {
  const g = new Campaign()
  g.start()
  g.x = bounds.right
  g.y = bounds.top
  assert.ok(g.dash(1, -1))
  step(g, 24)
  assert.ok(g.x < bounds.right && g.x > bounds.left)
  assert.equal(g.y, bounds.top)
  g.phase = 'lost'
  g.flight.cooldown = 0
  assert.ok(!g.dash())
})
test('Los guardados anteriores sin escolta conservan el estado de campaña', () => {
  const g = new Campaign()
  g.start(1, 9, 2, 10041)
  step(g, 94)
  const raw = JSON.parse(g.serialize())
  delete raw.state.flight
  const loaded = Campaign.restore(JSON.stringify(raw))
  assert.ok(loaded)
  assert.equal(loaded.daily, false)
  assert.equal(loaded.flight.distress, 'waiting')
  assert.deepEqual(JSON.parse(loaded.serialize()), JSON.parse(g.serialize()))
  raw.state.flight = { ...g.flight, stolen: Infinity }
  assert.equal(Campaign.restore(JSON.stringify(raw)), null)
})

for (const [id, name] of ['Iris', 'Axel', 'Mika'].entries()) {
  test('Rescate de ' + name + ' y efecto de escolta hasta el jefe', () => {
    const g = new Campaign()
    g.start(0, 0, 0, id)
    g.hp = 2
    g.sectorTime = 9
    step(g)
    const f = g.flight
    assert.equal(f.pilot, id)
    assert.equal(f.distress, 'active')
    g.x = f.beaconX
    g.y = f.beaconY
    step(g)
    assert.equal(f.distress, 'rescued')
    assert.equal(g.score, 2500)
    assert.equal(g.credits, 100)
    assert.equal(g.hp, id === 2 ? 4 : 2)
    assert.equal(g.jumpDelay, id === 0 ? 2 : 4)
    assert.equal(g.shots.count, id === 1 ? 2 : 0)
    g.wave = 3
    g.shield = false
    g.nextWave()
    if (id === 2) assert.equal(g.invuln, 2)
    g.phase = 'lost'
    g.retry()
    assert.equal(g.flight.distress, 'waiting')
    assert.equal(g.score, 0)
    assert.equal(g.credits, 0)
  })
}
test('Dejar pasar una señal no castiga y el primer francotirador no aparece al despegar', () => {
  const g = new Campaign()
  g.start()
  step(g, 240)
  assert.ok(!g.enemies.some((e) => e.kind >= 20))
  assert.equal(g.shield, true)
  g.sectorTime = 9
  step(g)
  const before = g.score
  g.flight.beaconLeft = 0.001
  step(g)
  assert.equal(g.flight.distress, 'missed')
  assert.ok(g.score >= before)
})

test('Mismo día, misma nave y ruta, sin desbloqueos permanentes', () => {
  const day = dayKey(new Date(2026, 11, 29, 23, 59))
  assert.equal(day, 20261229)
  const r = sortie(day)
  assert.notDeepEqual(sortie(day + 1), r)
  const g = new Campaign()
  g.startDaily(day)
  assert.equal(g.craft, r.craft)
  assert.equal(g.weapon, r.weapon)
  assert.deepEqual([...g.upgrades], r.modules)
  assert.equal(g.runSeed, day)
  assert.equal(g.waveDuration, 18)
  assert.equal(g.hunterDue, -1)
  const seen = new Set()
  for (let n = 0; n < 120 * 94 && g.phase !== 'lost' && g.phase !== 'won'; n++) {
    seen.add(g.wave)
    if (g.wave < 3) assert.equal(g.hazard, r.hazards[g.wave])
    if (ready(g)) g.nova()
    const [x, y] = position(g)
    g.tick(dt, 0, x, 0, y)
  }
  assert.deepEqual([...seen], [0, 1, 2, 3])
  assert.equal(g.phase, 'won')
  assert.ok(g.flight.finishTime >= 54 && g.flight.finishTime < LIMIT)
  assert.equal(g.flight.timeBonus, Math.floor((LIMIT - g.flight.finishTime) * 1000))
  assert.equal(g.hyperspace(), false)
  assert.equal(g.unlocked, 1)
})
test('El reloj del reto termina a los 90 segundos y el reintento reinicia su estado', () => {
  const g = new Campaign()
  g.startDaily(20261222)
  g.invuln = 100
  g.weaponTime = g.missileTime = g.droneTime = 100
  step(g, 120 * 91)
  assert.equal(g.phase, 'lost')
  assert.equal(g.flight.timedOut, true)
  assert.ok(Math.abs(g.elapsed - LIMIT) < 1e-6)
  g.retry()
  assert.ok(g.daily && !g.flight.timedOut)
  assert.equal(g.elapsed, 0)
  assert.equal(g.flight.timeBonus, 0)
})
test('La estela interpola a diez muestras por segundo y rechaza datos corruptos u obsoletos', () => {
  const r = new Recorder()
  for (let i = 0; i < 120 * 93; i++) r.sample(100 + (i % 300), 300, 1000 + i)
  assert.equal(r.frames.length, 2700)
  const raw = JSON.stringify({ day: 20261229, score: 38000, win: false, time: 90, frames: r.frames })
  const trace = readTrace(20261229, raw)
  assert.ok(trace)
  const p = { x: 0, y: 0, score: 0 }
  assert.ok(traceAt(trace, dt + 0.05, p))
  assert.ok(Math.abs(p.x - 106) < 1e-7)
  assert.equal(p.score, 1000)
  assert.equal(traceAt(trace, 91, p), false)
  assert.equal(readTrace(20261230, raw), null)
  assert.equal(readTrace(20261229, raw.slice(1)), null)
  assert.equal(readTrace(20261229, JSON.stringify({ ...trace, frames: [1] })), null)
})
