import test from 'node:test'
import assert from 'node:assert/strict'
import { Campaign, HP, WAVES, modules, sectors, weapons } from '../src/game/campaign.ts'
import { capsule, fighter, foe, paints, satellite } from '../src/game/models.ts'

import { position, ready, choose } from './pilot.mjs'
const dt = 1 / 120
function play(g) {
  if (ready(g)) g.nova()
  const [x, y] = position(g)
  g.tick(dt, 0, x, 0, y)
}

for (const [w, weapon] of weapons.entries()) {
  for (const portrait of [true, false]) {
    test(weapon.name + ' · campaña completa en ' + (portrait ? 'vertical' : 'horizontal'), () => {
      const g = new Campaign()
      g.portrait = portrait
      g.start(w)
      const stages = [],
        seen = new Set()
      for (let i = 0; i < 120 * 1450 && g.phase !== 'won' && g.phase !== 'lost'; i++) {
        if (g.phase === 'upgrade') {
          assert.equal(g.wave, WAVES)
          assert.equal(g.choices.length, 3)
          assert.equal(new Set(g.choices).size, 3)
          assert.ok(g.choices.every((n) => modules[n] && !g.upgrades.has(n)))
          while (g.buy('repair')) {}
          if (g.stockPrice <= g.credits) g.buy('extra')
          g.choose(choose(g))
          assert.equal(g.hp, g.lives)
          assert.equal(g.upgrades.size, g.sector + g.extras)
        }
        const current = g.sector + '-' + g.wave
        if (!seen.has(current)) {
          stages.push(current)
          seen.add(current)
          if (g.wave === WAVES) {
            assert.ok(g.enemies.length >= 1)
            assert.equal(g.boss.max, sectors[g.sector].hp)
            assert.equal(g.boss.kind, g.sector + 5)
          } else assert.ok(g.enemies.length > 0)
        }
        play(g)
        assert.ok(g.charge >= 0 && g.charge <= 100)
        assert.ok(g.shots.count < g.shots.list.length)
        assert.ok(g.sparks.count < g.sparks.list.length)
        assert.ok(g.x >= 35 && g.x <= 965 && Number.isFinite(g.score))
      }
      assert.equal(g.phase, 'won')
      assert.equal(g.enemies.length, 0)
      assert.ok(g.score > 0)
      assert.ok(g.spawned >= 5000)
      assert.ok(g.elapsed > 560)
      assert.deepEqual(
        stages,
        sectors.flatMap((_, s) => ['0', '1', '2', '3'].map((n) => s + '-' + n)),
      )
    })
  }
}
test('El punto de control restaura el sector y conserva las mejoras', () => {
  const g = new Campaign()
  g.start()
  for (let i = 0; i < 120 * 120 && g.phase !== 'upgrade'; i++) play(g)
  assert.equal(g.phase, 'upgrade')
  while (g.buy('repair')) {}
  g.choose(choose(g))
  const { score, kills, charge } = g
  const upgrades = Array.from(g.upgrades)
  for (let i = 0; i < 180 * 120 && g.phase !== 'lost'; i++) g.tick(dt, 0, null)
  assert.equal(g.phase, 'lost')
  assert.ok(g.score > score)
  g.retry()
  assert.equal(g.phase, 'wave')
  assert.equal(g.sector, 1)
  assert.equal(g.wave, 0)
  assert.deepEqual(Array.from(g.upgrades), upgrades)
  assert.equal(g.score, score)
  assert.equal(g.kills, kills)
  assert.equal(g.charge, charge)
  assert.equal(g.hp, g.lives)
  g.start()
  assert.equal(g.upgrades.size, 0)
  assert.equal(g.score, 0)
  assert.equal(g.lives, HP)
})
test('La nova consume una carga y despeja rayos y proyectiles', () => {
  const g = new Campaign()
  g.start()
  assert.equal(g.nova(), false)
  for (let i = 0; i < 240; i++) g.tick(dt, 0, null)
  assert.ok(g.shots.count > 0)
  g.beams.push({ x: g.x, time: 0.3 })
  g.charge = 100
  assert.ok(g.nova())
  assert.equal(g.shots.count, 0)
  assert.equal(g.beams.length, 0)
  assert.equal(g.charge, 0)
  assert.equal(g.nova(), false)
  assert.ok(g.invuln > 0)
})
test('El movimiento, los tipos de disparo y la recogida de cápsulas funcionan', () => {
  const g = new Campaign()
  g.start()
  for (let n = 0; n < 3; n++) {
    g.select(n)
    g.shots.clear()
    g.weaponTime = 0
    for (let i = 0; i < 55; i++) g.tick(dt, -1, null)
    assert.ok(g.shots.count > 0)
    assert.ok(g.shots.list.slice(0, g.shots.count).some((b) => b.kind === n))
  }
  assert.equal(g.x, 35)
  g.hp = 2
  for (let i = 0; i < 3; i++) g.drops.push({ x: g.x, y: g.y, kind: i })
  g.tick(dt, 0, null)
  assert.equal(g.hp, 3)
  assert.equal(g.shield, true)
  assert.ok(g.turbo > 0)
  g.beams.push({ x: g.x, time: 0.35 })
  g.tick(dt, 0, null)
  assert.equal(g.hp, 3)
  assert.equal(g.shield, false)
})
test('Las mallas tienen paletas completas y filas simétricas', () => {
  const models = [satellite, ...[0, 1, 2].map(capsule), ...Array.from({ length: 40 }, (_, i) => foe(i))]
  for (const p of paints.keys()) for (let i = 0; i < sectors.length; i++) models.push(fighter(i, p))
  for (const m of models) {
    for (const row of m.rows) {
      assert.equal(row.length, m.rows[0].length)
      assert.equal(row, row.split('').reverse().join(''))
      for (const token of row) assert.ok(token === '.' || m.palette[token])
    }
  }
})

test('Movimiento libre con velocidad normalizada y límites en ambos ejes', () => {
  const g = new Campaign()
  g.start()
  const origin = g.y
  for (let i = 0; i < 36; i++) g.tick(dt, -1, null, -1)
  assert.ok(g.x < 400 && g.y < origin - 90)
  assert.ok(Math.hypot(g.vx, g.vy) <= 545.0001)
  for (let i = 0; i < 160; i++) g.tick(dt, 0, null, -1)
  assert.equal(g.y, 107)
  for (let i = 0; i < 160; i++) g.tick(dt, 0, null, 1)
  assert.equal(g.y, 597)
  for (let i = 0; i < 120; i++) g.tick(dt, 0, 754, 0, 348)
  assert.ok(Math.abs(g.x - 754) < 1 && Math.abs(g.y - 348) < 1)
})
test('Los refuerzos siguen entrando mientras haya enemigos en pantalla', () => {
  const g = new Campaign()
  g.start()
  const ids = g.enemies.map((e) => e.id)
  for (let i = 0; i < 120; i++) g.tick(dt, 0, null)
  assert.ok(g.enemies.some((e) => ids.includes(e.id)))
  assert.ok(g.enemies.some((e) => !ids.includes(e.id)))
  let time = g.elapsed,
    total = g.spawned
  while (g.phase === 'wave' && g.elapsed < 65) {
    const dist = g.travel
    play(g)
    assert.ok(g.travel > dist)
    if (g.spawned !== total) {
      assert.ok(g.elapsed - time < 1.26)
      time = g.elapsed
      total = g.spawned
    }
  }
  assert.equal(g.phase, 'boss')
  assert.ok(g.spawned > 400)
})
test('El atajo al sexto sector permite terminar la segunda mitad', () => {
  const g = new Campaign()
  g.start(0, true)
  assert.equal(g.sector, 5)
  assert.equal(g.upgrades.size, 5)
  assert.equal(g.score, 0)
  for (let i = 0; i < 120 * 980 && g.phase !== 'won' && g.phase !== 'lost'; i++) {
    if (g.phase === 'upgrade') g.choose(choose(g))
    play(g)
  }
  assert.equal(g.phase, 'won')
  assert.equal(g.sector, 14)
  assert.equal(g.upgrades.size, 14)
})
